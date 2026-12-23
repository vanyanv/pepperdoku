// Writes levels.json: { journey: [200 levels], daily: [420 levels] }. Usage: node build-levels.mjs
// Deterministic: the same code always writes the same file.
import { writeFileSync } from 'node:fs';
import { generate } from './logic.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const lerp = (points, x) => {
  const i = clamp(points.findIndex(([px]) => px >= x), 1, points.length - 1);
  const [x0, y0] = points[i - 1], [x1, y1] = points[i];
  return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1);
};

/** What journey level L (1-based) should be: size, tier, target difficulty score. */
function journeyPlan(L) {
  const early = [
    [5, 1, 5], [5, 1, 6], [5, 2, 9],
    [6, 1, 6], [6, 2, 20], [6, 1, 7], [6, 2, 12], [6, 2, 16], [6, 2, 22], [6, 3, 34],
  ];
  if (L <= early.length) return early[L - 1];
  // Position in the five-level wave: 0 = breather, 4 = spike.
  const wave = (L - 1) % 5;
  const size = lerp([[31, 7.6], [75, 8.4], [130, 9.3], [200, 10]], L) + [-0.5, -0.2, 0, 0.1, 0.3][wave];
  const n = L <= 30 ? 7 : clamp(Math.round(size), 7, 10);
  const tier = clamp(Math.round(lerp([[11, 2], [100, 2.6], [200, 3]], L) + [-0.6, -0.2, 0, 0.1, 0.9][wave]), 2, 4);
  const d = lerp([[11, 20], [30, 30], [100, 55], [200, 85]], L) * [0.55, 0.8, 0.95, 1.1, 1.7][wave];
  return [n, tier, d];
}

/** Daily puzzles roll through a seven-day wave, with a tiny or a jumbo quilt now and then. */
function dailyPlan(i) {
  if (i % 28 === 13) return [10, 2, 45];
  if (i % 28 === 0) return [6, 1, 6];
  return [[7, 2, 22], [7, 2, 30], [8, 2, 32], [7, 3, 45], [8, 3, 55], [9, 2, 42], [9, 3, 70]][i % 7];
}

/** Same key for boards that are rotations or reflections of each other. */
function shapeKey({ n, r }) {
  const at = [
    (x, y) => [x, y], (x, y) => [n - 1 - x, y], (x, y) => [x, n - 1 - y], (x, y) => [n - 1 - x, n - 1 - y],
    (x, y) => [y, x], (x, y) => [n - 1 - y, x], (x, y) => [y, n - 1 - x], (x, y) => [n - 1 - y, n - 1 - x],
  ];
  return at.map((f) => {
    const names = {};
    let out = '', used = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const [fx, fy] = f(x, y);
      out += names[r[fy * n + fx]] ??= String.fromCharCode(97 + used++);
    }
    return out;
  }).sort()[0];
}

const plans = [
  ...Array.from({ length: 200 }, (_, i) => journeyPlan(i + 1)),
  ...Array.from({ length: 420 }, (_, i) => dailyPlan(i)),
];

// Make a pool per (size, tier), then let each level take the unused puzzle nearest its target d.
const need = {};
for (const [n, tier] of plans) need[`${n}/${tier}`] = (need[`${n}/${tier}`] || 0) + 1;
const seen = new Set(), pools = {};
for (const [key, count] of Object.entries(need)) {
  const [n, tier] = key.split('/').map(Number);
  const pool = pools[key] = [];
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
  pool.forEach((p, i) => { if (Math.abs(p.d - target) < Math.abs(pool[k].d - target)) k = i; });
  const [{ r, s, t, d }] = pool.splice(k, 1);
  return { n, r, s, t, d };
});

const file = new URL('./levels.json', import.meta.url);
writeFileSync(file, JSON.stringify({ journey: levels.slice(0, 200), daily: levels.slice(200) }));
console.log(`Wrote ${levels.length} levels in ${(performance.now() / 1000).toFixed(1)} s`);
