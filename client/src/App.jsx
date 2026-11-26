import { useState, useEffect } from "react";
import { socket } from "./socket";

const DIRS = ["left", "center", "right"];

export default function App() {
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState("idle"); // idle | waiting | playing | finished
  const [match, setMatch] = useState(null);
  const [round, setRound] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [end, setEnd] = useState(null);

  useEffect(() => {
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
    return () => {
      ["queue_waiting", "match_found", "round_start", "round_result", "match_end"].forEach((e) =>
        socket.off(e)
      );
    };
  }, []);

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

  const prompt = round?.role === "shooter" ? "Pick where to SHOOT" : "Pick where to DIVE";

  return (
    <div style={{ padding: 40, fontFamily: "sans-serif", maxWidth: 480 }}>
      <h1>Penalty Rank</h1>

      {status === "idle" && (
        <>
          <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <button onClick={join}>Join queue</button>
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
          <button onClick={join}>Play again</button>
        </>
      )}
    </div>
  );
}