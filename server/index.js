import express from "express";
import http from "http";
import { Server } from "socket.io";

const app = express();
app.get("/", (req, res) => res.send("Penalty Rank server is running"));
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "http://localhost:5173" },
});

let queue = [];
let matchCounter = 1;

function removeFromQueue(id) {
  queue = queue.filter((p) => p.socketId !== id);
}

function tryMatch() {
  while (queue.length >= 2) {
    const [a, b] = queue.splice(0, 2);
    const matchId = `match-${matchCounter++}`;
    io.to(a.socketId).emit("match_found", { matchId, opponent: b.username, role: "shooter" });
    io.to(b.socketId).emit("match_found", { matchId, opponent: a.username, role: "keeper" });
    console.log(`${matchId}: ${a.username} vs ${b.username}`);
  }
}

io.on("connection", (socket) => {
  console.log("connected:", socket.id);

  socket.on("join_queue", ({ username }) => {
    if (queue.some((p) => p.socketId === socket.id)) return;
    queue.push({ socketId: socket.id, username });
    socket.emit("queue_waiting");
    tryMatch();
  });

  socket.on("leave_queue", () => removeFromQueue(socket.id));
  socket.on("disconnect", () => removeFromQueue(socket.id));
});

server.listen(3001, () => console.log("Server on http://localhost:3001"));