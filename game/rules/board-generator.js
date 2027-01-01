// Makes new boards with exactly one answer that can be worked out without guessing.
import { answerText } from './board-logic.js';
import { grade } from './board-rating.js';
import { searchForRivals } from './board-solver.js';
import { seededRandom, shuffled } from './seeded-random.js';

/** Random Pepper arrangement: one per row and column, none touching. */
function randomSolution(n, rand) {
  const cols = [];
  const dfs = (row, used) => {
    if (row === n) return true;
    for (const c of shuffled(n, rand)) {
      if ((used >> c) & 1 || (row && Math.abs(cols[row - 1] - c) < 2)) continue;
      cols[row] = c;
      if (dfs(row + 1, used | (1 << c))) return true;
    }
    return false;
  };
  dfs(0, 0);
  return cols;
}

function neighbours(n, i) {
  const out = [];
  const x = i % n;
  if (i >= n) out.push(i - n);
  if (x > 0) out.push(i - 1);
  if (x < n - 1) out.push(i + 1);
  if (i < n * n - n) out.push(i + n);
  return out;
}

/**
 * Grow one patch from each Pepper. Each has its own appetite and shape (blob or ribbon).
 * withTiny leaves one patch as a single square if its neighbours allow it.
 */
function growPatches(n, sol, rand, nextTo, withTiny) {
  const patch = new Uint8Array(n * n).fill(255);
  sol.forEach((c, row) => {
    patch[row * n + c] = row;
  });
  const appetite = sol.map(() => 0.2 + 3 * rand() ** 2);
  const blobby = sol.map(() => rand() * 3 - 1);
  const edge = sol.map((c, row) => nextTo[row * n + c].slice()); // free squares beside each patch
  const pull = Float64Array.from({ length: 5 * n }, (_, k) => Math.exp(blobby[Math.floor(k / 5)] * (1 - (k % 5)))); // by how many sides already touch the patch
  const tiny = withTiny ? Math.floor(rand() * n) : -1;
  if (tiny >= 0) appetite[tiny] = 1e-9;

  const growOnce = p => {
    let bestKey = -1;
    let cell = -1;
    const mine = edge[p];
    for (let e = 0; e < mine.length; e++) {
      const i = mine[e];
      const near = nextTo[i];
      let same = 0;
      for (let k = 0; k < near.length; k++) if (patch[near[k]] === p) same++;
      const key = rand() ** pull[5 * p + same]; // weighted random choice
      if (key > bestKey) {
        bestKey = key;
        cell = i;
      }
    }
    if (cell < 0) return false;
    patch[cell] = p;
    for (const j of nextTo[cell]) {
      // only the patches beside it had it in their list
      const at = patch[j] === 255 ? -1 : edge[patch[j]].indexOf(cell);
      if (at >= 0) edge[patch[j]].splice(at, 1);
    }
    for (const j of nextTo[cell]) if (patch[j] === 255 && !mine.includes(j)) mine.push(j);
    return true;
  };

  // A fair start for everybody, then the greedy patches take over.
  for (let turn = 0; turn < 2; turn++) for (const p of shuffled(n, rand)) if (p !== tiny) growOnce(p);
  for (;;) {
    let total = 0;
    for (let p = 0; p < n; p++) if (edge[p].length) total += appetite[p];
    if (!total) return patch;
    let pick = rand() * total;
    let p = 0;
    for (let q = 0; q < n; q++) {
      if (!edge[q].length) continue;
      p = q;
      if ((pick -= appetite[q]) <= 0) break;
    }
    growOnce(p);
  }
}

// kept between calls, so nothing has to be made anew for each square
const queue = new Uint8Array(144);
const seenIn = new Int32Array(144);
let flood = 0;
/** Is patch p still in one piece without square `gone`? */
function connectedWithout(patch, p, gone, nextTo, size) {
  const near = nextTo[gone];
  let sides = 0;
  let start = -1;
  for (let k = 0; k < near.length; k++)
    if (patch[near[k]] === p) {
      sides++;
      if (start < 0) start = near[k];
    }
  if (sides < 2) return sides === 1; // at the end of the patch
  flood++;
  seenIn[gone] = seenIn[start] = flood;
  queue[0] = start;
  let count = 1;
  for (let at = 0; at < count; at++) {
    const beside = nextTo[queue[at]];
    for (let k = 0; k < beside.length; k++) {
      const j = beside[k];
      if (patch[j] !== p || seenIn[j] === flood) continue;
      seenIn[j] = flood;
      queue[count++] = j;
      if (near.includes(j) && --sides === 1) return true; // all its sides hang together
    }
  }
  return count === size - 1;
}

/**
 * Nudge patch borders until `sol` is the only solution: whenever a rival solution exists, give one
 * of its squares to a neighbouring patch, which then holds two rival Peppers.
 */
function makeUnique(n, patch, sol, rand, nextTo) {
  const size = new Uint8Array(n);
  for (const p of patch) size[p]++;
  const minSize = n >= 7 ? 2 : 1;
  const search = searchForRivals(n, patch, sol);
  const square = new Uint8Array(4 * n);
  const to = new Uint8Array(4 * n);
  for (let round = 0; round < 6 * n; round++) {
    const rival = search.next();
    if (!rival) return true;
    let moves = 0;
    for (let row = 0; row < n; row++) {
      if (rival[row] === sol[row]) continue;
      const i = row * n + rival[row];
      const p = patch[i];
      if (size[p] <= minSize || !connectedWithout(patch, p, i, nextTo, size[p])) continue;
      for (const j of nextTo[i])
        if (patch[j] !== p) {
          square[moves] = i;
          to[moves++] = patch[j];
        }
    }
    if (!moves) return false;
    const pick = Math.floor(rand() * moves);
    const i = square[pick];
    const q = to[pick];
    size[patch[i]]--;
    size[q]++;
    search.move(i, q);
  }
  return false;
}

/** A quilt worth looking at: hardly any tiny patches, no giant one, a variety of sizes. */
function looksGood(n, patch) {
  const size = new Array(n).fill(0);
  for (const p of patch) size[p]++;
  const singles = size.filter(x => x === 1).length;
  return (
    singles <= (n >= 7 ? 0 : 1) &&
    size.filter(x => x <= 2).length <= Math.ceil(n / 3) &&
    Math.max(...size) <= n * n * (n < 7 ? 0.42 : 0.33) &&
    new Set(size).size >= Math.min(4, n - 2)
  );
}

/** Letters in order of first appearance, so equal boards have equal strings. */
function patchLetters(patch) {
  const names = new Map();
  return Array.from(patch, p => {
    if (!names.has(p)) names.set(p, String.fromCharCode(97 + names.size));
    return names.get(p);
  }).join('');
}

/**
 * Make a puzzle with exactly one solution that needs no guessing.
import { answerText } from './board-logic.js';
import { grade } from './board-rating.js';
import { searchForRivals } from './board-solver.js';
import { seededRandom, shuffled } from './seeded-random.js';
 * tier (1..4, optional): the hardest technique it should need. Tier 1 is only possible for n <= 6,
 * because it needs a one-square patch to get started; larger boards treat it as 2.
 * Same arguments, same puzzle. If the exact tier does not turn up in `tries` attempts,
 * the closest one found is returned (check .t).
 */
export function generate({ n, seed = 1, tier, tries = 1500 }) {
  if (!(n >= 5 && n <= 12)) throw new RangeError('n must be 5..12');
  const want = tier && Math.max(tier, n >= 7 ? 2 : 1);
  const rand = seededRandom(`${n}/${want || 0}/${seed}`);
  const nextTo = Array.from({ length: n * n }, (_, i) => neighbours(n, i));
  let best = null;
  for (let attempt = 0; attempt < tries || !best; attempt++) {
    const sol = randomSolution(n, rand);
    const patch = growPatches(n, sol, rand, nextTo, want === 1);
    if (!makeUnique(n, patch, sol, rand, nextTo) || !looksGood(n, patch)) continue;
    const r = patchLetters(patch);
    const g = grade(n, r); // on the final letters, since patch order can sway d a little
    if (!g) continue;
    const gap = want ? Math.abs(g.t - want) : 0;
    if (!best || gap < best.gap) best = { gap, puzzle: { n, r, s: answerText(sol), d: g.d, t: g.t } };
    if (gap === 0) break;
  }
  return best.puzzle;
}
