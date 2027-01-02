// Every level from 201 on: one answer, reachable by reasoning alone, in waves of ten that rise slowly. PART=0..3 checks a quarter of them.
import { readFileSync } from 'node:fs';
import { countSolutions } from '../../game/rules/board-solver.js';
import { isBig, isHard } from '../../game/data/hard-levels.js';
import { effort, work } from '../../tools/effort.mjs';
let bad = 0;
const ok = (what, yes, more = '') => {
  if (!yes) bad++;
  console.log(yes ? 'ok  ' : 'FAIL', what, yes ? '' : JSON.stringify(more));
};
const read = f => JSON.parse(readFileSync(new URL('../../' + f, import.meta.url))),
  J = read('game/data/levels.json'),
  FIRST = J.journey.length,
  part = process.env.PART;
const all = Array.from({ length: 30 }, (_, k) => read(`game/data/levels/${k}.json`))
    .flat()
    .map((v, k) => {
      const n = Math.floor(Math.sqrt(v.length));
      return { i: FIRST + k, n, r: v.slice(0, n * n), s: v.slice(n * n) };
    }),
  mine = all.filter((_, k) => part == null || ((k / 10) | 0) % 4 === +part);
ok(
  '15,000 of them, and none twice',
  all.length === 15000 &&
    new Set([...J.journey, ...J.daily, ...all].map(l => l.r)).size === all.length + J.journey.length + J.daily.length,
);
const fits = ({ n, r, s }) => {
  const c = [...s].map(v => parseInt(v, 36));
  return (
    c.length === n &&
    new Set(c).size === n &&
    new Set(c.map((x, y) => r[y * n + x])).size === n &&
    c.every((x, y) => x < n && (!y || Math.abs(x - c[y - 1]) > 1))
  );
};
const wrong = mine.filter(l => !fits(l) || countSolutions(l.n, l.r) !== 1).map(l => l.i + 1);
ok('one answer each, and it is the stored one', !wrong.length, wrong.slice(0, 9));
for (const l of mine) {
  const w = work(l);
  l.e = w ? effort(w) : 0;
  l.deep = w?.deep;
}
ok(
  'no guessing',
  mine.every(l => l.e),
  mine
    .filter(l => !l.e)
    .map(l => l.i + 1)
    .slice(0, 9),
);
const odd = mine.filter(l => l.deep && !isHard(l.i) && l.n < 11).map(l => l.i + 1);
ok('"what if" only on hard levels and the biggest boards', !odd.length, odd.slice(0, 9));
ok(
  'a Big quilt every fifty levels from 500 on',
  all.every(l => isBig(l.i) === (l.n === 12) && isBig(l.i) === (l.i >= 499 && l.i % 50 === 49)) && !isBig(15249),
);
ok(
  'two hard ones in every ten',
  all.every((l, k) => k % 10 || Array.from({ length: 10 }, (_, j) => isHard(l.i + j)).filter(Boolean).length === 2),
);
ok(
  'and never next to each other',
  all.every(l => !(isHard(l.i) && isHard(l.i + 1))),
);
const mid = (a, b) => {
    const l = mine
      .filter(l => l.i >= a - 1 && l.i < b && !isHard(l.i) && l.n < 11)
      .map(l => l.e)
      .sort((a, b) => a - b);
    return l[l.length >> 1];
  },
  rise = [
    [201, 400],
    [401, 1000],
    [1001, 2000],
    [2001, 4000],
    [5001, 10000],
    [10001, 15200],
  ].map(([a, b]) => mid(a, b));
ok(
  'it rises slowly, then stays',
  rise.every((v, k) => !k || (v >= rise[k - 1] * 0.97 && v < rise[k - 1] * 1.3)) &&
    Math.abs(rise[5] / rise[4] - 1) < 0.03,
  rise,
);
console.log(bad ? `FAILED ${bad}` : 'levels: all passed');
process.exit(bad ? 1 : 0);
