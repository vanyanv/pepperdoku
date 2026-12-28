// Which boards are easier or harder than they should be, from what the server knows about players with an account.
// Run tools/measured.sql on the database, save what it gives as a file, then: node tools/measured.mjs rows.json     (FEW=12: players it takes before a single level is named)
// A level is compared with what its board should take (effort.mjs), next to the twenty before it.
import { readFileSync } from 'node:fs';
import { isBig, isHard } from '../game/hard.js';
import { effort, work } from './effort.mjs';
const FEW = +process.env.FEW || 12, KEYS = ['lvl', 'solved', 'left', 'slipped', 'helped', 'lost', 'paced', 'pace', 'pace2'];
const read = f => JSON.parse(readFileSync(new URL('../game/' + f, import.meta.url))), J = read('levels.json').journey, packs = {};
const board = i => { if (i < J.length) return J[i]; const k = (i - J.length) / 500 | 0, v = (packs[k] ??= read(`levels/${k}.json`))[(i - J.length) % 500], n = Math.floor(Math.sqrt(v.length)); return { n, r: v.slice(0, n * n), s: v.slice(n * n) }; };
const known = {}, log = i => known[i] ??= Math.log(effort(work(board(i)))), mid = l => { l.sort((a, b) => a - b); return (l[(l.length - 1) >> 1] + l[l.length >> 1]) / 2; };
const rows = JSON.parse(readFileSync(process.argv[2])).map(v => { const r = Object.fromEntries(KEYS.map((k, i) => [k, +v[i]])), i = r.lvl, near = Array.from({ length: Math.min(20, i) }, (_, k) => log(i - 1 - k)), due = near.length ? log(i) - mid(near) : 0; return { ...r, due, kind: isBig(i) ? 'Big quilt' : isHard(i) ? 'Hard' : 'other' }; });
const times = v => Math.exp(v).toFixed(2) + 'x', pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-', sum = (l, k) => l.reduce((a, r) => a + r[k], 0);
const show = (name, l) => { const n = sum(l, 'paced'), m = n ? sum(l, 'pace') / n : 0, due = n ? l.reduce((a, r) => a + r.due * r.paced, 0) / n : 0, sd = n > 1 ? Math.sqrt(Math.max(0, sum(l, 'pace2') / n - m * m)) : 0;
  console.log(`${name.padEnd(12)} ${String(sum(l, 'solved')).padStart(5)} solved, ${pct(sum(l, 'left'), sum(l, 'left') + sum(l, 'solved'))} left, ${pct(sum(l, 'lost'), sum(l, 'solved'))} lost tries, ${pct(sum(l, 'helped'), sum(l, 'solved'))} with help. Took ${n ? `${times(m)} the usual, give or take ${Math.round(100 * (Math.exp(1.96 * sd / Math.sqrt(n)) - 1))}%, should be ${times(due)}` : 'no times yet'}`); };
for (const [a, b] of [[0, 50], [50, 200], [200, 500], [500, 2000], [2000, 15200]]) { const l = rows.filter(r => r.lvl >= a && r.lvl < b); if (!l.length) continue; console.log(`\nLevels ${a + 1} to ${b}`); for (const k of ['other', 'Hard', 'Big quilt']) { const m = l.filter(r => r.kind === k); if (m.length) show(k, m); } }
const off = rows.filter(r => r.paced >= FEW).map(r => { const m = r.pace / r.paced, sd = Math.sqrt(Math.max(.05, r.pace2 / r.paced - m * m)); return { ...r, gap: m - r.due, sure: Math.abs(m - r.due) > 1.96 * sd / Math.sqrt(r.paced) }; }).filter(r => r.sure && Math.abs(r.gap) > Math.log(1.3)).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
console.log(`\nBoards to swap, with at least ${FEW} players: ${off.length ? '' : 'none yet'}`); for (const r of off.slice(0, 10)) console.log(`  level ${r.lvl + 1}: ${times(r.gap)} what it should take (${r.paced} players)`);
