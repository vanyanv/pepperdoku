// The next thing a player could work out on a board, with the reason in words: what Hint shows, and what makes a board "solvable without guessing".
// "Units" are numbered 0..n-1 patches, n..2n-1 rows, 2n..3n-1 columns.
// A "candidate" is an unmarked square that no placed Pepper rules out.

import {
  CROSS,
  EMPTY,
  PEPPER,
  answerColumn,
  columnOf,
  isHome,
  patchNumbers,
  rowOf,
  rulesOut,
  touches,
} from './board-logic.js';

/** Static board data shared by all deductions. */
export function makeBoard(n, patch) {
  const units = Array.from({ length: 3 * n }, () => []);
  for (let i = 0; i < n * n; i++) {
    units[patch[i]].push(i);
    units[n + Math.floor(i / n)].push(i);
    units[2 * n + (i % n)].push(i);
  }
  return { n, patch, units };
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
function candidates({ n, patch }, state) {
  const cand = new Uint8Array(state.length);
  const peppers = [];
  for (let i = 0; i < state.length; i++) if (state[i] === PEPPER) peppers.push(i);
  for (let i = 0; i < state.length; i++) {
    cand[i] = state[i] === EMPTY && !peppers.some(p => rulesOut(n, patch, p, i)) ? 1 : 0;
  }
  return { cand, peppers };
}

/** Easiest deduction using tiers <= maxTier. Assumes the state holds no mistakes. */
export function deduce(board, state, maxTier) {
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

/** A unit with one free square left: Pepper goes there. */
function singleCandidate({ n, patch, units }, state, open, peppers) {
  for (let u = 0; u < 3 * n; u++) {
    if (open[u].length !== 1) continue;
    const cell = open[u][0];
    const name = unitName(n, u);
    // Also point at the Peppers that rule out squares the player has not crossed yet.
    const unmarked = units[u].filter(i => i !== cell && state[i] === EMPTY);
    const blockers = peppers.filter(p => unmarked.some(i => rulesOut(n, patch, p, i)));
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

/** Squares a found Pepper rules out and nobody has crossed yet. */
function seenByPepper({ n, patch }, state, peppers) {
  for (const p of peppers) {
    const cells = [];
    for (let i = 0; i < state.length; i++) if (state[i] === EMPTY && rulesOut(n, patch, p, i)) cells.push(i);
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
  const { n, patch } = board;
  let best = null;
  for (let u = 0; u < 3 * n; u++) {
    if (!open[u].length) continue;
    const cells = [];
    const touching = [];
    for (let i = 0; i < cand.length; i++) {
      if (!cand[i] || open[u].includes(i) || !open[u].every(j => rulesOut(n, patch, i, j))) continue;
      cells.push(i);
      if (open[u].every(j => touches(n, i, j))) touching.push(i);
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
  const line = { row: i => rowOf(n, i), column: i => columnOf(n, i) };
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

/**
 * Suppose Pepper naps in `start`, and follow the squares that forces for `rounds` rounds.
 * Answers the first unit left without a free square, -1 when there is none, and the squares that were forced on the way.
 */
function followForced({ n, patch, units }, cand, open, start, rounds) {
  const left = cand.slice();
  const done = new Uint8Array(3 * n);
  for (let u = 0; u < 3 * n; u++) if (!open[u].length) done[u] = 1; // already has its Pepper
  const put = cell => {
    for (let i = 0; i < left.length; i++) if (left[i] && rulesOut(n, patch, cell, i)) left[i] = 0;
    done[patch[cell]] = done[n + Math.floor(cell / n)] = done[2 * n + (cell % n)] = 1;
  };
  put(start);
  const forced = [];
  for (let round = 0; round <= rounds; round++) {
    const singles = [];
    for (let u = 0; u < 3 * n; u++) {
      if (done[u]) continue;
      let count = 0;
      let last = -1;
      for (const i of units[u])
        if (left[i]) {
          count++;
          last = i;
        }
      if (count === 0) return { emptied: u, forced };
      if (count === 1) singles.push(last);
    }
    if (!singles.length || round === rounds) break;
    for (const c of singles)
      if (left[c]) {
        put(c);
        forced.push(c);
      }
  }
  return { emptied: -1, forced };
}

/** Try a Pepper on each candidate: one that leaves a unit empty can be crossed out. The shortest explanation wins. */
function whatIf(board, cand, open, rounds) {
  const { n, patch } = board;
  let best = null;
  for (let start = 0; start < cand.length; start++) {
    if (!cand[start]) continue;
    const { emptied, forced } = followForced(board, cand, open, start, rounds);
    if (emptied < 0) continue;
    const links = rounds > 1 ? forced : forced.filter(f => open[emptied].some(i => rulesOut(n, patch, f, i)));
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
  const wrongPeppers = [];
  const wrongCrosses = [];
  let placed = 0;
  for (let i = 0; i < n * n; i++) {
    if (state[i] === PEPPER) isHome(s, n, i) ? placed++ : wrongPeppers.push(i);
    else if (state[i] === CROSS && isHome(s, n, i)) wrongCrosses.push(i);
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
  const row = [...s].findIndex((_, y) => state[y * n + answerColumn(s, y)] !== PEPPER);
  return step(
    'place',
    'reveal',
    [row * n + answerColumn(s, row)],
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
