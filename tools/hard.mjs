// Works out which levels are hard, and writes game/hard.js. Run it again whenever a level changes: node tools/hard.mjs (about half a minute)
// Up to level 200 a level is hard when solving it takes at least 1.15 times the reasoning of the five levels before and after it.
// Players took about half as long again on those, and slipped more often. From 201 on the levels get harder evenly and nothing
// stands out like that, so there it is the two of every ten that need the most "what if" steps, then the bigger, then the longer.
import { readFileSync, writeFileSync } from 'node:fs';
import { TECHNIQUES, applyStep, nextStep } from '../game/logic.js';

const FROM = 19, EVEN = 200, OVER = 1.15, AROUND = 5; // the first levels are for learning: nothing is called hard before level 20
const read = f => JSON.parse(readFileSync(new URL('../game/' + f, import.meta.url)));
const all = [...read('levels.json').journey, ...Array.from({ length: 30 }, (_, k) => read(`levels/${k}.json`)).flat().map(v => { const n = Math.floor(Math.sqrt(v.length)); return { n, r: v.slice(0, n * n), s: v.slice(n * n) }; })];
const work = all.map(({ n, r, s }) => {
  const state = new Uint8Array(n * n); let d = 0, deep = 0, m;
  while ((m = nextStep({ n, r, s, state }))) { applyStep(state, m); const t = TECHNIQUES[m.tech]; d += t.weight; if (t.tier === 4) deep++; }
  return { n, d, deep };
});
const hard = new Set();
for (let i = FROM; i < EVEN; i++) { const near = work.slice(Math.max(0, i - AROUND), i + AROUND + 1); if (work[i].d >= OVER * near.reduce((a, w) => a + w.d, 0) / near.length) hard.add(i); }
for (let a = EVEN; a < all.length; a += 10) [...work.slice(a, a + 10).keys()].map(k => a + k).sort((x, y) => work[y].deep - work[x].deep || work[y].n - work[x].n || work[y].d - work[x].d || x - y).slice(0, 2).forEach(i => hard.add(i));

const bits = new Uint8Array(Math.ceil(all.length / 6)); for (const i of hard) bits[i / 6 | 0] |= 1 << i % 6;
const text = [...bits].map(b => String.fromCharCode(48 + b)).join('').replaceAll('\\', '~');
writeFileSync(new URL('../game/hard.js', import.meta.url), `// Which levels are hard. Made by tools/hard.mjs, which says how that is decided. Six levels to a character.
const HARD = '${text}';
/** Is level i hard? Counted from 0, like everywhere in the code. */
export const isHard = i => { const c = HARD[i / 6 | 0]; return !!c && ((c === '~' ? 44 : c.charCodeAt(0) - 48) >> i % 6 & 1) === 1; };
`);
console.log(`${hard.size} of ${all.length} levels are hard. Up to 260: ${[...hard].filter(i => i < 260).map(i => i + 1).join(' ')}`);
