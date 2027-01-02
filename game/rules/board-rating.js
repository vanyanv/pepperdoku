// How hard a board is: which ways of thinking it takes from start to end.
import { patchNumbers } from './board-logic.js';
import { applyStep, deduce, makeBoard } from './board-hints.js';

/** Technique id -> { tier, weight }. Weights add up to the difficulty score d. */
export const TECHNIQUES = {
  'wrong-pepper': { tier: 1, weight: 0 },
  'wrong-cross': { tier: 1, weight: 0 },
  'last-in-color': { tier: 1, weight: 1 },
  'last-in-row': { tier: 1, weight: 2 },
  'last-in-column': { tier: 1, weight: 2 },
  'seen-by-pepper': { tier: 1, weight: 0 },
  'patch-in-line': { tier: 2, weight: 3 },
  'line-in-patch': { tier: 2, weight: 4 },
  'touches-all': { tier: 2, weight: 5 },
  'blocks-all': { tier: 2, weight: 7 },
  'patches-2': { tier: 3, weight: 11 },
  'lines-2': { tier: 3, weight: 13 },
  'patches-3': { tier: 3, weight: 17 },
  'lines-3': { tier: 3, weight: 19 },
  'what-if': { tier: 4, weight: 24 },
  'patches-many': { tier: 4, weight: 28 },
  'lines-many': { tier: 4, weight: 30 },
  'what-if-long': { tier: 4, weight: 36 },
  reveal: { tier: 4, weight: 99 }, // safety net, never needed on generated boards
};

/** Solve from blank by deduction only. Returns { t, d }, or null if that needs tiers above maxTier. */
export function grade(n, r, maxTier = 4) {
  const board = makeBoard(n, patchNumbers(r));
  const state = new Uint8Array(n * n);
  let t = 1;
  let d = 0;
  let placed = 0;
  while (placed < n) {
    const move = deduce(board, state, maxTier);
    if (!move) return null;
    applyStep(state, move);
    if (move.kind === 'place') placed++;
    const { tier, weight } = TECHNIQUES[move.tech];
    t = Math.max(t, tier);
    d += weight;
  }
  return { t, d };
}
