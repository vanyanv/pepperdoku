// Works out which levels are hard, and writes game/data/hard-levels.js. Run it again whenever a level changes: node tools/hard.mjs (about half a minute)
// Up to level 200 a level is hard when solving it takes at least 1.15 times the reasoning of the five levels before and after it.
// Players took about half as long again on those, and slipped more often. From 201 on the levels come in waves of ten, made by
// tools/levels/build-packs.mjs, and it is the two of every ten that are the most work. A Big quilt has a name of its own, so it is never one of them.
import { readFileSync, writeFileSync } from 'node:fs';
import { effort, work as solve } from './effort.mjs';

const FROM = 19,
  EVEN = 200,
  OVER = 1.15,
  AROUND = 5; // the first levels are for learning: nothing is called hard before level 20
const read = f => JSON.parse(readFileSync(new URL('../game/' + f, import.meta.url)));
const all = [
  ...read('data/levels.json').journey,
  ...Array.from({ length: 30 }, (_, k) => read(`data/levels/${k}.json`))
    .flat()
    .map(v => {
      const n = Math.floor(Math.sqrt(v.length));
      return { n, r: v.slice(0, n * n), s: v.slice(n * n) };
    }),
];
const work = all.map(solve),
  isBig = i => work[i].n > 11;
for (let i = 0; i < all.length; i++)
  if (isBig(i) !== (i >= 499 && i % 50 === 49))
    throw new Error(`level ${i + 1}: every fiftieth level from 500 on is a Big quilt, and no other`);
const hard = new Set();
for (let i = FROM; i < EVEN; i++) {
  const near = work.slice(Math.max(0, i - AROUND), i + AROUND + 1);
  if (work[i].d >= (OVER * near.reduce((a, w) => a + w.d, 0)) / near.length) hard.add(i);
}
for (let a = EVEN; a < all.length; a += 10)
  [...work.slice(a, a + 10).keys()]
    .map(k => a + k)
    .filter(i => !isBig(i))
    .sort((x, y) => effort(work[y]) - effort(work[x]))
    .slice(0, 2)
    .forEach(i => hard.add(i));

const bits = new Uint8Array(Math.ceil(all.length / 6));
for (const i of hard) bits[(i / 6) | 0] |= 1 << (i % 6);
const text = [...bits]
  .map(b => String.fromCharCode(48 + b))
  .join('')
  .replaceAll('\\', '~');
writeFileSync(
  new URL('../game/data/hard-levels.js', import.meta.url),
  `// Which levels are hard. Made by tools/hard.mjs, which says how that is decided. Six levels to a character.
const HARD = '${text}';
/** Is level i hard? Counted from 0, like everywhere in the code. */
export const isHard = i => { const c = HARD[i / 6 | 0]; return !!c && ((c === '~' ? 44 : c.charCodeAt(0) - 48) >> i % 6 & 1) === 1; };
/** Is it a Big quilt, 12 by 12? tools/hard.mjs checks that the boards are where this says. */
export const isBig = i => i >= 499 && i < ${all.length} && i % 50 === 49;
`,
);
console.log(
  `${hard.size} of ${all.length} levels are hard. Up to 260: ${[...hard]
    .filter(i => i < 260)
    .map(i => i + 1)
    .join(' ')}`,
);
