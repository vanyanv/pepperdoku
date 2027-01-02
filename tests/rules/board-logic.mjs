// Checks every level and fuzzes the hint engine. Usage: node tests/rules/board-logic.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TECHNIQUES, grade } from '../../game/rules/board-rating.js';
import { applyStep, nextStep } from '../../game/rules/board-hints.js';
import { answerColumn as colOf } from '../../game/rules/board-logic.js';
import { countSolutions } from '../../game/rules/board-solver.js';
import { generate } from '../../game/rules/board-generator.js';
import { diceFor as rng } from '../../game/rules/board-dice.js';

const { journey, daily } = JSON.parse(readFileSync(new URL('../../game/data/levels.json', import.meta.url)));
const levels = [...journey, ...daily];
const usedTechs = {};

function checkBoard({ n, r, s }) {
  assert.equal(r.length, n * n);
  assert.equal(s.length, n);
  const cells = {};
  [...r].forEach((p, i) => (cells[p] ||= []).push(i));
  assert.deepEqual(Object.keys(cells).sort(), [...'abcdefghijkl'].slice(0, n));
  let singles = 0;
  for (const [p, list] of Object.entries(cells)) {
    if (list.length === 1) singles++;
    const queue = [list[0]],
      seen = new Set(queue);
    for (const i of queue) {
      for (const j of [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1]) {
        if (r[j] === p && !seen.has(j)) {
          seen.add(j);
          queue.push(j);
        }
      }
    }
    assert.equal(seen.size, list.length, `patch ${p} is in pieces`);
  }
  assert(singles <= (n >= 7 ? 0 : 1), 'too many one-square patches');
  const cols = [...s].map((_, y) => colOf(s, y));
  assert.equal(new Set(cols).size, n);
  assert.equal(new Set(cols.map((c, y) => r[y * n + c])).size, n);
  cols.forEach((c, y) => assert(c < n && (!y || Math.abs(c - cols[y - 1]) > 1)));
  assert.equal(countSolutions(n, r), 1);
}

/** Slow, obviously right counter, to cross-check countSolutions. */
function naiveCount(n, r, limit, cols = []) {
  const y = cols.length;
  if (y === n) return 1;
  let total = 0;
  for (let c = 0; c < n && total < limit; c++) {
    if (cols.includes(c) || (y && Math.abs(cols[y - 1] - c) < 2)) continue;
    if (cols.some((k, q) => r[q * n + k] === r[y * n + c])) continue;
    total += naiveCount(n, r, limit - total, [...cols, c]);
  }
  return total;
}

/** Follow nextStep to the end, checking every step. Returns the hardest tier used. */
function autoSolve(level, state) {
  const { n, s } = level;
  let tier = 1;
  for (let count = 0; ; count++) {
    assert(count < 3 * n * n, 'endless hints');
    const before = state.slice();
    const move = nextStep({ ...level, state });
    assert.deepEqual(state, before, 'nextStep must not change the state');
    if (!move) break;
    const { kind, tech, cells, why, text } = move;
    usedTechs[tech] = (usedTechs[tech] || 0) + 1;
    assert(cells.length && new Set(cells).size === cells.length);
    assert(text.length < 110 && !/undefined/.test(text), text);
    assert.notEqual(tech, 'reveal');
    assert(why.every(i => i >= 0 && i < n * n));
    if (kind !== 'fix') assert(why.length, `${tech} gives no reason`);
    for (const i of cells) {
      const home = colOf(s, Math.floor(i / n)) === i % n;
      if (kind === 'place') assert(home && state[i] === 0 && cells.length === 1);
      else if (kind === 'mark') assert(!home && state[i] === 0, `${tech} is wrong or a no-op`);
      else assert(home ? state[i] === 1 : state[i] === 2);
    }
    if (kind === 'fix') {
      for (let i = 0; i < n * n; i++) {
        const home = colOf(s, Math.floor(i / n)) === i % n;
        if (tech === 'wrong-cross' && home && state[i] === 1) assert(cells.includes(i));
      }
    }
    tier = Math.max(tier, TECHNIQUES[tech].tier);
    applyStep(state, move);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) assert.equal(state[y * n + x] === 2, colOf(s, y) === x);
  return tier;
}

// 1. Every stored level.
for (const [name, list] of Object.entries({ journey, daily })) {
  list.forEach((level, i) => {
    try {
      checkBoard(level);
      assert.equal(autoSolve(level, new Uint8Array(level.n ** 2)), level.t);
      assert.deepEqual(grade(level.n, level.r), { t: level.t, d: level.d });
    } catch (e) {
      e.message = `${name} ${i + 1}: ${e.message}`;
      throw e;
    }
  });
}
assert.equal(journey.length, 200);
assert.equal(daily.length, 420);
assert.equal(new Set(levels.map(l => l.r)).size, levels.length, 'duplicate boards');
assert.deepEqual(
  [50, 100, 105, 150, 200].map(L => journey[L - 1].n),
  [9, 10, 10, 10, 11],
);
journey.forEach(({ n }, i) => {
  if (i < 30) assert.equal(n, i < 3 ? 5 : i < 10 ? 6 : 7);
});
console.log(`ok  ${levels.length} levels: connected, unique, correct, solvable by hints, no duplicates`);

// 2. Random part-played boards: right and wrong crosses, right and wrong Peppers.
const rand = rng('fuzz');
let fuzzed = 0;
for (const level of levels) {
  for (let k = 0; k < 12; k++) {
    const { n, s } = level,
      state = new Uint8Array(n * n);
    const pCross = rand(),
      pPepper = rand() * 0.7;
    const pWrongCross = k % 3 === 1 ? 0.3 : 0,
      pWrongPepper = k % 6 === 2 ? 0.05 : 0;
    for (let i = 0; i < n * n; i++) {
      const home = colOf(s, Math.floor(i / n)) === i % n;
      if (home) state[i] = rand() < pPepper ? 2 : rand() < pWrongCross ? 1 : 0;
      else state[i] = rand() < pWrongPepper ? 2 : rand() < pCross ? 1 : 0;
    }
    autoSolve(level, state);
    fuzzed++;
  }
}
console.log(`ok  ${fuzzed} random states solved by hints`);

// 3. countSolutions against the naive counter, on boards with several solutions too.
let many = 0;
for (let k = 0; k < 400; k++) {
  const { n, r } = levels[k];
  if (n > 8) continue;
  const cells = [...r];
  for (let m = 0; m < 6; m++) cells[Math.floor(rand() * n * n)] = cells[Math.floor(rand() * n * n)];
  const expected = naiveCount(n, cells, 50);
  if (expected > 1) many++;
  assert.equal(countSolutions(n, cells.join(''), 50), expected);
}
console.log(`ok  countSolutions agrees with a naive solver (${many} boards had several solutions)`);

// 4. Fresh puzzles: deterministic and valid.
for (let n = 5; n <= 12; n++) {
  for (let tier = 1; tier <= 4; tier++) {
    const a = generate({ n, seed: 7, tier });
    assert.deepEqual(a, generate({ n, seed: 7, tier }));
    checkBoard(a);
    assert.equal(autoSolve(a, new Uint8Array(n * n)), a.t);
  }
}
console.log('ok  generate is deterministic and valid for every size and tier');

const histogram = (list, key) => JSON.stringify(list.reduce((h, l) => ({ ...h, [l[key]]: (h[l[key]] || 0) + 1 }), {}));
for (const [name, list] of Object.entries({ journey, daily })) {
  console.log(`${name}: tiers ${histogram(list, 't')}  sizes ${histogram(list, 'n')}`);
}
console.log('hint techniques seen:', JSON.stringify(usedTechs));

// A turned board is the same puzzle: one answer, and every square maps back to its own place.
const { cellOf, nextTurn, turned } = await import('../../game/rules/turned-board.js');
for (const l of levels) {
  let turn = 0;
  for (let k = 0; k < 4; k++) {
    const last = turn;
    turn = nextTurn(turn, l.n);
    assert.notEqual(turn % 8, last % 8);
    const v = turned(l, turn);
    checkBoard(v);
    assert.equal(new Set([...Array(l.n ** 2).keys()].map(i => cellOf(turn, l.n, i))).size, l.n ** 2);
    for (let y = 0; y < l.n; y++) {
      const c = cellOf(turn, l.n, y * l.n + colOf(v.s, y));
      assert.equal(colOf(l.s, (c / l.n) | 0), c % l.n);
    }
  }
}
console.log('ok  turned boards are the same puzzle');
