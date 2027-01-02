// Which patch of a board gets which print. Neighbours get the pair of inks that stays furthest apart with red, green, blue or no color vision,
// and every patch has a texture of its own, too, so color is never the only clue.
import { inks, isNight } from './board-inks.js';
import { gap } from './ink-distance.js';

/** The prints: an ink, and a texture that no other patch on the board has. The twelfth is only for a Big quilt. */
export const PRINT = [
  ['marigold', 'dots'],
  ['cobalt', 'up'],
  ['pink', 'check'],
  ['leaf', 'across'],
  ['tomato', 'spots'],
  ['sky', 'down'],
  ['lilac', 'grid'],
  ['mint', 'ring'],
  ['peach', 'tall'],
  ['teal', 'plus'],
  ['clay', 'none'],
  ['olive', 'dots'],
];
/** The textures: one tile of 20 by 20, half a square. */
export const TEX = {
  dots: '<circle cx="5" cy="5" r="2"/><circle cx="15" cy="15" r="2"/>',
  up: '<path d="M-2 12L12-2M-2 22L22-2M8 22L22 8" stroke-width="2.4"/>',
  check: '<path d="M0 0h10v10H0zM10 10h10v10H10z"/>',
  across: '<path d="M0 5h20M0 15h20" stroke-width="3"/>',
  spots: '<circle cx="10" cy="10" r="5.5"/>',
  down: '<path d="M-2 8L12 22M-2-2L22 22M8-2L22 12" stroke-width="2.4"/>',
  grid: '<path d="M0 10h20M10 0v20" stroke-width="2.2"/>',
  ring: '<circle cx="10" cy="10" r="5.5" fill="none" stroke-width="2.6"/>',
  tall: '<path d="M5 0v20M15 0v20" stroke-width="3"/>',
  plus: '<path d="M10 5v10M5 10h10" stroke-width="2.8"/>',
};

/** What it costs to put two prints side by side, per set of inks. Worked out once for all boards. */
const costs = {};
const costOf = look =>
  (costs[('qed'.includes(look) ? look : 'x') + isNight()] ??= PRINT.map(([a]) =>
    Float64Array.from(PRINT, ([b]) => (a === b ? 1e6 : (10 / gap(inks(look)[a], inks(look)[b])) ** 4)),
  ));

/** Number of the patch each square belongs to, 0 to n-1. */
export const patchesOf = r => {
  const ids = [...new Set(r)].sort(),
    at = Object.fromEntries(ids.map((c, i) => [c, i]));
  return Uint8Array.from(r, c => at[c]);
};

/** Picks a print for every patch, so that neighbours look as different as they can. */
export function choosePrints(n, patch, look) {
  const pair = new Set(),
    W = costOf(look);
  for (let i = 0; i < n * n; i++) {
    const a = patch[i],
      r = i % n < n - 1 ? patch[i + 1] : a,
      d = i < n * n - n ? patch[i + n] : a;
    if (r !== a) pair.add(Math.min(a, r) * 16 + Math.max(a, r));
    if (d !== a) pair.add(Math.min(a, d) * 16 + Math.max(a, d));
  }
  const near = Array.from({ length: PRINT.length }, () => []);
  for (const p of pair) {
    near[p >> 4].push(p & 15);
    near[p & 15].push(p >> 4);
  }
  // only what a swap of a and b can change
  const part = (q, a, b) => {
    let c = 0;
    for (const k of near[a]) c += W[q[a]][q[k]];
    for (const k of near[b]) if (k !== a) c += W[q[b]][q[k]];
    return c;
  };
  let best = null,
    low = Infinity;
  const M = Math.max(11, n); // the twelfth print is only for a Big quilt
  // three ways to start, each improved by swaps until none helps
  for (const [k, o] of n > 11
    ? [
        [1, 0],
        [5, 1],
        [11, 2],
      ]
    : [
        [1, 0],
        [3, 1],
        [7, 2],
      ]) {
    const q = Array.from({ length: M }, (_, i) => (i * k + o) % M);
    for (let go = true, turns = 0; go && turns < 12; turns++) {
      go = false;
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < M; b++) {
          const was = part(q, a, b);
          [q[a], q[b]] = [q[b], q[a]];
          if (part(q, a, b) < was - 1e-9) go = true;
          else [q[a], q[b]] = [q[b], q[a]];
        }
    }
    let c = 0;
    for (const p of pair) c += W[q[p >> 4]][q[p & 15]];
    if (c < low) {
      low = c;
      best = q.slice(0, n);
    }
  }
  return best.map(k => PRINT[k]);
}
