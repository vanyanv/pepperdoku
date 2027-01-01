// Hardcore: which board comes when. A run starts small and every step is a bit harder. No board needs a guess, nor a "what if".
// The server deals by this (site/server/hardcore.js), and the game says from it what comes next.
/** One row for each board of a run: [size, kind of clue]. From the last one on it stays. */
const STEPS = [
  [7, 2],
  [7, 3],
  [8, 2],
  [8, 3],
  [9, 2],
  [9, 3],
  [10, 3],
  [10, 3],
  [10, 3],
  [11, 3],
  [11, 3],
  [11, 3],
  [12, 3],
];
/** The board after `k` cleared ones: { n, tier }. */
export const step = k => {
  const [n, tier] = STEPS[Math.min(k, STEPS.length - 1)];
  return { n, tier };
};
/** For the page that explains it: ['Boards 1 and 2', 7]. */
export const LADDER = [
  ['Boards 1 and 2', 7],
  ['Boards 3 and 4', 8],
  ['Boards 5 and 6', 9],
  ['Boards 7 to 9', 10],
  ['Boards 10 to 12', 11],
  ['From board 13 on', 12],
];
/** More boards go first, and of as many the shorter time. Below zero when a is ahead of b. */
export const byRun = (a, b) => b.boards - a.boards || a.ms - b.ms;
