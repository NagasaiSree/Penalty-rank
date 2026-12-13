import { io } from "socket.io-client";

const BOT_COUNT = Number(process.argv[2]) || 200;
const URL = "http://localhost:3001";
const DIRS = ["left", "center", "right"];

let connected = 0, matched = 0, finished = 0, errors = 0;
const waitTimes = [];
const rand = (n) => Math.floor(Math.random() * n);
const start = Date.now();

function spawnBot(i) {
  const socket = io(URL, { transports: ["websocket"] });
  const name = `bot_${i}_${Math.random().toString(36).slice(2, 6)}`;
  let queuedAt = 0;
  let matchId = null;

  socket.on("connect", () => {
    connected++;
    queuedAt = Date.now();
    socket.emit("join_queue", { username: name });
  });

  socket.on("match_found", (d) => {
    matched++;
    matchId = d.matchId;
    waitTimes.push(Date.now() - queuedAt);
  });

  socket.on("round_start", () => {
    setTimeout(() => {
      socket.emit("choose_direction", { matchId, dir: DIRS[rand(3)] });
    }, rand(200));
  });

  socket.on("match_end", () => {
    finished++;
    socket.disconnect();
  });

  socket.on("connect_error", () => errors++);
}

for (let i = 0; i < BOT_COUNT; i++) setTimeout(() => spawnBot(i), i * 20);

const report = setInterval(() => {
  console.log(
    `t=${((Date.now() - start) / 1000).toFixed(0)}s connected=${connected} matched=${matched} finished=${finished} errors=${errors}`
  );
  if (finished >= BOT_COUNT - (BOT_COUNT % 2)) {
    clearInterval(report);
    waitTimes.sort((a, b) => a - b);
    const avg = waitTimes.reduce((s, x) => s + x, 0) / waitTimes.length;
    const p95 = waitTimes[Math.floor(waitTimes.length * 0.95)];
    console.log("\n=== RESULTS ===");
    console.log(`Bots: ${BOT_COUNT}, matches completed: ${finished / 2}`);
    console.log(`Avg queue wait: ${Math.round(avg)} ms, p95: ${p95} ms`);
    console.log(`Total time: ${((Date.now() - start) / 1000).toFixed(1)} s, connection errors: ${errors}`);
    process.exit(0);
  }
}, 2000);