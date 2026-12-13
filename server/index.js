import express from "express";
import http from "http";
import { Server } from "socket.io";
import { addToQueue, removeFromQueue, findPairs } from "./matchmaking.js";
import { createMatch, submitChoice, handleDisconnect } from "./game.js";
import { getRating, getLeaderboard, getHistory } from "./db.js";

const app = express();
app.get("/", (req, res) => res.send("Penalty Rank server is running"));
app.get("/leaderboard", (req, res) => res.json(getLeaderboard()));
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || "http://localhost:5173" },
});

let matchCounter = 1;

// Matchmaking tick: every second
setInterval(() => {
  for (const [a, b] of findPairs()) {
    createMatch(`match-${matchCounter++}`, a, b, io);
  }
}, 1000);

io.on("connection", (socket) => {
  console.log("connected:", socket.id);

  socket.on("get_leaderboard", (cb) => cb?.(getLeaderboard()));
  socket.on("get_history", (username, cb) => cb?.(getHistory(String(username))));

  socket.on("join_queue", ({ username }) => {
    const name = String(username || "").trim().slice(0, 20);
    if (!name) return;
    if (addToQueue({ socketId: socket.id, username: name, rating: getRating(name) })) {
      socket.emit("queue_waiting");
    }
  });

  socket.on("leave_queue", () => removeFromQueue(socket.id));

  socket.on("choose_direction", ({ matchId, dir }) => submitChoice(matchId, socket.id, dir, io));

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    handleDisconnect(socket.id, io);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Server on port ${PORT}`));