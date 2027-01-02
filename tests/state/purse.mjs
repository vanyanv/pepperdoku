// Treats, stars and packs inside the saved game, without a browser: node tests/state/purse.mjs
import { bookOf, earned } from '../../game/rules/old-chests.js';
import { starStep } from '../../game/rules/packs/pack-log.js';
import {
  mergeAccount as absorb,
  takeSeeds as dealt,
  forAccount as packed,
} from '../../game/state/collection/purse-sync.js';
import {
  doStep as act,
  useOwnSeed as alone,
  startJar as begin,
  treatsOfDay as bowl,
  hasNextSeed as filled,
  payBoard as finished,
  emptyPurse as freshPurse,
  openPack as open,
  pickLook as pick,
  purseOf as purse,
} from '../../game/state/collection/saved-purse.js';
import { createCollection } from '../../game/state/collection/create-collection.js';
import { addUnseen, dropUnseen, isUnseen, mergeUnseen } from '../../game/state/collection/unseen.js';
import { freshSave, mergeSave } from '../../game/state/save-format.js';
import { cleanSave } from '../../site/server/account/clean-save.js';
import { madeUp } from '../lib/packs-list.mjs';
let bad = 0;
const ok = (n, c, x = '') => {
    if (!c) bad++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
  },
  J = JSON.stringify,
  copy = x => JSON.parse(J(x));
const list = madeUp(),
  keys = ['1111111111111111', '2222222222222222', '3333333333333333'],
  stars = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 3]));
const save = (more = {}) => ({
  stars: {},
  daily: {},
  late: {},
  endless: { won: 0 },
  rushed: 0,
  cards: { seed: '0123456789abcdef', from: -1, keys: '', log: '' },
  ...freshPurse(),
  ...more,
});
{
  const s = save({ stars: stars(4) }),
    was = J(s);
  ok(
    'nothing happens before the new rules start',
    finished(s, 'level', 9, 3, '2027-02-01') === 0 && J(packed(s)) === '{}' && J(s) === was,
  );
}
{
  const s = save({ stars: stars(50), cards: { seed: '0123456789abcdef', from: -1, keys: '', log: 'xxc' } }),
    old = bookOf(s.cards),
    jar = earned({ stars: s.stars }) + old.back - 45;
  begin(s);
  let p = purse(s, list);
  ok(
    'treats and old cards come along',
    p.treats === jar && [...Object.keys(old.own), ...Object.keys(old.shiny)].every(id => p.own[id]) && jar > 100,
    [p, jar],
  );
  ok('once', begin(s) === false);
  ok('a level pays', finished(s, 'level', 50, 3, '2027-02-01') === 2 && purse(s, list).treats === jar + 2);
  s.stars[50] = 1;
  ok('playing it again does not', finished(s, 'level', 50, 3, '2027-02-01') === 0);
  ok('the daily pays a pack', finished(s, 'daily', '2027-02-01', 3, '2027-02-01') === 15);
  ok(
    'today’s bowl',
    J(bowl(s, '2027-02-01')) === J({ treats: 0, most: 60, boards: 1, daily: true, dailies: 1, toGo: 6 }),
    bowl(s, '2027-02-01'),
  );
  ok('no pack without seeds', !filled(s) && open(s, list, 'snowed') === null && s.packs.log === '');
  ok('the server deals', dealt(s, { keys, free: 10, was: 100 }) && filled(s));
  ok('and knows best what came along', purse(s, list).treats === 100 - 45 + old.back + 17);
  const t0 = purse(s, list).treats,
    r = open(s, list, 'snowed');
  p = purse(s, list);
  ok(
    'a pack: five cards, treats, a star',
    [5, 6].includes(r.got.length) && p.stars === 1 && p.treats === t0 - 15 + r.got.reduce((a, g) => a + g.back, 0),
    p,
  );
  open(s, list, 'snowed', true);
  ok('a free one', purse(s, list).free === 9 && purse(s, list).stars === 2);
  const t = list.find(t => t.kind === 1 && !purse(s, list).own[t.id]);
  ok('a card needs its stars', act(s, list, starStep(list, t)) === null);
  ok(
    'stars that are not there buy nothing',
    act(
      s,
      list,
      starStep(
        list,
        list.find(t => t.kind === 15),
      ),
    ) === null,
  );
  {
    const got = list.find(x => purse(s, list).own[x.id] && x.kind < 10);
    ok('only what is found can be shown off', !pick(s, list, 'card', t.id, 1) && pick(s, list, 'card', got.id, 1));
  }
  ok(
    'only a found outfit can be worn',
    !pick(s, list, 'wear', list.find(t => t.kind === 15).id, 1) &&
      !pick(s, list, 'wear', t.id, 1) &&
      pick(s, list, 'wear', 'laurel', 2, ['laurel']) &&
      s.picks.wear === 'laurel',
  );
  const other = save();
  begin(other);
  absorb(other, copy(packed(s)));
  dealt(other, { keys, free: 10, was: s.jar.was });
  other.cards = copy(s.cards);
  ok('a second phone has the same', J(purse(other, list)) === J(purse(s, list)) && other.picks.wear === 'laurel');
  open(other, list, 'snowed', true);
  ok(
    'it opens one more, and this phone follows',
    absorb(s, copy(packed(other))) === false && J(purse(other, list)) === J(purse(s, list)),
  );
  const a = copy(s),
    b = copy(s);
  open(a, list, 'snowed', true);
  open(b, list, 'nine', true);
  open(b, list, 'nine', true);
  ok(
    'two at once: the longer one stays, and says so',
    absorb(a, copy(packed(b))) === true && a.packs.log === b.packs.log && absorb(b, copy(packed(a))) === false,
  );
}
{
  const guest = save(),
    acct = save();
  begin(guest);
  begin(acct);
  dealt(guest, { keys, free: 0 });
  dealt(acct, { keys: [...keys].reverse(), free: 10, was: 15 });
  for (let i = 0; i < 5; i++) guest.packs.log += 'a';
  open(acct, list, 'snowed', true);
  ok(
    'signing in to an account with packs keeps the account’s',
    absorb(guest, copy(packed(acct))) === true && guest.packs.log === 'J0' && !filled(guest),
  );
}
{
  const s = save();
  alone(s);
  begin(s);
  ok(
    'a game without a server works too',
    filled(s) && open(s, list, 'classic').got.length > 4 && open(s, list, 'classic') === null,
  );
}
{
  const s = save();
  begin(s);
  dealt(s, { keys, free: 0 });
  const was = s.packs.keys;
  ok('seeds that are here never go away', dealt(s, { keys: keys.slice(0, 1), free: 0 }) && s.packs.keys === was);
}
ok(
  'junk from the server or the account changes nothing',
  (() => {
    const s = save();
    begin(s);
    const was = J(s);
    return (
      !dealt(s, null) &&
      !dealt(s, { keys: ['x'] }) &&
      !absorb(s, null) &&
      !absorb(s, { packs: { log: 'aaa' } }) &&
      J(s) === was
    );
  })(),
);
{
  // the best of a few, because other programs only ever make it slower
  let best = Infinity;
  for (let round = 0; round < 8 && best >= 60; round++) {
    const s = save({ stars: stars(300) });
    begin(s);
    dealt(s, {
      keys: Array.from({ length: 100 }, (_, i) => (round * 100 + i + '').padStart(16, '0')),
      free: 0,
      was: 1e6,
    });
    s.packs.log = 'aj0fj1'.repeat(200);
    purse(s, list);
    s.packs.log += 'a';
    const t = performance.now();
    open(s, list, 'snowed');
    purse(s, list);
    best = Math.min(best, performance.now() - t);
  }
  ok(`the 802nd pack opens in ${best.toFixed(1)} ms`, best < 60, best);
}
// the calls the screens use
{
  let s = save({ stars: stars(100) }),
    saves = 0,
    works = true,
    told = 0,
    day = '2027-02-01';
  const c = createCollection({
    list,
    state: () => s,
    today: () => day,
    saveNow: () => {
      if (works) saves++;
      return works;
    },
    changed: () => told++,
    won: () => ['laurel'],
  });
  ok(
    'the screens see the treats',
    c.treats === 315 && c.stars === 0 && c.today === 0 && c.own('p0k0n1') === 0 && s.jar.on,
  );
  ok('no seeds yet: wait', c.can('snowed') === 'wait' && c.open('snowed') === null);
  dealt(s, { keys, free: 2, was: 315 });
  ok(
    'free first',
    c.can('snowed') === 'free' &&
      c.can('nine') === 'free' &&
      ['deluxe', 'christmas', 'tour', 'after', 'family', 'x'].every(p => c.can(p) === 'closed'),
  );
  const n = saves,
    a = c.open('snowed');
  ok(
    'opened, saved and told at once',
    a.got.length > 4 &&
      a.stars === 1 &&
      c.free === 1 &&
      saves === n + 1 &&
      told &&
      a.got.every(g => c.own(g.id) && typeof g.fresh === 'boolean'),
    a,
  );
  const t0 = c.treats,
    b = c.open('snowed', false);
  ok('or with treats', c.free === 1 && c.treats === t0 - 15 + b.back);
  works = false;
  const was = J(s);
  ok('nothing is taken when the phone cannot save', c.open('nine') === null && J(s) === was);
  works = true;
  const miss = list.find(t => t.rung === 0 && !c.own(t.id));
  ok('too few stars', c.wish(miss.id) === 5 && c.wish('x') === 0 && c.buy(miss.id) === null);
  s.jar.was += 9000;
  for (let i = 0; i < 30; i++) c.open('classic', false);
  const m = list.find(t => t.rung === 0 && !c.own(t.id)),
    t1 = c.stars,
    w1 = c.treats;
  ok(
    'a card for stars, and no treats',
    c.buy(m.id).id === m.id && c.stars === t1 - 5 && c.treats === w1 && c.own(m.id) === 1 && c.buy(m.id) === null,
  );
  s.jar.was += 9000;
  dealt(s, { keys: [...keys, ...Array.from({ length: 20 }, (_, i) => (i + '').padStart(16, '7'))], free: 2, was: 1e5 });
  for (let i = 0; i < 90; i++) c.open('classic', false);
  const suit = list.find(t => t.kind === 10 && !c.own(t.id)).id;
  ok(
    'an outfit for 30 stars',
    c.wish(suit) === 30 && c.stars >= 30 && c.buy(suit).outfit === true && c.setWear(suit) && c.wear === suit,
    c.stars,
  );
  ok(
    'and off again',
    c.setWear('') &&
      c.wear === '' &&
      !c.setWear(list.find(t => t.kind > 9 && !c.own(t.id)).id) &&
      c.setWear('laurel') &&
      c.wear === 'laurel',
  );
  ok(
    'favorites',
    c.setFav([m.id, a.got[0].id]) && c.fav().join() === [m.id, a.got[0].id].join() && !c.setFav(['p6k8n0x']),
  );
  ok('odds', c.odds('classic')[0].chance === 1 && c.odds('classic').some(o => o.name === 'Family'), c.odds('classic'));
  ok(
    'a day of play',
    c.pay('level', 3, 100) === 2 &&
      c.pay('daily', 3, day) === 15 &&
      c.pay('rush') === 1 &&
      c.pay('endless') === 2 &&
      c.today === 3 &&
      c.dailies === 1 &&
      c.day.toGo === 6,
  );
}
{
  // what says "New"
  const s = freshSave();
  ok('an old save has nothing new', !isUnseen(mergeSave(freshSave(), { lvl: 9 }), 'snow'));
  addUnseen(s, ['snow', 'queen'], 10);
  addUnseen(s, ['moon'], 20);
  ok('new across packs', ['snow', 'queen', 'moon'].every(id => isUnseen(s, id)) && !isUnseen(s, 'now'));
  ok('until it was looked at', dropUnseen(s, 'queen', 30) && !isUnseen(s, 'queen') && !dropUnseen(s, 'queen', 40));
  ok('and after the game was closed', isUnseen(mergeSave(freshSave(), JSON.parse(J(s))), 'moon'));
  const other = freshSave();
  addUnseen(other, ['snow'], 25);
  mergeUnseen(other, copy(s.unseen));
  mergeUnseen(s, { ids: 'snow queen moon', at: 29 });
  mergeUnseen(s, undefined);
  ok('of two devices the later list counts', other.unseen.ids === 'snow moon' && s.unseen.ids === 'snow moon');
  addUnseen(
    s,
    list.map(t => t.id),
    50,
  );
  ok(
    'the server keeps the longest list',
    J(cleanSave({ unseen: s.unseen }).unseen) === J(s.unseen) && isUnseen(s, list.at(-1).id),
  );
}
console.log(bad ? 'FAILED ' + bad : 'purse: all passed');
process.exit(bad ? 1 : 0);
