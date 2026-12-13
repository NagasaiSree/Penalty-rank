import Database from "better-sqlite3";
import { eloDelta } from "./elo.js";

const db = new Database("penalty.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    username TEXT PRIMARY KEY,
    rating   INTEGER NOT NULL DEFAULT 1000,
    wins     INTEGER NOT NULL DEFAULT 0,
    losses   INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS matches (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    winner              TEXT NOT NULL,
    loser               TEXT NOT NULL,
    winner_score        INTEGER NOT NULL,
    loser_score         INTEGER NOT NULL,
    rating_change       INTEGER NOT NULL,
    winner_rating_after INTEGER NOT NULL,
    loser_rating_after  INTEGER NOT NULL,
    created_at          TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

const insertPlayer = db.prepare("INSERT OR IGNORE INTO players (username) VALUES (?)");
const selectRating = db.prepare("SELECT rating FROM players WHERE username = ?");

export function getRating(username) {
  insertPlayer.run(username);
  return selectRating.get(username).rating;
}

const recordTx = db.transaction(({ winner, loser, winnerScore, loserScore }) => {
  const wr = getRating(winner);
  const lr = getRating(loser);
  const delta = eloDelta(wr, lr);
  const newW = wr + delta;
  const newL = lr - delta;

  db.prepare("UPDATE players SET rating = ?, wins = wins + 1 WHERE username = ?").run(newW, winner);
  db.prepare("UPDATE players SET rating = ?, losses = losses + 1 WHERE username = ?").run(newL, loser);
  db.prepare(
    `INSERT INTO matches (winner, loser, winner_score, loser_score, rating_change, winner_rating_after, loser_rating_after)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(winner, loser, winnerScore, loserScore, delta, newW, newL);

  return { delta, newWinnerRating: newW, newLoserRating: newL };
});

export const recordMatch = (data) => recordTx(data);

export function getLeaderboard() {
  return db
    .prepare(
      "SELECT username, rating, wins, losses FROM players WHERE wins + losses > 0 ORDER BY rating DESC LIMIT 10"
    )
    .all();
}

export function getHistory(username) {
  return db
    .prepare("SELECT * FROM matches WHERE winner = ? OR loser = ? ORDER BY id DESC LIMIT 10")
    .all(username, username);
}