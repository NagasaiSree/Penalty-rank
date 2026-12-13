const queue = [];

export function addToQueue(player) {
  if (queue.some((p) => p.socketId === player.socketId)) return false;
  queue.push({ ...player, joinedAt: Date.now() });
  return true;
}

export function removeFromQueue(socketId) {
  const i = queue.findIndex((p) => p.socketId === socketId);
  if (i !== -1) queue.splice(i, 1);
}

// Allowed rating gap: 50 at first, +50 for every 5 seconds waited
const allowedGap = (p, now) => 50 + Math.floor((now - p.joinedAt) / 5000) * 50;

export function findPairs() {
  const now = Date.now();
  const used = new Set();
  const pairs = [];
  const sorted = [...queue].sort((a, b) => a.joinedAt - b.joinedAt);

  for (const a of sorted) {
    if (used.has(a.socketId)) continue;
    let best = null;
    for (const b of sorted) {
      if (b === a || b.username === a.username || used.has(b.socketId)) continue;
      const diff = Math.abs(a.rating - b.rating);
      const gap = Math.max(allowedGap(a, now), allowedGap(b, now));
      if (diff <= gap && (!best || diff < Math.abs(a.rating - best.rating))) best = b;
    }
    if (best) {
      used.add(a.socketId);
      used.add(best.socketId);
      pairs.push([a, best]);
    }
  }

  for (const [a, b] of pairs) {
    removeFromQueue(a.socketId);
    removeFromQueue(b.socketId);
  }
  return pairs;
}