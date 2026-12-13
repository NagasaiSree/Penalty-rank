const K = 32;

// Rating points the winner gains (the loser loses the same amount)
export function eloDelta(winnerRating, loserRating) {
  const expected = 1 / (1 + 10 ** ((loserRating - winnerRating) / 400));
  return Math.max(1, Math.round(K * (1 - expected)));
}