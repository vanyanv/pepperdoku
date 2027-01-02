// The reason for a wrong guess (game/rules/wrong-guess-reasons.js), on small boards by hand and on every shipped level: it must be true, use nothing but found Peppers, never the answer or the player's marks, and take under 2 ms.
// node tests/rules/why.mjs   (STEP=20 only every 20th level)
import fs from 'node:fs';
import { clash, why } from '../../game/rules/wrong-guess-reasons.js';
import { afterSlip, RULES, stuckAfter, stuckFor, tagOf } from '../../game/rules/modes.js';
let fails = 0;
const ok = (n, c, more = '') => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : more);
  },
  at = f => new URL('../../game/' + f, import.meta.url),
  read = f => JSON.parse(fs.readFileSync(at(f)));
const board = (rows, found) => {
  const r = rows.replace(/ /g, ''),
    n = Math.sqrt(r.length),
    st = new Uint8Array(n * n);
  found.forEach(i => {
    st[i] = 2;
  });
  return { n, r, st };
};

// The board of the plan: rows 1 and 2 found, and in row 3 only column 7 is free
const plan = board('abbbbbb aabbbbc dddbcbc ddeeccc fdeeggg fddeeeg ddeeegg', [4, 8]),
  w = why(plan, 3 * 7 + 6);
ok(
  'a row without a free square',
  w.text === 'Not here. The framed row would have no free square left.' &&
    w.cells.join() === '14,15,16,17,18,19,20' &&
    w.out.join() === '14,15,16,17,18,19',
  JSON.stringify(w),
);
ok('also two rows further down', why(plan, 5 * 7 + 6).of === 'row');
const none = board('abbbbbb aabbbbc dddbcbc ddeeccc fdeeggg fddeeeg ddeeegg', []);
ok('nothing gives an empty board away', why(none, 48).rule === 'none' && why(none, 48).text === '');
for (const [i, rule, text] of [
  [0, 'row', 'This row already has its Pepper.'],
  [25, 'col', 'This column already has its Pepper.'],
  [19, 'patch', 'This color already has its Pepper.'],
  [16, 'touch', 'Too close.'],
]) {
  const x = why(plan, i);
  ok(
    `a broken rule: ${rule}`,
    x.rule === rule && x.text.startsWith(text) && plan.st[x.at] === 2 && x.cells.includes(x.at) && x.cells.includes(i),
    JSON.stringify(x),
  );
}

// What it costs, in every mode
for (const m in RULES) {
  const l = RULES[m].lives;
  ok(
    `the tag in ${m}: ${tagOf(m, l - 1)}`,
    tagOf(m, l - 1, 10000) ===
      (l === 3 ? 'Mistake. 2 lives left' : l ? 'Mistake. The run is over' : 'Mistake. 10 seconds'),
  );
}
ok(
  '1v1: every wrong guess costs more, and more on a harder board',
  [2, 3, 4].map(t => [1, 2, 3, 40].map(k => stuckFor(k, t) / 1000)).join() === '5,10,15,15,10,20,30,30,20,40,60,60',
);
ok(
  'a found Pepper doesn’t bring it down',
  stuckAfter([false, true, true, false], 3) === 20000 && stuckAfter([false, true], 3) === 0 && stuckAfter([], 3) === 0,
);
ok(
  'and the price is said',
  RULES.v.cost(false, 0) === '10 seconds' &&
    RULES.v.cost(false, 1) === '20 seconds' &&
    RULES.v.cost(false, 9, 4) === '1 minute',
);
ok('one life, and none', tagOf('j', 1) === 'Mistake. 1 life left' && tagOf('d', 0) === 'Mistake. No lives left');
const said = (m, o) => afterSlip(m, { why: '', lost: false, hints: 3, added: 0, ...o });
ok(
  'a hint is only named where there is one',
  /A hint shows/.test(said('j')) &&
    !/hint/i.test(said('j', { hints: 0 })) &&
    !/hint/i.test(said('v')) &&
    !/hint/i.test(said('h', { lost: true })),
);
ok('a reason comes first', said('d', { why: w.text, added: 120000 }) === `${w.text} 2 minutes added.`);

/* Every level, with none to all but one of its Peppers found, and every wrong square. Checked by other means than why.js uses: */
const J = read('data/levels.json'),
  all = [...J.journey, ...J.daily.map(l => ({ ...l, s: l.s }))].filter(l => l?.r && l.s);
for (const f of fs.readdirSync(at('data/levels')))
  for (const v of read('data/levels/' + f)) {
    const n = Math.floor(Math.sqrt(v.length));
    all.push({ n, r: v.slice(0, n * n), s: v.slice(n * n) });
  }
let seed = 7;
const rnd = k => (seed = (seed * 48271) % 2147483647) % k,
  STEP = +process.env.STEP || 1;
let n = 0,
  told = { row: 0, col: 0, patch: 0, touch: 0, full: 0, none: 0 },
  bad = '',
  slow = 0,
  total = 0,
  levels = 0;
const blocks = (L, p, i) => {
  const [y, x, Y, X] = [Math.floor(p / L.n), p % L.n, Math.floor(i / L.n), i % L.n];
  return y === Y || x === X || L.r[p] === L.r[i] || Math.max(Math.abs(y - Y), Math.abs(x - X)) === 1;
};
for (let k = 0; k < all.length; k += STEP) {
  const L = all[k],
    N = L.n,
    homes = [...L.s].map((c, y) => y * N + parseInt(c, 36)),
    order = homes
      .map(h => [rnd(1e6), h])
      .sort((a, b) => a[0] - b[0])
      .map(e => e[1]),
    many = [rnd(N), rnd(N)];
  levels++;
  for (const c of new Set(many)) {
    const found = order.slice(0, c),
      st = new Uint8Array(N * N);
    found.forEach(h => {
      st[h] = 2;
    });
    const G = {
        n: N,
        r: L.r,
        st,
        get s() {
          throw new Error('it looked at the answer');
        },
      },
      noisy = { n: N, r: L.r, st: st.map(v => v || [0, 1, 4][rnd(3)]) };
    for (let i = 0; i < N * N; i++) {
      if (homes.includes(i)) continue;
      const t0 = performance.now(),
        x = why(G, i),
        ms = performance.now() - t0;
      total += ms;
      n++;
      if (ms > slow) slow = ms;
      told[x.rule]++;
      const wrong = t => {
          bad ||= `level ${k}, found ${found}, square ${i}: ${t} ${JSON.stringify(x)}`;
        },
        hit = found.filter(p => blocks(L, p, i));
      if (x.rule === 'none') {
        if (x.text || hit.length) wrong('a broken rule was missed');
        continue;
      }
      if (x.rule !== 'full') {
        const p = x.at,
          y = f => Math.floor(f / N),
          right = {
            row: y(p) === y(i),
            col: p % N === i % N,
            patch: L.r[p] === L.r[i],
            touch: Math.abs(y(p) - y(i)) === 1 && Math.abs((p % N) - (i % N)) === 1,
          }[x.rule];
        if (!found.includes(p) || !right) wrong('not true');
        continue;
      }
      if (hit.length) wrong('a broken rule comes first');
      if (x.cells.includes(i)) wrong('it frames the guess');
      if (x.cells.some(c => st[c])) wrong('it frames a group that has its Pepper');
      const group = { row: c => Math.floor(c / N), col: c => c % N, patch: c => L.r[c] }[x.of],
        one = group(x.cells[0]),
        whole = [...L.r].filter((_, c) => group(c) === one).length;
      if (x.cells.some(c => group(c) !== one) || x.cells.length !== whole) wrong('not a whole row, column or color');
      if (!x.cells.every(c => found.some(p => blocks(L, p, c)) || blocks(L, i, c))) wrong('a square is still free');
      if (!x.out.every(c => found.some(p => blocks(L, p, c)))) wrong('it crosses off more than the found Peppers do');
      if (i % 7 === k % 7 && JSON.stringify(why(noisy, i)) !== JSON.stringify(x))
        wrong('the player’s own marks change it');
    }
  }
}
ok(`${levels} levels, ${n} wrong guesses, every reason is true`, !bad, bad);
console.log('     ', JSON.stringify(told));
ok(`fast: ${(total / n).toFixed(3)} ms on average`, total / n < 0.3, slow);
console.log('      slowest', slow.toFixed(2), 'ms');
process.exit(fails ? 1 : 0);
