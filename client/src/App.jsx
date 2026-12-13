import { useState, useEffect } from "react";
import { socket } from "./socket";

const DIRS = ["left", "center", "right"];

function Leaderboard({ rows }) {
  return (
    <div style={{ marginTop: 30 }}>
      <h3>Leaderboard</h3>
      {rows.length === 0 ? (
        <p style={{ color: "#888" }}>No games played yet.</p>
      ) : (
        <table cellPadding={6}>
          <thead>
            <tr><th>#</th><th>Player</th><th>Rating</th><th>W</th><th>L</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.username}>
                <td>{i + 1}</td><td>{r.username}</td><td>{r.rating}</td><td>{r.wins}</td><td>{r.losses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function App() {
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState("idle"); // idle | waiting | playing | finished
  const [match, setMatch] = useState(null);
  const [round, setRound] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [end, setEnd] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    socket.connect();
    socket.emit("get_leaderboard", setLeaderboard);

    socket.on("queue_waiting", () => setStatus("waiting"));
    socket.on("match_found", (data) => {
      setMatch(data);
      setRound(null);
      setLastResult(null);
      setEnd(null);
      setStatus("playing");
    });
    socket.on("round_start", (data) => {
      setRound(data);
      setChosen(null);
      setLastResult(null);
    });
    socket.on("round_result", (data) => {
      setLastResult(data);
      setRound((r) => (r ? { ...r, score: data.score } : r));
    });
    socket.on("match_end", (data) => {
      setEnd(data);
      setStatus("finished");
    });
    socket.on("leaderboard_update", setLeaderboard);

    return () => {
      ["queue_waiting", "match_found", "round_start", "round_result", "match_end", "leaderboard_update"].forEach(
        (e) => socket.off(e)
      );
    };
  }, []);

  // Load match history when a match finishes
  useEffect(() => {
    if (status === "finished") {
      // small delay so the database write is done
      setTimeout(() => socket.emit("get_history", username.trim().slice(0, 20), setHistory), 300);
    }
  }, [status]);

  const join = () => {
    if (!username.trim()) return;
    if (!socket.connected) socket.connect();
    socket.emit("join_queue", { username });
  };

  const leave = () => {
    socket.emit("leave_queue");
    setStatus("idle");
  };

  const choose = (dir) => {
    if (chosen || !round || lastResult) return;
    setChosen(dir);
    socket.emit("choose_direction", { matchId: match.matchId, dir });
  };

  const me = username.trim().slice(0, 20);
  const prompt = round?.role === "shooter" ? "Pick where to SHOOT" : "Pick where to DIVE";

  return (
    <div style={{ padding: 40, fontFamily: "sans-serif", maxWidth: 520 }}>
      <h1>Penalty Rank</h1>

      {status === "idle" && (
        <>
          <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <button onClick={join}>Join queue</button>
          <Leaderboard rows={leaderboard} />
        </>
      )}

      {status === "waiting" && (
        <>
          <p>Waiting for an opponent...</p>
          <button onClick={leave}>Cancel</button>
        </>
      )}

      {status === "playing" && (
        <>
          <p>
            vs <b>{match.opponent}</b> (rating {match.opponentRating})
          </p>
          {!round && <p>Match starting...</p>}
          {round && (
            <>
              <h3>
                Kick {round.round} · You: {round.score.you} - {round.score.opponent} · {round.role}
              </h3>
              {lastResult ? (
                <p>
                  Shooter went <b>{lastResult.shooterDir}</b>, keeper went <b>{lastResult.keeperDir}</b> →{" "}
                  <b>{lastResult.scored ? "GOAL!" : "SAVED!"}</b>
                </p>
              ) : (
                <>
                  <p>{chosen ? `You picked ${chosen}. Waiting for opponent...` : prompt}</p>
                  {DIRS.map((d) => (
                    <button key={d} onClick={() => choose(d)} disabled={!!chosen} style={{ marginRight: 8 }}>
                      {d}
                    </button>
                  ))}
                  <p style={{ color: "#888" }}>You have 10 seconds.</p>
                </>
              )}
            </>
          )}
        </>
      )}

      {status === "finished" && end && (
        <>
          <h2>{end.result === "win" ? "You win! 🏆" : "You lose"}</h2>
          <p>
            Final score: {end.score.you} - {end.score.opponent}
          </p>
          <p>
            Rating: <b>{end.newRating}</b> ({end.ratingChange > 0 ? "+" : ""}
            {end.ratingChange})
          </p>
          <button onClick={join}>Play again</button>
          <button onClick={() => setStatus("idle")} style={{ marginLeft: 8 }}>Home</button>

          <h3 style={{ marginTop: 30 }}>Your recent matches</h3>
          <ul>
            {history.map((m) => {
              const won = m.winner === me;
              return (
                <li key={m.id}>
                  {won ? "W" : "L"} vs {won ? m.loser : m.winner} · {m.winner_score}-{m.loser_score} ·{" "}
                  {won ? "+" : "-"}
                  {m.rating_change}
                </li>
              );
            })}
          </ul>

          <Leaderboard rows={leaderboard} />
        </>
      )}
    </div>
  );
}