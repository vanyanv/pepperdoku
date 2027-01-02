// The card rules, without a browser: node tests/rules/cards.mjs
import { existsSync } from 'node:fs';
import {
  CARDS,
  EDITIONS,
  LEGEND_BY,
  MAKE,
  PRICE,
  SHINY_BY,
  bookOf,
  earned,
  favourite,
  makeStep,
  onSale,
  setOf,
  take,
} from '../../game/rules/old-chests.js';
import { newSeed } from '../../game/rules/dice.js';
let bad = 0;
const ok = (n, c, x = '') => {
    if (!c) bad++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
  },
  here = p => existsSync(new URL('../../game/' + p, import.meta.url));
ok('32 cards, 24 Classic and 8 Christmas', CARDS.length === 32 && setOf('c').length === 24 && setOf('x').length === 8);
ok('every id once', new Set(CARDS.map(c => c.id)).size === 32);
ok(
  'every scene and every Pepper is there',
  CARDS.every(
    c =>
      ['art/cards/small', 'art/cards/medium'].every(d => here(`${d}/${c.id}.webp`)) &&
      here(`art/cards/large/${c.id}-b.webp`),
  ),
);
ok(
  'the Christmas chest keeps to its dates',
  onSale('2026-11-30') === 'c' &&
    onSale('2026-12-24') === 'x' &&
    onSale('2027-01-06') === 'x' &&
    onSale('2027-01-07') === 'c',
);
const S = '0123456789abcdef';
ok(
  'the same log always gives the same cards',
  JSON.stringify(bookOf({ seed: S, log: 'xxcxm05' })) === JSON.stringify(bookOf({ seed: S, log: 'xxcxm05' })),
);
// Printed cards must never change: a new edition or new odds may not shuffle what players already own. If this fails, find another way.
ok(
  'books from 1.6.0 still open the same',
  Object.keys(bookOf({ seed: S, log: 'xc' }).own)
    .sort()
    .join() === 'bakery,bath,fire,garden,hall,moving',
  Object.keys(bookOf({ seed: S, log: 'xc' }).own)
    .sort()
    .join(),
);
let dry = 0,
  plain = 0,
  first = 0,
  wrong = 0,
  shiny = 0,
  n = 0;
const R = [0, 0, 0];
for (let s = 0; s < 400; s++) {
  const b = bookOf(),
    seed = newSeed();
  let log = '';
  let d = 0,
    p = 0;
  for (let k = 0; k < 40; k++) {
    const { got } = take(b, seed, 'x');
    log += 'x';
    d = got.some(g => g.shiny) ? 0 : d + 1;
    p = got.some(g => g.card.r === 2) ? 0 : p + 1;
    dry = Math.max(dry, d);
    plain = Math.max(plain, p);
    if (!k && !got.some(g => g.card.ed === 'x' && g.card.r)) first++;
    if (got.length !== 3 || got.filter(g => g.card.ed === 'x').length !== 1) wrong++;
    for (const g of got) {
      R[g.card.r]++;
      shiny += g.shiny;
      n++;
    }
  }
  if (JSON.stringify(bookOf({ seed, log })) !== JSON.stringify(b)) wrong++;
}
ok('three cards a chest, one from the edition, and replays agree', !wrong, wrong);
ok('the first chest has something special', !first);
ok(`a shiny one at the latest every ${SHINY_BY}th chest`, dry < SHINY_BY, dry);
ok(`a legendary one at the latest every ${LEGEND_BY}th`, plain < LEGEND_BY, plain);
ok('odds are about right', R[0] / n > 0.6 && R[2] / n < 0.1 && shiny / n > 0.04 && shiny / n < 0.09, [R, shiny / n]);
{
  const b = bookOf({ seed: S, log: 'x' }),
    c = CARDS.find(c => c.r === 1 && !b.own[c.id] && !b.shiny[c.id]),
    had = b.spent;
  ok('making a missing card costs its price', take(b, S, makeStep(c)).made === c && b.spent === had + MAKE[1]);
  ok('and only once', take(b, S, makeStep(c)) === null);
  ok('its favorite is known', favourite(c.id, b) === c.id && favourite(c.id + '*', b) === '');
}
ok(
  'nothing beyond the treats earned',
  bookOf({ seed: S, log: 'x'.repeat(9) }, PRICE).chests >= 1 &&
    bookOf({ seed: S, log: 'x'.repeat(9) }, PRICE).chests <= 2 &&
    bookOf({ seed: S, log: 'x' }, 5).chests === 0,
);
{
  const b = bookOf();
  const c = CARDS.find(c => c.r === 2);
  ok(
    'nor a card made with them',
    !bookOf({ seed: S, log: makeStep(c) }, 20).own[c.id] && bookOf({ seed: S, log: makeStep(c) }, 45).own[c.id] === 1,
  );
}
ok(
  'treats: levels, dailies, a full week, late days, quilts and rushes',
  earned({
    stars: { 0: 3, 1: 2 },
    daily: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => ['2026-12-0' + d, {}])),
    late: { a: { stars: 2 } },
    won: 4,
    rushed: 5,
  }) ===
    15 + 5 + 70 + 15 + 2 + 8 + 5,
  earned({}),
);
ok(
  'damaged saves count as nothing',
  earned({ stars: { a: 'x', b: 99, c: -4 }, daily: 7, late: null, won: NaN, rushed: '5' }) === 15 + 3 &&
    earned({}) === 15,
);
for (const j of [undefined, {}, { seed: S }, { seed: S, log: 7 }, { seed: 'zz', log: 'x' }])
  ok('a damaged book is empty ' + JSON.stringify(j), !Object.keys(bookOf(j).own).length);
{
  const keys = ['1111111111111111', '2222222222222222'],
    K = { seed: S, from: 2, keys: keys.join(' ') },
    J = (b, n) => JSON.stringify([b.own, b.shiny]),
    old = bookOf({ seed: S, log: 'xx' });
  ok('chests from before the server decided stay as they are', J(bookOf({ ...K, log: 'xx' })) === J(old));
  ok(
    'the ones after it do not follow the old seed',
    J(bookOf({ ...K, log: 'xxcccc' })) !== J(bookOf({ seed: S, log: 'xxcccc' })),
  );
  ok('ten to a seed, and none without one', bookOf({ ...K, log: 'x'.repeat(40) }).chests === 22);
  ok(
    'the server reads the same book',
    J(bookOf({ ...K, log: 'xx' + 'c'.repeat(15) })) ===
      J(bookOf({ ...K, keys: k => keys[k], log: 'xx' + 'c'.repeat(15) })),
  );
  ok(
    'later seeds change nothing before them',
    J(bookOf({ ...K, log: 'xxccc' })) === J(bookOf({ ...K, keys: keys[0] + ' 3333333333333333', log: 'xxccc' })),
  );
  const b = bookOf({ ...K, log: 'xxcc' }, Infinity, (s, i) => i > 1);
  ok(
    'a chest that came too late holds nothing, and costs its treats',
    J(b) === J(old) && b.chests === 4 && b.spent === 60,
  );
  ok(
    'damaged seeds',
    bookOf({ seed: S, from: 0, keys: 7, log: 'xx' }).chests === 0 &&
      bookOf({ seed: S, from: -1, log: 'xx' }).chests === 2,
  );
}
ok(
  'no editions overlap',
  EDITIONS.filter(e => e.from).every((e, i, a) => a.every((o, j) => i === j || e.to < o.from || e.from > o.to)),
);
console.log(bad ? 'FAILED ' + bad : 'cards: all passed');
process.exit(bad ? 1 : 0);
