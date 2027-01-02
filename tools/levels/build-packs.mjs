// Writes levels/0.json … levels/29.json: levels 201 onwards, 500 to a file, each a string of patches + answers.
// Usage: node build-packs.mjs pool.jsonl [more.jsonl]   (one generated puzzle per line: {n,r,s,d,t}), then node ../hard.mjs
// Every puzzle that is used is solved again from scratch: one answer, reachable by reasoning alone.
//
// The levels come in waves of ten: they climb to a hard one, rest, climb to a harder one and rest again. The waves themselves rise slowly, from
// 1.3 times the work of an ordinary 8 by 8 at level 201 to 1.8 at 2,000 and 2 at 5,000, and stay there. Only the hard ones need a "what if" step.
// Every other wave has a gentle 11 by 11, and from level 500 on every fifth one ends on a 12 by 12, a Big quilt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { countSolutions } from '../../game/rules/board-solver.js';
import { isBig } from '../../game/data/hard-levels.js';
import { effort, work } from '../effort.mjs';
const PACKS = +process.env.PACKS || 30,
  PACK = 500,
  FIRST = 200,
  WANT = PACKS * PACK;
const shape = ({ n, r }) =>
  [
    (x, y) => [x, y],
    (x, y) => [n - 1 - x, y],
    (x, y) => [x, n - 1 - y],
    (x, y) => [n - 1 - x, n - 1 - y],
    (x, y) => [y, x],
    (x, y) => [n - 1 - y, x],
    (x, y) => [y, n - 1 - x],
    (x, y) => [n - 1 - y, n - 1 - x],
  ]
    .map(f => {
      const names = {};
      let out = '',
        k = 0;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const [a, b] = f(x, y);
          out += names[r[b * n + a]] ??= String.fromCharCode(97 + k++);
        }
      return out;
    })
    .sort()[0];
const fits = ({ n, r, s }) => {
  const c = [...String(s)].map(v => parseInt(v, 36));
  return (
    c.length === n &&
    new Set(c).size === n &&
    new Set(c.map((x, y) => r[y * n + x])).size === n &&
    c.every((x, y) => x < n && (!y || Math.abs(x - c[y - 1]) > 1))
  );
}; // the stored answer is that one answer
const old = JSON.parse(readFileSync(new URL('../../game/data/levels.json', import.meta.url))),
  seen = new Set([...old.journey, ...old.daily].map(shape)),
  all = [];
let twins = 0;
for (const f of process.argv.slice(2))
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    let p;
    try {
      p = JSON.parse(line);
    } catch {
      continue;
    }
    const k = shape(p);
    if (seen.has(k)) {
      twins++;
      continue;
    }
    seen.add(k);
    all.push({ ...p, e: effort(p) });
  }

/* ---------- what each level should be ---------- */
const line = (v, points) => {
  for (let k = 1; k < points.length; k++) {
    const [a, x] = points[k - 1],
      [b, y] = points[k];
    if (v <= b) return x + ((y - x) * Math.max(0, v - a)) / (b - a);
  }
  return points.at(-1)[1];
};
export const rise = lvl =>
  line(lvl, [
    [201, 1.3],
    [2000, 1.8],
    [5000, 2],
  ]);
let seed = 7;
const rand = k => (seed = (seed * 48271) % 2147483647) % k;
/** One wave: [kind, how much of the usual work]. Where the two hard ones are changes a little, so nobody can count on it. */
function wave(w) {
  const big = isBig(FIRST + w * 10 + 9),
    a = 3 + rand(3),
    b = big ? 7 : a + 3 + rand(9 - a - 3),
    out = [],
    climb = (from, to, k) =>
      Array.from({ length: k }, (_, i) => ['plain', from + (to - from) * (k > 1 ? i / (k - 1) : 0.5)]);
  out.push(
    ...climb(0.85, 1.12, a),
    ['hard', 1.4],
    ['rest', 0.7],
    ...climb(0.92, 1.1, b - a - 2),
    ['hard', 1.58],
    ['rest', 0.7],
    ...climb(0.85, 0.95, 9 - b - 1),
  );
  if (big) out[9] = ['big', 0];
  if (w % 2) out[a - 1] = ['wide', 0];
  return out;
}
const sort = p => (p.n >= 12 ? 'big' : p.n === 11 && (p.t < 4 || p.e < 2.5) ? 'wide' : p.t === 4 ? 'hard' : 'plain'),
  shelf = { big: [], wide: [], hard: [], plain: [] };
for (const p of all) shelf[sort(p)].push(p);
shelf.rest = shelf.plain.filter(p => p.n < 9);
for (const k in shelf) shelf[k].sort((a, b) => a.e - b.e || (a.r < b.r ? -1 : 1));
const gone = new Set(),
  checked = p => {
    const w = work(p);
    return !!w && w.d === p.d && (p.t === 4) === w.deep > 0 && w.deep <= 8 && fits(p) && countSolutions(p.n, p.r) === 1;
  };
/** The board on the shelf that comes closest, other than the sizes just played. A rest is always a small board. */
function take(kind, want, last) {
  const l = shelf[kind];
  let lo = 0,
    hi = l.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (l[m].e < want) lo = m + 1;
    else hi = m;
  }
  for (;;) {
    let best = null,
      low = Infinity;
    const look = p => {
      if (gone.has(p)) return;
      const c =
        Math.abs(Math.log(p.e / want)) +
        (kind !== 'wide' && kind !== 'big'
          ? (p.n === last[0] ? 0.06 : 0) + (p.n === last[1] ? 0.03 : 0) + (p.n - 7) * 0.015 + (p.n > 10 ? 0.08 : 0)
          : 0);
      if (c < low) {
        low = c;
        best = p;
      }
    };
    for (let i = lo, k = 0; i < l.length && k < 700; i++) {
      if (!gone.has(l[i])) k++;
      look(l[i]);
    }
    for (let i = lo - 1, k = 0; i >= 0 && k < 700; i--) {
      if (!gone.has(l[i])) k++;
      look(l[i]);
    }
    if (!best) throw new Error(`no ${kind} board left near ${want.toFixed(2)}`);
    gone.add(best);
    if (checked(best)) return best;
    bad++;
  }
}
let bad = 0;
const out = [],
  off = [],
  last = [0, 0];
for (let w = 0; w < WANT / 10; w++)
  for (const [kind, part] of wave(w)) {
    const lvl = FIRST + out.length + 1,
      want =
        kind === 'wide'
          ? Math.min(2.1, Math.max(1.6, rise(lvl) * 1.12))
          : kind === 'big'
            ? Math.min(2.6, Math.max(2, rise(lvl) * 1.3))
            : rise(lvl) * part,
      p = take(kind, want, last);
    off.push(Math.abs(p.e / want - 1));
    last.unshift(p.n);
    last.pop();
    out.push({ ...p, kind });
  }
const dir = new URL('../../game/data/levels/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (let k = 0; k < PACKS; k++)
  writeFileSync(new URL(k + '.json', dir), JSON.stringify(out.slice(k * PACK, k * PACK + PACK).map(p => p.r + p.s)));
const mid = (l, q = 0.5) => [...l].sort((a, b) => a - b)[Math.floor(l.length * q)],
  pct = (l, f) => Math.round((100 * l.filter(f).length) / l.length) + '%';
console.log(
  `${all.length} in the pool, ${twins} repeats dropped, ${bad} failed the check. Off by ${(100 * mid(off)).toFixed(1)}% in the middle, ${(100 * mid(off, 0.95)).toFixed(0)}% at the 95th of 100.`,
);
for (const [a, b] of [
  [201, 300],
  [301, 500],
  [501, 1000],
  [1001, 2000],
  [2001, 5000],
  [5001, 10000],
  [10001, FIRST + WANT],
]) {
  const l = out.slice(a - FIRST - 1, b - FIRST),
    of = k => l.filter(p => p.kind === k).map(p => p.e);
  console.log(
    `${a} to ${b}: ordinary ${mid(of('plain')).toFixed(2)}, rest ${mid(of('rest')).toFixed(2)}, hard ${mid(of('hard')).toFixed(2)}, up to 8 by 8 ${pct(l, p => p.n < 9)}, sizes ${[7, 8, 9, 10, 11, 12].map(n => `${n}: ${l.filter(p => p.n === n).length}`).join(', ')}, same size twice ${pct(l, (p, i) => i && l[i - 1].n === p.n)}`,
  );
}
