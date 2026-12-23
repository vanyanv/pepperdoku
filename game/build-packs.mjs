// Writes levels/0.json … levels/29.json: levels 201 onwards, 500 to a file, each a string of patches + answers.
// Usage: node build-packs.mjs pool.jsonl [more.jsonl]   (one generated puzzle per line: {n,r,s,d,t})
// Every puzzle is solved again from scratch: one answer, reachable by reasoning alone. They are then put in
// order of measured difficulty (d, the weight of every deduction needed), with a gentler one every sixth level.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { countSolutions, grade } from './logic.js';
const PACKS = +process.env.PACKS || 30, PACK = 500, WANT = PACKS * PACK, BREAK = 6;
const shape = ({ n, r }) => [(x, y) => [x, y], (x, y) => [n - 1 - x, y], (x, y) => [x, n - 1 - y], (x, y) => [n - 1 - x, n - 1 - y], (x, y) => [y, x], (x, y) => [n - 1 - y, x], (x, y) => [y, n - 1 - x], (x, y) => [n - 1 - y, n - 1 - x]].map(f => {
  const names = {}; let out = '', k = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [a, b] = f(x, y); out += names[r[b * n + a]] ??= String.fromCharCode(97 + k++); } return out; }).sort()[0];
const fits = ({ n, r, s }) => { const c = [...String(s)].map(Number); return c.length === n && new Set(c).size === n && new Set(c.map((x, y) => r[y * n + x])).size === n && c.every((x, y) => x < n && (!y || Math.abs(x - c[y - 1]) > 1)); }; // the stored answer is that one answer
const old = JSON.parse(readFileSync(new URL('./levels.json', import.meta.url))), seen = new Set([...old.journey, ...old.daily].map(shape)), all = []; let twins = 0, bad = 0;
for (const f of process.argv.slice(2)) for (const line of readFileSync(f, 'utf8').split('\n')) {
  let p; try { p = JSON.parse(line); } catch { continue; } if (p.d < 45) continue;
  const k = shape(p); if (seen.has(k)) { twins++; continue; } seen.add(k);
  const g = grade(p.n, p.r); if (countSolutions(p.n, p.r) !== 1 || !g || !fits(p)) { bad++; continue; } all.push({ ...p, d: g.d });
}
all.sort((a, b) => a.d - b.d || (a.r < b.r ? -1 : 1));
if (all.length < WANT) throw new Error(`only ${all.length} usable of ${WANT}`);
const pick = (list, k) => Array.from({ length: k }, (_, i) => Math.floor(i * list.length / k)); // evenly spread
const main = all.filter(p => p.d >= 85), easy = Math.floor(WANT / BREAK), low = all.filter(p => p.d < main[Math.floor(main.length * .6)].d);
const rest = pick(low, easy).map(i => low[i]), taken = new Set(rest), left = main.filter(p => !taken.has(p)), climb = pick(left, WANT - easy).map(i => left[i]);
const out = []; for (let i = 0; i < WANT; i++) out.push(i % BREAK === 0 && rest.length ? rest.shift() : climb.shift() ?? rest.shift());
if (new Set(out).size !== WANT || out.some(p => !p)) throw new Error('not enough different levels');
const dir = new URL('./levels/', import.meta.url); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
for (let k = 0; k < PACKS; k++) writeFileSync(new URL(k + '.json', dir), JSON.stringify(out.slice(k * PACK, k * PACK + PACK).map(p => p.r + p.s)));
const med = l => l.map(p => p.d).sort((a, b) => a - b)[l.length >> 1];
console.log(`${all.length} usable, ${twins} repeats dropped, ${bad} failed the check. Median difficulty by 1,500 levels: ${Array.from({ length: 10 }, (_, i) => med(out.slice(i * 1500, i * 1500 + 1500))).join(', ')}`);
