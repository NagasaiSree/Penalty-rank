import { useState, useEffect } from "react";
import { socket } from "./socket";

export default function App() {
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState("idle");
  const [match, setMatch] = useState(null);

  useEffect(() => {
    socket.on("queue_waiting", () => setStatus("waiting"));
    socket.on("match_found", (data) => {
      setMatch(data);
      setStatus("matched");
    });
    return () => {
      socket.off("queue_waiting");
      socket.off("match_found");
    };
  }, []);

  const join = () => {
    if (!username.trim()) return;
    socket.connect();
    socket.emit("join_queue", { username });
  };

  const leave = () => {
    socket.emit("leave_queue");
    socket.disconnect();
    setStatus("idle");
  };

  return (
    <div style={{ padding: 40, fontFamily: "sans-serif" }}>
      <h1>Penalty Rank</h1>
      {status === "idle" && (
        <>
          <input
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <button onClick={join}>Join queue</button>
        </>
      )}
      {status === "waiting" && (
        <>
          <p>Waiting for an opponent...</p>
          <button onClick={leave}>Cancel</button>
        </>
      )}
      {status === "matched" && (
        <p>
          Match found! You are the <b>{match.role}</b> vs <b>{match.opponent}</b> ({match.matchId})
        </p>
      )}
    </div>
  );
}