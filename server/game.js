import { recordMatch, getLeaderboard } from "./db.js";

const ROUNDS_PER_PLAYER = 5;
const TURN_MS = Number(process.env.TURN_MS) || 10000;
const PAUSE_MS = Number(process.env.PAUSE_MS) || 2500;
const DIRS = ["left", "center", "right"];
const matches = new Map();

const randomDir = () => DIRS[Math.floor(Math.random() * DIRS.length)];

export function createMatch(id, p1, p2, io) {
  const match = { id, players: [p1, p2], score: [0, 0], kick: 0, choices: {}, open: false, timer: null };
  matches.set(id, match);
  io.to(p1.socketId).emit("match_found", { matchId: id, opponent: p2.username, opponentRating: p2.rating });
  io.to(p2.socketId).emit("match_found", { matchId: id, opponent: p1.username, opponentRating: p1.rating });
  match.timer = setTimeout(() => startKick(match, io), 2000);
}

function startKick(match, io) {
  if (!matches.has(match.id)) return;
  match.choices = {};
  match.open = true;
  const shooterIdx = match.kick % 2;
  match.players.forEach((p, i) => {
    io.to(p.socketId).emit("round_start", {
      round: match.kick + 1,
      role: i === shooterIdx ? "shooter" : "keeper",
      score: { you: match.score[i], opponent: match.score[1 - i] },
      timeoutMs: TURN_MS,
    });
  });
  match.timer = setTimeout(() => resolveKick(match, io), TURN_MS);
}

function resolveKick(match, io) {
  clearTimeout(match.timer);
  if (!matches.has(match.id)) return;
  match.open = false;

  const shooterIdx = match.kick % 2;
  const keeperIdx = 1 - shooterIdx;
  // Idle players get a random direction (timeout rule)
  const shooterDir = match.choices[match.players[shooterIdx].socketId] ?? randomDir();
  const keeperDir = match.choices[match.players[keeperIdx].socketId] ?? randomDir();
  const scored = shooterDir !== keeperDir;
  if (scored) match.score[shooterIdx]++;

  match.players.forEach((p, i) => {
    io.to(p.socketId).emit("round_result", {
      round: match.kick + 1,
      role: i === shooterIdx ? "shooter" : "keeper",
      shooterDir,
      keeperDir,
      scored,
      score: { you: match.score[i], opponent: match.score[1 - i] },
    });
  });

  match.kick++;
  // Finished after 10 kicks if not tied; if tied, keep going in pairs (sudden death)
  const finished =
    match.kick >= ROUNDS_PER_PLAYER * 2 && match.kick % 2 === 0 && match.score[0] !== match.score[1];

  if (finished) {
    const winnerIdx = match.score[0] > match.score[1] ? 0 : 1;
    match.timer = setTimeout(() => endMatch(match, io, winnerIdx), PAUSE_MS);
  } else {
    match.timer = setTimeout(() => startKick(match, io), PAUSE_MS);
  }
}

export function submitChoice(matchId, socketId, dir, io) {
  const match = matches.get(matchId);
  if (!match || !match.open || !DIRS.includes(dir)) return;
  if (!match.players.some((p) => p.socketId === socketId)) return;
  if (match.choices[socketId]) return;
  match.choices[socketId] = dir;
  if (Object.keys(match.choices).length === 2) resolveKick(match, io);
}

function endMatch(match, io, winnerIdx) {
  clearTimeout(match.timer);
  if (!matches.delete(match.id)) return; // already ended
  const winner = match.players[winnerIdx];
  const loser = match.players[1 - winnerIdx];

  const r = recordMatch({
    winner: winner.username,
    loser: loser.username,
    winnerScore: match.score[winnerIdx],
    loserScore: match.score[1 - winnerIdx],
  });

  match.players.forEach((p, i) => {
    const won = i === winnerIdx;
    io.to(p.socketId).emit("match_end", {
      result: won ? "win" : "lose",
      score: { you: match.score[i], opponent: match.score[1 - i] },
      ratingChange: won ? r.delta : -r.delta,
      newRating: won ? r.newWinnerRating : r.newLoserRating,
    });
  });

  io.emit("leaderboard_update", getLeaderboard());
}

export function handleDisconnect(socketId, io) {
  for (const match of matches.values()) {
    const idx = match.players.findIndex((p) => p.socketId === socketId);
    if (idx !== -1) {
      endMatch(match, io, 1 - idx); // the opponent wins
      return;
    }
  }
}