// PepperDoku puzzle engine. Dependency-free ES module: browser, worker, node.
//
// Board: n x n squares, numbered row-major. r[i] is the patch id ('a', 'b', ...) of square i.
// Rules: one Pepper per row, column and patch; no two Peppers touch, even diagonally.
//
// "Units" are numbered 0..n-1 patches, n..2n-1 rows, 2n..3n-1 columns.
// A "candidate" is an unmarked square that no placed Pepper rules out.

export const EMPTY = 0,
  CROSS = 1,
  PEPPER = 2;

/** Answers are text, one character per row: Pepper's column as 0-9, then a for column 10. */
export const colOf = (s, row) => parseInt(s[row], 36);
export const answerText = cols => Array.from(cols, c => c.toString(36)).join('');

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

// ---------------------------------------------------------------- randomness

/** Deterministic PRNG (mulberry32). Seed: number or string. Returns () => float in [0, 1). */
export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(count, rand) {
  const a = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------- brute-force solver

/**
 * Visit every solution, row by row; onSolution(cols) returns true to stop.
 * `patch` is an array of patch numbers. A branch is dropped as soon as some patch still
 * without a Pepper has no free column left in the remaining rows.
 */
function eachSolution(n, patch, onSolution) {
  const all = (1 << n) - 1;
  const cols = new Uint8Array(n);
  // reach[row * n + p]: columns where patch p has squares in this row or lower.
  const reach = new Uint16Array((n + 1) * n);
  for (let i = n * n - 1; i >= 0; i--) {
    const row = Math.floor(i / n);
    if (i % n === n - 1) reach.copyWithin(row * n, (row + 1) * n, (row + 2) * n);
    reach[row * n + patch[i]] |= 1 << (i % n);
  }
  const dfs = (row, freeCols, freePatches, lastBit) => {
    if (row === n) return onSolution(cols);
    for (let m = freePatches; m; m &= m - 1) {
      if (!(reach[row * n + 31 - Math.clz32(m & -m)] & freeCols)) return false;
    }
    for (let m = freeCols & ~((lastBit << 1) | (lastBit >> 1)); m; m &= m - 1) {
      const bit = m & -m;
      const c = 31 - Math.clz32(bit);
      const p = 1 << patch[row * n + c];
      if (!(freePatches & p)) continue;
      cols[row] = c;
      if (dfs(row + 1, freeCols ^ bit, freePatches ^ p, bit)) return true;
    }
    return false;
  };
  dfs(0, all, all, 0);
}

/** Number of solutions of board r, counting no further than `limit`. */
export function countSolutions(n, r, limit = 2) {
  let count = 0;
  eachSolution(n, patchNumbers(r), () => ++count >= limit);
  return count;
}

/** The answer to a board as text, one column per row, or '' when there is none. */
export function solve(n, r) {
  let s = '';
  eachSolution(n, patchNumbers(r), cols => {
    s = answerText(cols);
    return true;
  });
  return s;
}

// Ends of boards that are known to have no solution: which columns and patches are left and where the last Pepper is, and
// when that was found out. It holds until a square in the rows it is about moves, so one search spares the next ones work.
const DEAD = 1 << 14,
  deadKey = new Int32Array(DEAD),
  deadAt = new Int32Array(DEAD);
let clock = 0;

/**
 * Finds solutions of a board other than `sol`, in the order of eachSolution, while its borders move square by square.
 * After a move only two kinds of solution can come first: one through the square that moved, or one after the last
 * rival, since everything before that has been looked at. So a whole nudging costs about as much as one search.
 */
function rivals(n, patch, sol) {
  const all = (1 << n) - 1,
    cols = new Uint8Array(n),
    last = new Uint8Array(n);
  // Columns where patch p has squares: here[row * n + p] in this row, from[row * n + p] in this row or lower.
  const here = new Uint16Array(n * n),
    from = new Uint16Array((n + 1) * n);
  for (let i = 0; i < n * n; i++) here[Math.floor(i / n) * n + patch[i]] |= 1 << (i % n);
  for (let k = n * n - 1; k >= 0; k--) from[k] = from[k + n] | here[k];
  const changed = new Int32Array(n + 1).fill(++clock); // when a square in this row or lower last moved

  let viaRow = -1,
    viaCol = 0; // when set, a solution has to go through this square
  // side: 1 while the rows so far are those of `last` and only what comes after it counts, -1 the same for before, else 0
  // own: are the rows so far those of `sol`?
  const dfs = (row, freeCols, freePatches, lastBit, side, own) => {
    if (row === n) return !side && !own;
    if (row === viaRow) {
      // its column and patch were set aside from the start
      const bit = 1 << viaCol;
      if (bit & ((lastBit << 1) | (lastBit >> 1)) || (side && viaCol > last[row])) return false;
      cols[row] = viaCol;
      return dfs(
        row + 1,
        freeCols,
        freePatches,
        bit,
        side && viaCol === last[row] ? side : 0,
        own && viaCol === sol[row],
      );
    }
    let m = freeCols & ~((lastBit << 1) | (lastBit >> 1));
    if (row === viaRow - 1) m &= ~((5 << viaCol) >> 1);
    if (side) m &= side > 0 ? -1 << last[row] : (2 << last[row]) - 1;
    if (!m) return false;

    const alone = !side && !own && row > viaRow; // how it goes on no longer depends on the rows so far
    const key = freeCols | (freePatches << 12) | ((31 - Math.clz32(lastBit)) << 24);
    const slot = Math.imul(key, 0x9e3779b1) >>> 18;
    if (alone && deadKey[slot] === key && deadAt[slot] >= changed[row]) return false;

    // A patch without a free column further down gets its Pepper in this row. Only one patch can.
    let now = -1;
    for (let q = freePatches, below = (row + 1) * n; q; q &= q - 1) {
      const p = 31 - Math.clz32(q & -q);
      if (from[below + p] & freeCols) continue;
      if (now >= 0) return false;
      now = p;
    }
    if (now >= 0) m &= here[row * n + now];
    for (; m; m &= m - 1) {
      const bit = m & -m,
        c = 31 - Math.clz32(bit),
        p = 1 << patch[row * n + c];
      if (!(freePatches & p)) continue;
      cols[row] = c;
      if (dfs(row + 1, freeCols ^ bit, freePatches ^ p, bit, side && c === last[row] ? side : 0, own && c === sol[row]))
        return true;
    }
    if (alone) {
      deadKey[slot] = key;
      deadAt[slot] = clock;
    }
    return false;
  };

  let moved = -1;
  return {
    /** Square i now belongs to patch q. */
    move(i, q) {
      const c = i % n,
        bit = 1 << c,
        p = patch[i];
      patch[i] = q;
      moved = i;
      clock++;
      here[i - c + p] &= ~bit;
      here[i - c + q] |= bit;
      for (let k = i - c, row = Math.floor(i / n); row >= 0; k -= n, row--) {
        from[k + p] = from[k + n + p] | here[k + p];
        from[k + q] = from[k + n + q] | here[k + q];
        changed[row] = clock;
      }
    },
    /** The next rival as columns, good until the next call, or null when `sol` is the only solution. */
    next() {
      let found;
      if (moved < 0) found = dfs(0, all, all, 0, 0, true);
      else {
        viaRow = Math.floor(moved / n);
        viaCol = moved % n;
        found = dfs(0, all ^ (1 << viaCol), all ^ (1 << patch[moved]), 0, -1, true);
        viaRow = -1;
        found ||= dfs(0, all, all, 0, 1, true);
      }
      if (!found) return null;
      last.set(cols);
      return last;
    },
  };
}

const patchNumbers = r => Uint8Array.from(r, ch => ch.charCodeAt(0) - 97);

// ---------------------------------------------------------------- deductions

/** Static board data shared by all deductions. */
function makeBoard(n, patch) {
  const units = Array.from({ length: 3 * n }, () => []);
  for (let i = 0; i < n * n; i++) {
    units[patch[i]].push(i);
    units[n + Math.floor(i / n)].push(i);
    units[2 * n + (i % n)].push(i);
  }
  return { n, patch, units };
}

function touches({ n }, a, b) {
  return Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;
}

/** Would a Pepper on a rule out a Pepper on b? (a !== b) */
function sees(board, a, b) {
  const { n, patch } = board;
  return a % n === b % n || Math.floor(a / n) === Math.floor(b / n) || patch[a] === patch[b] || touches(board, a, b);
}

const unitName = (n, u) => (u < n ? 'color' : u < 2 * n ? 'row' : 'column');
const popcount = m => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};
const WORDS = ['', 'one', 'two', 'three', 'four', 'five'];

const step = (kind, tech, cells, why, text) => ({ kind, tech, cells, why, text });

/** Candidates: 1 for each unmarked square that no Pepper in `state` rules out. */
function candidates(board, state) {
  const cand = new Uint8Array(state.length);
  const peppers = [];
  for (let i = 0; i < state.length; i++) if (state[i] === PEPPER) peppers.push(i);
  for (let i = 0; i < state.length; i++) {
    cand[i] = state[i] === EMPTY && !peppers.some(p => sees(board, p, i)) ? 1 : 0;
  }
  return { cand, peppers };
}

/** Easiest deduction using tiers <= maxTier. Assumes the state holds no mistakes. */
function deduce(board, state, maxTier) {
  const { units } = board;
  const { cand, peppers } = candidates(board, state);
  const open = units.map(cells => cells.filter(i => cand[i]));
  return (
    singleCandidate(board, state, open, peppers) ||
    seenByPepper(board, state, peppers) ||
    (maxTier >= 2 && (patchInLine(board, open) || lineInPatch(board, open) || coversUnit(board, cand, open))) ||
    (maxTier >= 3 && (confinedSets(board, open, 2) || confinedSets(board, open, 3))) ||
    (maxTier >= 4 &&
      (whatIf(board, cand, open, 1) ||
        confinedSets(board, open, 4) ||
        confinedSets(board, open, 5) ||
        whatIf(board, cand, open, 3))) ||
    null
  );
}

// --- tier 1

function singleCandidate(board, state, open, peppers) {
  const { n, units } = board;
  for (let u = 0; u < 3 * n; u++) {
    if (open[u].length !== 1) continue;
    const cell = open[u][0];
    const name = unitName(n, u);
    // Also point at the Peppers that rule out squares the player has not crossed yet.
    const unmarked = units[u].filter(i => i !== cell && state[i] === EMPTY);
    const blockers = peppers.filter(p => unmarked.some(i => sees(board, p, i)));
    return step(
      'place',
      `last-in-${name}`,
      [cell],
      [...units[u], ...blockers],
      units[u].length === 1
        ? 'This color has just one square, so Pepper must nap right here.'
        : unmarked.length
          ? `Only this square is left in this ${name}. The Peppers you found rule out the others.`
          : `Only one square is still free in this ${name}, so Pepper goes here.`,
    );
  }
  return null;
}

function seenByPepper(board, state, peppers) {
  for (const p of peppers) {
    const cells = [];
    for (let i = 0; i < state.length; i++) if (state[i] === EMPTY && sees(board, p, i)) cells.push(i);
    if (cells.length) {
      return step(
        'mark',
        'seen-by-pepper',
        cells,
        [p],
        'Pepper likes her space: cross out her row, column, color and every touching square.',
      );
    }
  }
  return null;
}

// --- tier 2

/** All of a patch's candidates share a row/column: the rest of that line is out. */
function patchInLine(board, open) {
  const { n, patch } = board;
  for (let p = 0; p < n; p++) {
    if (!open[p].length) continue;
    for (const line of [n + Math.floor(open[p][0] / n), 2 * n + (open[p][0] % n)]) {
      if (!open[p].every(i => open[line].includes(i))) continue;
      const cells = open[line].filter(i => patch[i] !== p);
      const name = unitName(n, line);
      if (cells.length) {
        return step(
          'mark',
          'patch-in-line',
          cells,
          open[p],
          `This color only fits in one ${name}. Its Pepper takes that ${name}, so no other color can use it.`,
        );
      }
    }
  }
  return null;
}

/** All of a row/column's candidates share a patch: the rest of that patch is out. */
function lineInPatch(board, open) {
  const { n, patch } = board;
  for (let line = n; line < 3 * n; line++) {
    if (!open[line].length) continue;
    const p = patch[open[line][0]];
    if (!open[line].every(i => patch[i] === p)) continue;
    const cells = open[p].filter(i => !open[line].includes(i));
    const name = unitName(n, line);
    if (cells.length) {
      return step(
        'mark',
        'line-in-patch',
        cells,
        open[line],
        `This ${name} has only one color left. That color’s Pepper is somewhere in it, so cross it off elsewhere.`,
      );
    }
  }
  return null;
}

/** Squares that would rule out every candidate of some unit. Touching-only cases come first. */
function coversUnit(board, cand, open) {
  const { n } = board;
  let best = null;
  for (let u = 0; u < 3 * n; u++) {
    if (!open[u].length) continue;
    const cells = [],
      touching = [];
    for (let i = 0; i < cand.length; i++) {
      if (!cand[i] || open[u].includes(i) || !open[u].every(j => sees(board, i, j))) continue;
      cells.push(i);
      if (open[u].every(j => touches(board, i, j))) touching.push(i);
    }
    const name = unitName(n, u);
    if (touching.length) {
      return step(
        'mark',
        'touches-all',
        touching,
        open[u],
        `A Pepper here would touch every free square in this ${name}, so cross it out.`,
      );
    }
    if (cells.length && (!best || open[u].length < best.why.length)) {
      best = step(
        'mark',
        'blocks-all',
        cells,
        open[u],
        `A Pepper here would leave no free square in this ${name}, so cross it out.`,
      );
    }
  }
  return best;
}

// --- tier 3 (k = 2, 3) and tier 4 (k = 4, 5)

/** k patches that only fit in k rows/columns, or k rows/columns that only fit in k patches. */
function confinedSets(board, open, k) {
  const { n, patch } = board;
  const suffix = k > 3 ? 'many' : k;
  const line = { row: i => Math.floor(i / n), column: i => i % n };
  for (const name of ['row', 'column']) {
    const offset = name === 'row' ? n : 2 * n;
    const lineOf = line[name];

    const byPatch = findSet(
      n,
      k,
      p => maskOf(open[p], lineOf),
      (set, lines) => unitsIn(lines).flatMap(l => open[offset + l].filter(i => !((set >> patch[i]) & 1))),
    );
    if (byPatch) {
      return step(
        'mark',
        `patches-${suffix}`,
        byPatch.cells,
        unitsIn(byPatch.set).flatMap(p => open[p]),
        `These ${WORDS[k]} colors need these ${WORDS[k]} ${name}s, so no other color can use them.`,
      );
    }
    const byLine = findSet(
      n,
      k,
      l => maskOf(open[offset + l], i => patch[i]),
      (set, patches) => unitsIn(patches).flatMap(p => open[p].filter(i => !((set >> lineOf(i)) & 1))),
    );
    if (byLine) {
      return step(
        'mark',
        `lines-${suffix}`,
        byLine.cells,
        unitsIn(byLine.set).flatMap(l => open[offset + l]),
        `These ${WORDS[k]} ${name}s hold only these ${WORDS[k]} colors, so cross those colors off everywhere else.`,
      );
    }
  }
  return null;
}

const maskOf = (cells, f) => cells.reduce((m, i) => m | (1 << f(i)), 0);
const unitsIn = mask => {
  const a = [];
  for (let i = 0; mask >> i; i++) if ((mask >> i) & 1) a.push(i);
  return a;
};

/** First k-subset of 0..n-1 whose masks cover exactly k things and whose eliminations are not empty. */
function findSet(n, k, maskFor, eliminated) {
  const masks = Array.from({ length: n }, (_, i) => maskFor(i));
  const search = (from, set, size, union) => {
    if (size === k) {
      const cells = eliminated(set, union);
      return cells.length ? { set, cells } : null;
    }
    for (let i = from; i < n; i++) {
      if (!masks[i] || popcount(union | masks[i]) > k) continue;
      const hit = search(i + 1, set | (1 << i), size + 1, union | masks[i]);
      if (hit) return hit;
    }
    return null;
  };
  return search(0, 0, 0, 0);
}

// --- tier 4

/** Try a Pepper on each candidate, follow forced squares for `rounds` rounds, look for an empty unit. */
function whatIf(board, cand, open, rounds) {
  const { n, patch, units } = board;
  let best = null;
  for (let start = 0; start < cand.length; start++) {
    if (!cand[start]) continue;
    const left = cand.slice();
    const done = new Uint8Array(3 * n);
    for (let u = 0; u < 3 * n; u++) if (!open[u].length) done[u] = 1; // already has its Pepper
    const put = cell => {
      for (let i = 0; i < left.length; i++) if (left[i] && sees(board, cell, i)) left[i] = 0;
      done[patch[cell]] = done[n + Math.floor(cell / n)] = done[2 * n + (cell % n)] = 1;
    };
    put(start);
    const forced = [];
    let emptied = -1;
    for (let round = 0; round <= rounds && emptied < 0; round++) {
      const singles = [];
      for (let u = 0; u < 3 * n && emptied < 0; u++) {
        if (done[u]) continue;
        let count = 0,
          last = -1;
        for (const i of units[u])
          if (left[i]) {
            count++;
            last = i;
          }
        if (count === 0) emptied = u;
        else if (count === 1) singles.push(last);
      }
      if (emptied >= 0 || !singles.length || round === rounds) break;
      for (const c of singles)
        if (left[c]) {
          put(c);
          forced.push(c);
        }
    }
    if (emptied < 0) continue;
    const links = rounds > 1 ? forced : forced.filter(f => open[emptied].some(i => sees(board, f, i)));
    if (!best || links.length < best.links.length) best = { start, emptied, links };
  }
  if (!best) return null;
  const name = unitName(n, best.emptied);
  const why = [...new Set([...best.links, ...open[best.emptied]])].filter(i => i !== best.start);
  return rounds === 1
    ? step(
        'mark',
        'what-if',
        [best.start],
        why,
        `Imagine Pepper here: the next forced move leaves this ${name} empty. Cross it out!`,
      )
    : step(
        'mark',
        'what-if-long',
        [best.start],
        why,
        `Imagine Pepper here and follow the forced moves: this ${name} ends up empty. Cross it out!`,
      );
}

/**
 * The easiest useful next move for the player's actual state, or null when all Peppers are placed.
 *   place: put a Pepper on cells[0].   mark: cross out cells.   fix: clear cells back to empty
 *   (a wrongly crossed square, or a wrongly placed Pepper).
 */
export function nextStep({ n, r, s, state }) {
  const isHome = i => colOf(s, Math.floor(i / n)) === i % n;
  const wrongPeppers = [],
    wrongCrosses = [];
  let placed = 0;
  for (let i = 0; i < n * n; i++) {
    if (state[i] === PEPPER) isHome(i) ? placed++ : wrongPeppers.push(i);
    else if (state[i] === CROSS && isHome(i)) wrongCrosses.push(i);
  }
  if (wrongPeppers.length) {
    return step(
      'fix',
      'wrong-pepper',
      wrongPeppers,
      [],
      wrongPeppers.length === 1
        ? "This Pepper isn't comfy here. Pick her up and try another square."
        : "These Peppers aren't comfy here. Pick them up and try other squares.",
    );
  }
  if (wrongCrosses.length) {
    return step(
      'fix',
      'wrong-cross',
      wrongCrosses,
      [],
      wrongCrosses.length === 1
        ? 'Oops, Pepper needs this square! Remove its cross.'
        : 'Oops, Pepper needs these squares! Remove their crosses.',
    );
  }
  if (placed === n) return null;

  const found = deduce(makeBoard(n, patchNumbers(r)), state, 4);
  if (found) return found;
  // Only reachable on boards that did not come from generate().
  const row = [...s].findIndex((_, y) => state[y * n + colOf(s, y)] !== PEPPER);
  return step(
    'place',
    'reveal',
    [row * n + colOf(s, row)],
    [],
    'This one is tricky, so here is a treat: Pepper goes here.',
  );
}

/** Apply a step to a state in place. Handy for auto-play and tests. */
export function applyStep(state, { kind, cells }) {
  const value = kind === 'place' ? PEPPER : kind === 'mark' ? CROSS : EMPTY;
  for (const i of cells) state[i] = value;
  return state;
}

/** Solve from blank by deduction only. Returns { t, d }, or null if that needs tiers above maxTier. */
export function grade(n, r, maxTier = 4) {
  const board = makeBoard(n, patchNumbers(r));
  const state = new Uint8Array(n * n);
  let t = 1,
    d = 0,
    placed = 0;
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

// ---------------------------------------------------------------- generator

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
  const out = [],
    x = i % n;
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
    let bestKey = -1,
      cell = -1;
    const mine = edge[p];
    for (let e = 0; e < mine.length; e++) {
      const i = mine[e],
        near = nextTo[i];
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
    let pick = rand() * total,
      p = 0;
    for (let q = 0; q < n; q++) {
      if (!edge[q].length) continue;
      p = q;
      if ((pick -= appetite[q]) <= 0) break;
    }
    growOnce(p);
  }
}

// kept between calls, so nothing has to be made anew for each square
const queue = new Uint8Array(144),
  seenIn = new Int32Array(144);
let flood = 0;
/** Is patch p still in one piece without square `gone`? */
function connectedWithout(patch, p, gone, nextTo, size) {
  const near = nextTo[gone];
  let sides = 0,
    start = -1;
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
  const search = rivals(n, patch, sol),
    square = new Uint8Array(4 * n),
    to = new Uint8Array(4 * n);
  for (let round = 0; round < 6 * n; round++) {
    const rival = search.next();
    if (!rival) return true;
    let moves = 0;
    for (let row = 0; row < n; row++) {
      if (rival[row] === sol[row]) continue;
      const i = row * n + rival[row],
        p = patch[i];
      if (size[p] <= minSize || !connectedWithout(patch, p, i, nextTo, size[p])) continue;
      for (const j of nextTo[i])
        if (patch[j] !== p) {
          square[moves] = i;
          to[moves++] = patch[j];
        }
    }
    if (!moves) return false;
    const pick = Math.floor(rand() * moves),
      i = square[pick],
      q = to[pick];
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
 * tier (1..4, optional): the hardest technique it should need. Tier 1 is only possible for n <= 6,
 * because it needs a one-square patch to get started; larger boards treat it as 2.
 * Same arguments, same puzzle. If the exact tier does not turn up in `tries` attempts,
 * the closest one found is returned (check .t).
 */
export function generate({ n, seed = 1, tier, tries = 1500 }) {
  if (!(n >= 5 && n <= 12)) throw new RangeError('n must be 5..12');
  const want = tier && Math.max(tier, n >= 7 ? 2 : 1);
  const rand = rng(`${n}/${want || 0}/${seed}`);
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
