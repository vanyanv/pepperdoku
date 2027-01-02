// Writes game/data/levels.json: { journey: [200 levels], daily: [420 levels] }. Usage: node build-levels.mjs
// Deterministic: the same code always writes the same file.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { generate } from '../../game/rules/board-generator.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const lerp = (points, x) => {
  const i = clamp(
    points.findIndex(([px]) => px >= x),
    1,
    points.length - 1,
  );
  const [x0, y0] = points[i - 1],
    [x1, y1] = points[i];
  return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1);
};

/** What journey level L (1-based) should be: size, tier, target difficulty score. */
function journeyPlan(L) {
  const early = [
    [5, 1, 5],
    [5, 1, 6],
    [5, 2, 9],
    [6, 1, 6],
    [6, 2, 20],
    [6, 1, 7],
    [6, 2, 12],
    [6, 2, 16],
    [6, 2, 22],
    [6, 3, 34],
  ];
  if (L <= early.length) return early[L - 1];
  // Position in the five-level wave: 0 = breather, 4 = spike.
  const wave = (L - 1) % 5;
  const size =
    lerp(
      [
        [31, 7.6],
        [75, 8.4],
        [130, 9.3],
        [200, 10],
      ],
      L,
    ) + [-0.5, -0.2, 0, 0.1, 0.3][wave];
  const n = L <= 30 ? 7 : clamp(Math.round(size), 7, 10);
  const tier = clamp(
    Math.round(
      lerp(
        [
          [11, 2],
          [100, 2.6],
          [200, 3],
        ],
        L,
      ) + [-0.6, -0.2, 0, 0.1, 0.9][wave],
    ),
    2,
    4,
  );
  const d =
    lerp(
      [
        [11, 20],
        [30, 30],
        [100, 55],
        [200, 85],
      ],
      L,
    ) * [0.55, 0.8, 0.95, 1.1, 1.7][wave];
  return [n, tier, d];
}

/**
 * Levels 50 to 200 were chosen again in 1.9.0, for boards that grow in waves: small ones in between,
 * a big one every fifth level, 9x9 at 50, 10x10 at 100 and 11x11 at 200. { n, tiers, target score }.
 */
const FROM = 50,
  UNTIL = 200;
function wavePlan(L) {
  const i = (L - 1) % 10,
    peak = L % 5 === 0;
  const n =
    L === 200 ? 11 : L === 100 ? 10 : (L <= 100 ? [6, 7, 8, 7, 9, 6, 7, 8, 9, 9] : [7, 8, 7, 9, 10, 7, 8, 9, 8, 10])[i];
  const bySize = { 6: 0.7, 7: 0.85, 8: 1, 9: 1.2, 10: 1.5, 11: 1.9 }[n];
  return {
    n,
    tiers: !peak ? [2, 3] : L < 100 ? [3] : [4],
    target:
      lerp(
        [
          [50, 45],
          [100, 65],
          [200, 90],
        ],
        L,
      ) *
      bySize *
      (peak ? 1.35 : 1),
  };
}

/** Daily puzzles roll through a seven-day wave, with a tiny or a jumbo quilt now and then. */
function dailyPlan(i) {
  if (i % 28 === 13) return [10, 2, 45];
  if (i % 28 === 0) return [6, 1, 6];
  return [
    [7, 2, 22],
    [7, 2, 30],
    [8, 2, 32],
    [7, 3, 45],
    [8, 3, 55],
    [9, 2, 42],
    [9, 3, 70],
  ][i % 7];
}

/** Same key for boards that are rotations or reflections of each other. */
function shapeKey({ n, r }) {
  const at = [
    (x, y) => [x, y],
    (x, y) => [n - 1 - x, y],
    (x, y) => [x, n - 1 - y],
    (x, y) => [n - 1 - x, n - 1 - y],
    (x, y) => [y, x],
    (x, y) => [n - 1 - y, x],
    (x, y) => [y, n - 1 - x],
    (x, y) => [n - 1 - y, n - 1 - x],
  ];
  return at
    .map(f => {
      const names = {};
      let out = '',
        used = 0;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const [fx, fy] = f(x, y);
          out += names[r[fy * n + fx]] ??= String.fromCharCode(97 + used++);
        }
      return out;
    })
    .sort()[0];
}

const plans = [
  ...Array.from({ length: 200 }, (_, i) => journeyPlan(i + 1)),
  ...Array.from({ length: 420 }, (_, i) => dailyPlan(i)),
];

// Make a pool per (size, tier), then let each level take the unused puzzle nearest its target d.
const need = {};
for (const [n, tier] of plans) need[`${n}/${tier}`] = (need[`${n}/${tier}`] || 0) + 1;
const seen = new Set(),
  pools = {};
for (const [key, count] of Object.entries(need)) {
  const [n, tier] = key.split('/').map(Number);
  const pool = (pools[key] = []);
  for (let seed = 0; pool.length < Math.ceil(count * 1.5) + 12; seed++) {
    const puzzle = generate({ n, tier, seed: `quilt-${seed}` });
    const shape = shapeKey(puzzle);
    if (puzzle.t !== tier || seen.has(shape)) continue;
    seen.add(shape);
    pool.push(puzzle);
  }
}
const levels = plans.map(([n, tier, target]) => {
  const pool = pools[`${n}/${tier}`];
  let k = 0;
  pool.forEach((p, i) => {
    if (Math.abs(p.d - target) < Math.abs(pool[k].d - target)) k = i;
  });
  const [{ r, s, t, d }] = pool.splice(k, 1);
  return { n, r, s, t, d };
});

// The second choice for levels 50 to 200. It comes last, so every other level and daily stays what it was.
const waves = Array.from({ length: UNTIL - FROM + 1 }, (_, i) => ({ L: FROM + i, ...wavePlan(FROM + i) }));
const packs = new URL('../../game/data/levels/', import.meta.url);
for (const f of existsSync(packs) ? readdirSync(packs) : [])
  for (const v of JSON.parse(readFileSync(new URL(f, packs)))) {
    const n = Math.floor(Math.sqrt(v.length));
    seen.add(shapeKey({ n, r: v.slice(0, n * n) }));
  }
const fresh = {};
for (const { n, tiers } of waves)
  for (const tier of tiers) {
    if (fresh[`${n}/${tier}`]) continue;
    const pool = (fresh[`${n}/${tier}`] = []);
    const count = 40 + 2 * waves.filter(w => w.n === n && w.tiers.includes(tier)).length;
    for (let seed = 0; pool.length < count; seed++) {
      const puzzle = generate({ n, tier, seed: `wave-${seed}` }),
        shape = shapeKey(puzzle);
      if (puzzle.t !== tier || seen.has(shape)) continue;
      seen.add(shape);
      pool.push(puzzle);
    }
  }
for (const { L, n, tiers, target } of waves) {
  const [tier, k] = tiers
    .flatMap(t => fresh[`${n}/${t}`].map((p, i) => [t, i, Math.abs(p.d - target)]))
    .reduce((a, b) => (b[2] < a[2] ? b : a));
  const [{ r, s, t, d }] = fresh[`${n}/${tier}`].splice(k, 1);
  levels[L - 1] = { n, r, s, t, d };
}

const file = new URL('../../game/data/levels.json', import.meta.url);
writeFileSync(file, JSON.stringify({ journey: levels.slice(0, 200), daily: levels.slice(200) }));
console.log(`Wrote ${levels.length} levels in ${(performance.now() / 1000).toFixed(1)} s`);
