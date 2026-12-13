# Penalty Rank

A real-time ranked 1v1 penalty shootout game with Elo matchmaking and a live leaderboard.

**Live demo:** YOUR_VERCEL_URL
*(The free-tier server sleeps when idle, so the first load can take 30–60 seconds. Open the demo in two tabs, or one incognito, with different usernames to play against yourself.)*

![Demo](demo.gif)

## Features
- Rating-based matchmaking with a search window that widens the longer a player waits
- Server-authoritative game logic: both choices are revealed only after both players submit, so clients can't cheat
- 5 kicks each, sudden death on ties, 10-second turn timeout with auto-pick
- Elo rating updates (K = 32) saved in SQLite, with match history and a live leaderboard
- Disconnect handling: the opponent wins automatically

## Tech stack
React (Vite), Node.js, Express, Socket.io, SQLite, deployed on Vercel and Render

## Architecture
Client (React) <-> Socket.io <-> Server (matchmaking, game rounds, Elo) <-> SQLite

## Load test
A bot script (`server/bots/simulate.js`) simulates concurrent players.
With 200 bots (shortened turn timers, run locally): 100 matches completed in 12 s,
avg queue wait 523 ms (p95 974 ms), 0 connection errors.

## Run locally
    cd server && npm install && npm run dev
    cd client && npm install && npm run dev

Open http://localhost:5173 in two tabs and join with different usernames.
Load test: `node bots/simulate.js 200` (start the server with `TURN_MS=500 PAUSE_MS=100`).
