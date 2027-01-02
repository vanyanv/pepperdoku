// The rules for five-card packs, without a browser: node tests/rules/packs.mjs
import { newSeed } from '../../game/rules/dice.js';
import {
  REPEAT_TREATS as AGAIN,
  CARD_STARS as CHOOSE,
  PACKS,
  starsFor,
  freePacks,
  presentForJoining,
} from '../../game/rules/packs/prices.js';
import {
  LEGENDARY_WITHIN as BY,
  FIFTH_CARD_ODDS as FIFTH,
  FOURTH_CARD_ODDS as FOURTH,
  GOLDEN_ODDS as GOLD,
  GOLDEN_ONE_IN as GOLDEN,
  openStep,
  canStillBeDone as stillDone,
} from '../../game/rules/packs/todays-packs.js';
import { RUNGS, KIND_NAMES as KIND, OUTFIT_WITHIN as SURE } from '../../game/rules/packs/rarity.js';
import { emptyBook as empty } from '../../game/rules/packs/book.js';
import { packOfStep as packAt, replayLog as collection, takeStep as step } from '../../game/rules/packs/replay.js';
import { starStep, packSteps, packsInLog as packsIn } from '../../game/rules/packs/pack-log.js';
import {
  TREATS_ON_THE_WAY as LATE,
  UNCHECKED_TREATS_A_DAY as TRUST,
  believedTreats as believed,
  treatsIn as earnedIn,
  joinJars,
  newJar,
  mostPaidByLevels as paidBy,
  payTreats as pay,
  tidyJar,
} from '../../game/rules/packs/treats.js';
import {
  TREATS_TO_MAKE as MAKING,
  OLD_PACKS as OLD,
  OLD_REPEAT_TREATS as REPEAT,
  OLD_STARS as STARS,
  inSeason,
  oldPackOf as packOf,
} from '../../game/rules/packs/old-pack-list.js';
import {
  makingStep,
  oldOdds as odds,
  oldPackStep as oldStep,
  oldStarStep as oldStar,
} from '../../game/rules/packs/old-dealing.js';
import { madeUp } from '../lib/packs-list.mjs';
import { LIST } from '../../game/rules/piece-catalog.js';
import { isBig, isHard } from '../../game/data/hard-levels.js';
import { createHash } from 'node:crypto';
let bad = 0;
const ok = (n, c, x = '') => {
    if (!c) bad++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
  },
  J = JSON.stringify,
  near = (a, b, by) => Math.abs(a - b) <= b * by;
const list = madeUp(),
  oldThings = list.filter(t => !t.id.startsWith('later')), // what old packs know
  S = '0123456789abcdef',
  day = n => new Date(Date.UTC(2027, 1, n)).toISOString().slice(0, 10),
  of = (k, p) => list.find(t => t.kind === k && (p === undefined || t.first === p));
ok(
  'the made-up list has as many of everything as the real one',
  OLD.every((_, p) =>
    Array.from({ length: 16 }, (_, k) => k).every(
      k =>
        list.filter(t => t.first === p && t.kind === k).length ===
        LIST.filter(t => t.first === p && t.kind === k).length,
    ),
  ),
);

// What players own is worked out from places in this list, so nothing that is out may ever move, change its kind or go. New things only go at the end:
// then add a line here with the new length. If the check fails, put the list back. Don't change the number.
for (const [n, is] of [[200, '0fe7f8c53cf890c5']])
  ok(
    `the first ${n} things in the real list are where they were`,
    createHash('sha256')
      .update(
        LIST.slice(0, n)
          .map(t => [t.id, t.first, t.kind].join())
          .join(';'),
      )
      .digest('hex')
      .slice(0, 16) === is,
  );
ok(
  'a log has room for 1,296 places, two characters each: before the list gets longer, the steps need a third',
  LIST.length <= 1296 && new Set(LIST.map(t => t.id)).size === LIST.length,
);

// treats
{
  const j = newJar();
  ok('the daily pays one pack', pay(j, day(1), 'daily') === 15);
  ok('and only once a day', pay(j, day(1), 'daily') === 0);
  const more = [3, 5, 6, 9, 12].map(d => pay(j, day(d), 'daily'));
  ok(
    'missed days do not matter',
    more.every(n => n === 15),
    more,
  );
  ok('the seventh pays a Deluxe pack on top', pay(j, day(20), 'daily') === 75);
  ok('it adds up', earnedIn(j) === 15 + 7 * 15 + 60);
}
{
  const j = newJar(0),
    got = Array.from({ length: 60 }, () => pay(j, day(1), 'level', 3));
  ok(
    'ten levels without a slip pay two, later ones one, all day long',
    got.slice(0, 10).every(n => n === 2) && got.slice(10).every(n => n === 1) && earnedIn(j) === 70,
    got,
  );
  ok('the daily still pays then', pay(j, day(1), 'daily') === 15);
  ok('a new day starts over', pay(j, day(2), 'level', 3) === 2);
}
{
  const j = newJar(0);
  ok('a hard level pays five, however it went', pay(j, day(1), 'hard', 3) === 5 && pay(j, day(1), 'hard', 1) === 5);
  const l = Array.from({ length: 10 }, () => pay(j, day(1), 'level', 1));
  ok('with a slip a level pays one, after the tenth as well', l.join('') === '1111111111', l);
  ok('one without still does', pay(j, day(1), 'level', 3) === 1);
  ok('hard ones and a Big quilt pay all day', pay(j, day(1), 'hard', 1) === 5 && pay(j, day(1), 'big', 1) === 12);
  for (let i = 0; i < 60; i++) pay(j, day(1), 'hard', 3);
  ok('however many there are', j.days[day(1)][1] === 10 + 1 + 5 + 12 + 5 + 5 + 300, j);
}
{
  const j = newJar(0);
  ok('endless pays two, Rush one', pay(j, day(1), 'endless') === 2 && pay(j, day(1), 'rush') === 1);
  for (let i = 0; i < 40; i++) pay(j, day(1), 'endless');
  ok('they share sixty a day', earnedIn(j) === 60 && pay(j, day(1), 'race') === 0);
  ok(
    'and levels still pay',
    pay(j, day(1), 'level', 3) === 2 &&
      pay(j, day(1), 'big') === 12 &&
      earnedIn(j) === 74 &&
      J(j.days[day(1)]) === '[2,74,0,60]',
    j,
  );
  ok('a level never pays nothing for being hard', pay(j, day(2), 'level', 0) === 1);
}
{
  const t = tidyJar(
    {
      was: 900,
      days: {
        [day(1)]: [5, 999, 7],
        [day(2)]: [2, 4, 1],
        '2027-02-31': [1, 1, 1],
        '2026-01-01': [1, 9, 1],
        [day(9)]: [1, 1, 1],
        x: 5,
      },
    },
    { was: 300, from: day(1), to: day(5) },
  );
  ok(
    'a changed jar is cut to what can be',
    J(t) === J({ was: 300, days: { [day(1)]: [5, 120, 0], [day(2)]: [2, 4, 1] } }),
    t,
  );
  ok(
    'junk is an empty jar',
    [null, 7, [], { days: [] }, { was: 'x', days: { a: 1 } }].every(x => earnedIn(tidyJar(x)) === 0),
  );
}
{
  const a = { was: 15, days: { [day(1)]: [4, 9, 0], [day(2)]: [1, 3, 1] } },
    b = { was: 15, days: { [day(1)]: [2, 5, 1], [day(3)]: [1, 1, 0] } };
  ok(
    'two phones: the better of each day',
    J(joinJars(a, b)) === J({ was: 15, days: { [day(1)]: [4, 9, 1], [day(2)]: [1, 3, 1], [day(3)]: [1, 1, 0] } }),
  );
}

{
  const many = newJar(0);
  for (let i = 0; i < 1000; i++) pay(many, day(1), 'level', 3);
  ok(
    'what a phone says of its levels counts as far as they were checked',
    earnedIn(many) === 1010 &&
      believed(many, 1000) === 1010 &&
      believed(many, 0) === TRUST + LATE &&
      believed(many, 100) === TRUST + LATE + paidBy(100),
    [believed(many, 0), paidBy(100)],
  );
  {
    const guest = newJar(0);
    let i = 0;
    for (let d = 1; d < 6; d++)
      for (let n = 0; n < 100; n++, i++) pay(guest, day(d), isBig(i) ? 'big' : isHard(i) ? 'hard' : 'level', 3);
    ok(
      'a guest with a hundred levels a day keeps every treat',
      believed(guest, 0) === earnedIn(guest) && earnedIn(guest) > 800,
      earnedIn(guest),
    );
  }
  ok('sixty a day need no check', believed({ was: 5, days: { [day(1)]: [0, 60, 1] } }, 0) === 80);
  const a = { was: 0, days: { [day(1)]: [9, 80, 0, 40] } },
    b = { was: 0, days: { [day(1)]: [12, 30, 1] } };
  ok(
    'days of two lengths go together',
    J(joinJars(a, b)) === J(joinJars(b, a)) && J(joinJars(a, b).days[day(1)]) === '[12,80,1,40]',
  );
}

// packs
{
  const one = (l, k) => 1 - l.reduce((n, s) => n * (1 - s[k]), 1);
  ok(
    'Nine Lives: twice the legendaries, and the old odds for old packs',
    near(one(odds(list, 7), 4), 1 / 7.3, 0.05) && near(one(odds(list, 7, true), 4), 1 / 14.2, 0.01),
    [one(odds(list, 7), 4)],
  );
  ok(
    'new letters, and none for packs that did not change',
    OLD.map(p => oldStep(p.id)).join('') === 'zbxdvfgsr' &&
      OLD.every((p, k) => packOf(oldStep(p.id)) === k && packOf(String.fromCharCode(97 + k)) === k),
  );
  ok(
    'letters nobody has',
    collection({ list, seed: S, log: 'y' }).packs === 0 && collection({ list, seed: S, log: 'q' }).packs === 0,
  );
  let late = 0,
    dull = 0,
    rows = 0,
    same = 0;
  for (let s = 0; s < 400; s++) {
    const C = { list, seed: newSeed(), most: Infinity, free: 0 },
      b = collection({ list, log: '' });
    let dry = 0,
      had = {};
    for (let i = 0; i < 200; i++) {
      const id = 'zxsrvb'[s % 6 === 5 ? (i % 90 < 85 ? 5 : 0) : s % 5],
        due = dry >= SURE - 1 && id !== 'b';
      had = { ...b.own };
      const { got } = step(b, C, id),
        suits = got.filter(g => g.item.kind > 9),
        left = list.some(t => t.first === packOf(id) && t.kind > 9 && !had[t.id]);
      if (due) {
        rows++;
        if (left && !suits.some(g => g.fresh)) late++;
      }
      if (id !== 'b' && !OLD[packOf(id)].low && got.every(g => !g.item.kind)) dull++;
      dry = suits.length ? 0 : dry + 1;
      if (b.bare !== dry) same++;
    }
  }
  ok('an outfit by the ninetieth pack, and a new one', rows > 50 && !late && !dull && !same, [rows, late, dull, same]);
  const C = { list, seed: S, most: Infinity, free: 0 },
    b = collection({ list, seed: S, log: 'd'.repeat(120) });
  ok('packs from before count', b.bare === 120 && step(b, C, 'z').got.some(g => g.item.kind > 9) && b.bare === 0);
}
{
  const say = (k, r) => 1 / odds(list, k).reduce((s, o) => s + o[r], 0),
    any = k => 1 / odds(list, k).reduce((s, o) => s + o.slice(10).reduce((a, b) => a + b, 0), 0);
  ok(
    'every slot adds up',
    OLD.every((_, k) =>
      odds(list, k).every(
        o =>
          near(
            o.reduce((a, b) => a + b, 0),
            1,
            1e-9,
          ) && o.every(p => p >= 0),
      ),
    ),
  );
  for (const [k, all, want] of [
    [4, 25, [70, 90, 140, 230, 420, 1250]],
    [0, 90, [200, 250, 0, 650, 1200, 0]],
    [2, 90, [135, 0, 260, 0, 0, 0]],
  ])
    ok(
      `outfits in "${OLD[k].id}" are as rare as promised`,
      near(any(k), all, 0.03) &&
        want.every((w, i) => (w ? near(say(k, 10 + i), w, 0.05) : say(k, 10 + i) === Infinity)),
      [any(k), ...want.map((_, i) => say(k, 10 + i))],
    );
}
{
  let short = 0,
    plain = 0,
    again = 0,
    wrong = 0,
    wait = 0,
    n = 0;
  const seen = KIND.map(() => 0);
  for (let s = 0; s < 150; s++)
    for (let k = 0; k < OLD.length; k++) {
      const C = { list, seed: newSeed(), most: Infinity, free: 0 },
        b = collection({ list, log: '' });
      let log = '',
        dry = 0;
      for (let i = 0; i < 40; i++) {
        const r = step(b, C, oldStep(OLD[k].id)).got;
        log += oldStep(OLD[k].id);
        if (r.length !== 5 || r.some(g => g.item.first !== k)) short++;
        if (!OLD[k].low && r.every(g => !g.item.kind)) plain++;
        dry = r.some(g => g.item.kind === 4) ? 0 : dry + 1;
        if (OLD[k].by && dry >= OLD[k].by) wait++;
        if (
          r.reduce((n, g) => n + g.back, 0) !==
          Math.min(
            OLD[k].price,
            r.reduce((n, g) => n + (g.fresh ? 0 : REPEAT[g.item.kind]), 0),
          )
        )
          wrong++; // never more than the pack cost
        for (const g of r) {
          if (k === 4) {
            seen[g.item.kind]++;
          }
          if (g.fresh ? g.back : g.back > REPEAT[g.item.kind]) wrong++;
          if (!g.fresh && g.item.kind && oldThings.some(t => t.first === k && t.kind === g.item.kind && !b.own[t.id]))
            again++;
        }
        if (k === 4) n++;
      }
      if (J(collection({ list, seed: C.seed, log })) !== J(b)) wrong++;
    }
  ok('five from the right pack', !short, short);
  ok('a rare one or better in every normal pack', !plain, plain);
  ok('a legendary in time', !wait, wait);
  ok('no repeats of anything but regulars while some are missing', !again, again);
  ok('the log gives the same collection again', !wrong, wrong);
  ok(
    'Deluxe packs really hold that many',
    near(n / seen.slice(10).reduce((a, b) => a + b), 25, 0.25) && near(seen[8] / n, 0.07, 0.2),
    seen,
  );
}
{
  const b = collection({ list, seed: S, log: 'aaa', most: 45 });
  ok('three packs for 45 treats, three stars', b.packs === 3 && b.stars === 3 && b.spent === 45);
  ok('no fourth without the treats', collection({ list, seed: S, log: 'aaaa', most: 59 - b.back }).packs === 3);
  ok('a Deluxe pack gives four stars', collection({ list, seed: S, log: 'e' }).stars === 4);
}
{
  const b = collection({ list, seed: S, log: 'A'.repeat(12), most: 0, free: 10 });
  ok(
    'ten free packs and not one more, with their stars',
    b.packs === 10 && b.free === 10 && b.stars === 10 && b.spent === 0,
    b.packs,
  );
  ok('not for a Deluxe pack', collection({ list, seed: S, log: 'E', most: 999, free: 10 }).packs === 0);
  ok(
    'a free pack holds what a paid one would',
    J(collection({ list, seed: S, log: 'A', free: 1 }).own) === J(collection({ list, seed: S, log: 'a' }).own),
  );
}
{
  for (const [k, n] of Object.entries(STARS)) {
    const t = of(+k),
      log = 'b'.repeat(n - 1);
    ok(
      `${KIND[k]}: ${n} stars`,
      !collection({ list, seed: S, log: log + oldStar(list, t) }).own[t.id] &&
        collection({ list, seed: S, log: log + 'b' + oldStar(list, t) }).own[t.id] === 1,
    );
  }
  ok(
    'stars buy no ordinary cards',
    !collection({ list, seed: S, log: 'b'.repeat(300) + oldStar(list, of(4, 6)) }).own[of(4, 6).id],
  );
  for (const [k, n] of Object.entries(MAKING)) {
    const t = of(+k),
      s = makingStep(list, t);
    ok(
      `${KIND[k]}: made for ${n} treats`,
      collection({ list, seed: S, log: s, most: n }).own[t.id] === 1 &&
        !collection({ list, seed: S, log: s, most: n - 1 }).own[t.id] &&
        collection({ list, seed: S, log: s + s, most: 9999 }).spent === n,
    );
  }
  ok(
    'Babies, megas and outfits cannot be made',
    [6, 9, 10, 15].every(k => !collection({ list, seed: S, log: makingStep(list, of(k)), most: 99999 }).own[of(k).id]),
  );
}
{
  const t = of(0, 3);
  ok(
    'a card from the old chests counts as found',
    collection({ list, seed: S, log: makingStep(list, t), most: 99, had: [t.id] }).spent === 0,
  );
}
// If this fails, packs that are already open would change. Find another way.
ok(
  'the first cards never change',
  Object.keys(collection({ list, seed: S, log: 'ae' }).own).join() ===
    'p0k0n9,p0k0n7,p0k0n5,p0k0n1,p0k1n1,p4k2n3,p4k2n2,p4k2n0,p4k2n1',
  Object.keys(collection({ list, seed: S, log: 'ae' }).own),
);
{
  const keys = ['1111111111111111', '2222222222222222'],
    K = { list, seed: S, from: 0, keys: keys.join(' ') };
  ok('ten packs to a seed, and none without one', collection({ ...K, log: 'a'.repeat(25) }).packs === 20);
  ok(
    'later seeds change nothing before them',
    J(collection({ ...K, log: 'a'.repeat(10) }).own) ===
      J(collection({ ...K, keys: keys[0], log: 'a'.repeat(10) }).own),
  );
}
ok(
  'damaged logs',
  [undefined, 7, '!!', 'q', '+zz', '*', 'a'.repeat(600000)].every(
    log => collection({ list, seed: S, log }).packs === 0,
  ) &&
    packSteps('aE+0a*zz').join() === 'a,E,+0a,*zz' &&
    packsIn('aE+0a*zz') === 2,
);
ok(
  'Christmas only at Christmas',
  inSeason(OLD[1], '2027-12-01') &&
    inSeason(OLD[1], '2028-01-06') &&
    !inSeason(OLD[1], '2027-01-07') &&
    inSeason(OLD[0], '2027-07-01'),
);
ok(
  'twenty free packs for an account from before the end of January 1 in California, ten until the end of January 10, then none',
  freePacks(Date.parse('2027-01-01T23:59:59-08:00')) === 20 &&
    freePacks(Date.parse('2027-01-02T00:00:00-08:00')) === 10 &&
    freePacks(Date.parse('2027-01-10T23:59:59-08:00')) === 10 &&
    freePacks(Date.parse('2027-01-11T00:00:00-08:00')) === 0 &&
    freePacks(NaN) === 0 &&
    freePacks(null) === 0,
);
{
  const now = presentForJoining(Date.parse('2027-01-10T23:59:59-08:00'));
  ok(
    'who joins hears how many and until when, and nothing once it is over',
    now.packs === 10 &&
      now.lastDay === '2027-01-10' &&
      presentForJoining(Date.parse('2027-01-11T00:00:00-08:00')) === null,
    now,
  );
}
{
  // ten opened by the old rules, then the new present: what they held stays, and exactly ten more open
  const before = collection({ list, seed: S, log: 'A'.repeat(10), most: 0, free: 10 }),
    after = collection({ list, seed: S, log: 'A'.repeat(10) + openStep('gods', true).repeat(12), most: 0, free: 20 });
  ok(
    'a second present comes on top: ten more packs, of the newest one too, and nothing that was found goes away',
    after.packs === 20 && after.free === 20 && Object.entries(before.own).every(([id, n]) => after.own[id] >= n),
    [before.packs, after.packs, after.free],
  );
}
// today: five packs, one ladder, one table of odds
ok(
  'what is in today’s packs never moves either',
  createHash('sha256')
    .update(
      LIST.slice(0, 321)
        .map(t => [t.id, t.pack, t.rung].join())
        .join(';'),
    )
    .digest('hex')
    .slice(0, 16) === '79e73c02a637f95a',
  createHash('sha256')
    .update(
      LIST.slice(0, 321)
        .map(t => [t.id, t.pack, t.rung].join())
        .join(';'),
    )
    .digest('hex')
    .slice(0, 16),
);
{
  const open = PACKS.filter(p => p.open),
    one = (o, r) => 1 - (1 - FOURTH[r]) * (1 - FIFTH[r]);
  ok(
    'seven packs, one price',
    open.map(p => p.id).join() === 'snowed,classic,dream,nine,sin,gods,far' &&
      open.every(p => p.price === 15 && p.stars === 1),
    open,
  );
  ok(
    'steps',
    open.map(p => openStep(p.id)).join() === 'j0,j1,j2,j3,j4,j5,j6' &&
      openStep('nine', true) === 'J3' &&
      openStep('deluxe') === '' &&
      packAt('j1') === 3 &&
      packAt('J3') === 7 &&
      packAt('z') === 0 &&
      packAt('jz') === -1 &&
      packAt('q') === -1,
  );
  ok(
    'they stand in a log like the others',
    packSteps('aj0k0aJ3+0aZ').join() === 'a,j0,k0a,J3,+0a,Z' &&
      packsIn('aj0k0aJ3+0aZ') === 4 &&
      packSteps('j').join() === 'j' &&
      packsIn('k0a') === 0,
  );
  ok(
    'only today’s steps can still be done',
    ['j0', 'J4', 'k0a'].every(stillDone) && ['a', 'z', 'e', '+0a', '*0a', '=0a', 'jz', 'j'].every(s => !stillDone(s)),
  );
  ok(
    'nobody can open what isn’t there',
    ['jz', 'J9', 'j'].every(log => collection({ list, seed: S, log, free: 9 }).packs === 0),
  );
  ok(
    'the odds add up',
    [FOURTH, FIFTH].every(o => o.reduce((a, b) => a + b, 0) < 1) &&
      near(
        GOLD.reduce((a, b) => a + b, 0),
        1,
        1e-9,
      ),
  );
  const seen = RUNGS.map(() => 0);
  let n = 0,
    gold = 0,
    wrong = 0,
    late = 0,
    bare = 0,
    twice = 0,
    own = 0,
    suits = 0;
  for (let s = 0; s < 300; s++)
    for (const k of [0, 3]) {
      const C = { list: LIST, seed: newSeed(), most: Infinity, free: 0 },
        b = empty();
      let log = '',
        dull = 0,
        dry = 0;
      for (let i = 0; i < 100; i++) {
        const before = { ...b.own },
          r = step(b, C, openStep(PACKS[k].id)),
          g = r.got.map(x => x.item),
          c = g.filter(t => t.kind < 10),
          d = g.filter(t => t.kind > 9),
          regular = c.filter(t => !t.rung).length;
        log += openStep(PACKS[k].id);
        n++;
        gold += r.golden;
        suits += d.length;
        if (
          c.length !== 5 ||
          d.length > 1 ||
          g.some(t => t.rung < 7 && t.pack !== k) ||
          (r.golden ? regular || c.some(t => t.rung < 3) : regular !== 3) ||
          J(g.map(t => t.rung)) !== J(g.map(t => t.rung).sort())
        )
          wrong++;
        if (new Set(g.map(t => t.id)).size !== g.length) twice++;
        if (
          r.got.reduce((n, x) => n + x.back, 0) !==
          Math.min(
            15,
            r.got.reduce((n, x) => n + (x.fresh ? 0 : AGAIN[x.item.rung]), 0),
          )
        )
          wrong++;
        for (const t of c)
          if (t.rung && before[t.id] && LIST.some(o => o.rung === t.rung && o.pack === t.pack && !b.own[o.id])) own++;
        if (!r.golden) for (const q of new Set(c.map(t => t.rung))) seen[q]++;
        dull = c.some(t => t.rung === 4) ? 0 : dull + 1;
        dry = d.length ? 0 : dry + 1;
        if (dull >= BY) late++;
        if (dry >= SURE) bare++;
      }
      if (J(collection({ list: LIST, seed: C.seed, log })) !== J(b)) wrong++;
    }
  ok('three regulars and two better ones, in order', !wrong, wrong);
  ok('never the same twice in one pack', !twice, twice);
  ok('a missing one first', !own, own);
  ok('a legendary by the thirtieth', !late, late);
  ok('an outfit by the ninetieth', !bare, bare);
  ok(
    'they come as often as promised',
    near(gold / n, 1 / GOLDEN, 0.35) &&
      [2, 3].every(r => near(seen[r] / n, one(0, r), 0.1)) &&
      near(seen[4] / n, 1 / 13, 0.15) &&
      near(suits / n, 1 / 66, 0.15) /* a hundred packs from nothing: a little under one in 57 */,
    [gold / n, seen.map(x => n / x), n / suits],
  );
}
{
  const C = { list: LIST, seed: S, most: Infinity, free: 0 },
    kin = LIST.filter(t => t.rung === 7),
    b = empty();
  let met = new Set(),
    packs = 0;
  while (met.size < kin.length && packs < 9000) {
    for (const g of step(b, C, 'j' + (packs % 5)).got) if (g.item.rung === 7) met.add(g.item.id);
    packs++;
  }
  ok(
    'Lizzy, Jack and the Babies come from any pack, each once before one comes twice',
    kin.length === 9 && met.size === 9 && kin.every(t => b.own[t.id] === 1),
    [packs, kin.map(t => b.own[t.id])],
  );
  ok(
    'with every outfit there is, it still opens',
    step(Object.assign(empty(), { bare: 200, own: Object.fromEntries(LIST.map(t => [t.id, 1])) }), C, 'j0').got
      .length === 6,
  );
}
{
  const old = 'zbxdvfgsr'.repeat(4),
    b = collection({ list: LIST, seed: S, log: old }),
    at = collection({ list: LIST, seed: S, log: old + 'j0' });
  ok(
    'what was opened before stays, and counts',
    b.packs === 36 &&
      Object.keys(b.own).every(id => at.own[id] >= b.own[id]) &&
      at.packs === 37 &&
      at.stars === b.stars + 1,
  );
  for (const r of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const n = CHOOSE[r],
      log = 'J0'.repeat(n);
    const w = collection({ list: LIST, seed: S, log, free: 999 }),
      t2 = LIST.find(t => t.rung === r && !w.own[t.id]);
    ok(
      `${RUNGS[r]}: ${n} stars`,
      !!t2 && step(w, { list: LIST, seed: S, most: 0, free: 999 }, starStep(LIST, t2)).made === t2 && w.stars === 0,
    );
  }
  ok(
    'each outfit has its price',
    LIST.filter(t => t.outfit).every(t => starsFor(t) >= 30 && starsFor(t) <= 150),
  );
  ok(
    'without the stars, nothing',
    step(empty(), { list: LIST, seed: S, most: 99, free: 0 }, starStep(LIST, LIST[0])) === null,
  );
  ok(
    'a free one of today',
    collection({ list: LIST, seed: S, log: 'J2J2', free: 1 }).packs === 1 &&
      collection({ list: LIST, seed: S, log: 'j0j0', most: 15 }).packs === 1,
  );
}
ok(
  'the first cards of today never change',
  Object.keys(collection({ list: LIST, seed: S, log: 'j0j3J4', free: 1 }).own).join() ===
    'santa,frost,leftovers,tree,globe,l9_glass,l9_vet,l9_butter,n9_graffiti,n9_ink,sin_night,sin_hat,sin_roll,sin_pride,sin_house',
  Object.keys(collection({ list: LIST, seed: S, log: 'j0j3J4', free: 1 }).own).join(),
);
console.log(bad ? 'FAILED ' + bad : 'packs: all passed');
process.exit(bad ? 1 : 0);
