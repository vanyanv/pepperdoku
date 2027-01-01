// Five-card packs: what a day of playing pays, what is in a pack, and what treats, stars and free packs buy.
// Like old-chests.js, there is no page in here, because the server runs the same file. Nothing in the live game uses it yet.
//
// There are two sets of rules in here. The ones packs are opened by today are at the end, under "today": five packs, one ladder,
// one table of odds. Before them is what packs were opened by until 2.32, which stays for good, because it is what players own.
//
// A list holds everything that can be found: [{ id, first, kind, pack, rung }]. first is the pack it came out in, a place in OLD, and
// kind a place in KIND: the old rules only know those two. pack is the pack it is in today, a place in PACKS, and rung a place in
// RUNGS. The list is kept apart from these rules. Once a pack is out, its part of the list never changes, and new things only go at the end of the list:
// what somebody found is worked out again from a seed and a log, so any other change would swap the cards players already own.
//
// The log has one step after another. "a" opens the first pack in PACKS for treats, "A" opens the same one with a free pack,
// "z" and "Z" do that by the newer odds, for packs whose odds have changed since they came out, "y" is the second pack, and so on:
// what was opened with an old letter is worked out by the old odds for good.
// "+" and two characters makes a card from treats, "*" and two characters takes something for stars, "=" and two characters is
// something that was given. Only the server writes that one. "j" and a character opens a pack by today's rules, "J" does it with a
// free one, and "k" and two characters takes anything for stars at today's prices. Those are the only ones that still can be done.
import { FIRST, dice, seedFor } from './old-chests.js';
import { isBig, isHard } from '../data/hard-levels.js';

export const KIND = [
  'Regular',
  'Rare',
  'Super rare',
  'Full art',
  'Legendary',
  'Gold',
  'Baby',
  '',
  'Ultra rare',
  'Mega rare',
  'Regular outfit',
  'Rare outfit',
  'Super rare outfit',
  'Legendary outfit',
  'Ultra rare outfit',
  'Mega rare outfit',
];
/** Treats to make a card, by kind. Babies, megas and outfits can't be made. */
/** Until 2.32. */
export const MAKING = { 0: 15, 1: 60, 2: 100, 3: 120, 4: 225, 5: 400, 8: 500 };
/** Stars to choose one, by kind, until 2.32. For today see starsFor. */
export const STARS = { 6: 100, 9: 300, 10: 30, 11: 50, 12: 75, 13: 100, 14: 150, 15: 250 };
/** Treats a repeat gives back, by kind. All of a pack together never give back more than it cost. */
export const REPEAT = [1, 3, 8, 8, 20, 30, 60, 0, 40, 60, 15, 20, 30, 40, 50, 60];

/* ---------- what a day pays ---------- */
export const DAILY = 15,
  SEVENTH = 60,
  FULL = 10,
  MOST = 60,
  ENDLESS = 2,
  RUSH = 1,
  HARD = 5,
  BIG = 12,
  RACE = 5; // SEVENTH comes on top, for every 7th daily. FULL: levels a day that pay 2 without a slip. MOST: what everything but the daily and levels pays in a day. HARD and BIG: for a hard level and a Big quilt, all day long and however it went
const whole = (v, most) => (Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), most) : 0),
  obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const real = k => {
  const t = /^\d{4}-\d\d-\d\d$/.test(k) ? Date.parse(k) : NaN;
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === k;
};
/** A player's jar. was: the treats earned before these rules, which stay. days: for each day, how many levels, the treats from everything but the daily, 1 if the daily was finished, and if there are any, the treats that count towards MOST. */
export const newJar = (was = FIRST) => ({ was, days: {} });
/** Pays for something finished on a day ("2027-02-01") and tells how many treats that was. what: 'daily', 'level', 'hard' (a hard level), 'big' (a Big quilt), 'endless', 'hardcore' or 'rush'. left: the treats left at the end of a level, 3 only without a slip or a hint. An ordinary level pays 1, or 2 without a slip for the first ten of a day. Levels pay however many there are, the rest up to MOST a day. Only a first finish is worth a call, a level played again pays nothing. */
export function pay(jar, day, what, left = 1) {
  const d = (jar.days[day] ??= [0, 0, 0]);
  if (what === 'daily') {
    if (d[2]) return 0;
    d[2] = 1;
    return DAILY + (dailies(jar) % 7 ? 0 : SEVENTH);
  }
  const other = { endless: ENDLESS, rush: RUSH, race: RACE, hardcore: ENDLESS }[what];
  if (other) {
    const got = Math.min(other, MOST - (d[3] || 0));
    if (got) {
      d[3] = (d[3] || 0) + got;
      d[1] += got;
    }
    return got;
  }
  d[0]++;
  const n = { hard: HARD, big: BIG }[what] ?? (left > 2 && d[0] <= FULL ? 2 : 1);
  d[1] += n;
  return n;
}
export const dailies = jar => Object.values(jar.days).reduce((s, d) => s + d[2], 0);
export const earnedIn = jar =>
  jar.was +
  Object.values(jar.days).reduce((s, d) => s + d[1], 0) +
  dailies(jar) * DAILY +
  Math.floor(dailies(jar) / 7) * SEVENTH;
/** The most that a player's first so many levels can have paid. */
const sums = [0];
export const paidBy = levels => {
  for (let i = sums.length - 1; i < levels; i++) sums.push(sums[i] + (isBig(i) ? BIG : isHard(i) ? HARD : 2));
  return sums[Math.max(0, levels | 0)];
};
/** A phone counts its own levels. What it says is taken up to TRUST a day, which is about 100 levels, because levels solved offline or before signing up are never checked here. Above that it counts as far as the checked ones can have paid. LATE: a little more, for levels that are still on their way. */
export const TRUST = 200,
  LATE = 200,
  believed = (jar, levels) =>
    earnedIn(jar) -
    Math.max(0, Object.values(jar.days).reduce((s, d) => s + Math.max(0, d[1] - TRUST), 0) - paidBy(levels) - LATE);
/** A jar as it may be believed: no day pays more than it can, and none lies before `from` or after `to`. */
export function tidyJar(jar, { was = Infinity, from = '', to = '9999' } = {}) {
  const j = obj(jar),
    days = {};
  for (const [k, d] of Object.entries(obj(j.days)))
    if (real(k) && k >= from && k <= to && Array.isArray(d)) {
      const n = whole(d[0], 5000),
        t = whole(d[1], MOST + BIG * n),
        one = d[2] === 1 ? 1 : 0,
        rest = whole(d[3], MOST);
      if (n || t || one) days[k] = rest ? [n, t, one, rest] : [n, t, one];
    }
  return { was: Math.min(whole(j.was, 1e7), was), days };
}
/** Two jars of one player, from two devices: for each day the better one counts. */
export function joinJars(a, b) {
  const days = { ...a.days };
  for (const [k, d] of Object.entries(b.days))
    days[k] = days[k]
      ? Array.from({ length: Math.max(d.length, days[k].length) }, (_, i) => Math.max(d[i] || 0, days[k][i] || 0))
      : d;
  return { was: Math.max(a.was, b.was), days };
}

/* ---------- packs ---------- */
// One slot is one card: the chance of each kind, and whatever is left over goes to the pack's lowest kind.
// `outfit` is the chance of any outfit. It is shared out over the kinds of outfit the pack has, by SHARE.
const SHARE = [35, 28, 18, 11, 6, 2];
const snowed = [
  { 1: 0.095, 2: 0.012, 3: 0.005, 4: 0.003 },
  { 1: 0.3, 2: 0.1, 3: 0.04, 4: 0.01, 5: 0.005, 6: 1 / 600, outfit: 1.5 / 400 },
  { 1: 0.2, 2: 0.2, 3: 0.12, 4: 0.03, 5: 0.015, 6: 1 / 200, outfit: 1.5 / 200 },
];
const five = ([most, fourth, last]) => [most, most, most, fourth, last],
  old = { 1: 0.25, 4: 0.05 };
const nine = [
    { 1: 0.12, 4: 0.004 },
    { 1: 0.4, 4: 0.02, 8: 0.001, outfit: 1.5 / 400 },
    { 1: 0.5, 4: 0.04, 8: 0.003, outfit: 1.5 / 200 },
  ],
  more4 = nine.map(s => ({ ...s, 4: s[4] * 2 }));
/** After so many packs without an outfit, less one, the next pack that can hold one does, and it is a new one. Packs of every kind count. */
export const SURE = 90;
/** was: true or the old slots, for a pack that had other odds or no SURE when it came out. Never change slots or was of a pack that is out: give it new letters, see openStep. by: at the latest, every so many packs of a kind hold a legendary card. stars: what one gives, also when it was free. season: only sold then. */
export const OLD = [
  { id: 'snowed', price: 15, stars: 1, low: 0, by: 30, was: true, slots: five(snowed) },
  { id: 'christmas', price: 15, stars: 1, low: 0, by: 12, slots: five([old, old, old]), season: ['12-01', '01-06'] },
  { id: 'after', price: 15, stars: 1, low: 0, by: 30, was: true, slots: five(snowed) },
  { id: 'classic', price: 15, stars: 1, low: 0, by: 12, slots: five([old, old, old]) },
  {
    id: 'deluxe',
    price: 60,
    stars: 4,
    low: 2,
    was: true,
    slots: five([
      { 3: 0.2 },
      { 3: 0.35, 5: 0.03, 8: 0.02, outfit: 1.5 / 100 },
      { 3: 0.3, 5: 0.1, 8: 0.05, 9: 1 / 200, outfit: 1.5 / 60 },
    ]),
  },
  {
    id: 'tour',
    price: 15,
    stars: 1,
    low: 0,
    by: 30,
    slots: five([
      { 1: 0.1, 3: 0.01 },
      { 1: 0.3, 3: 0.05, 4: 0.01 },
      { 1: 0.25, 3: 0.18, 4: 0.05 },
    ]),
  },
  {
    id: 'dream',
    price: 60,
    stars: 4,
    low: 3,
    by: 30,
    slots: five([{ 4: 0.03 }, { 4: 0.12, 8: 0.02 }, { 4: 0.3, 8: 0.12 }]),
  },
  { id: 'nine', price: 15, stars: 1, low: 0, by: 30, was: five(nine), slots: five(more4) },
  {
    id: 'sin',
    price: 15,
    stars: 1,
    low: 0,
    by: 30,
    was: true,
    slots: five([
      { 1: 0.1, 2: 0.02, 3: 0.005, 4: 0.003 },
      { 1: 0.3, 2: 0.1, 3: 0.04, 4: 0.012, 5: 0.004, 8: 0.001, outfit: 1.5 / 400 },
      { 1: 0.22, 2: 0.2, 3: 0.12, 4: 0.03, 5: 0.012, 6: 1 / 250, 8: 0.003, outfit: 1.5 / 200 },
    ]),
  },
];
export const inSeason = ({ season }, day) => {
  if (!season) return true;
  const d = day.slice(5),
    [a, b] = season;
  return a <= b ? d >= a && d <= b : d >= a || d <= b;
};
export const FREE = 10;
/** Everyone with an account by the end of January 1, 2027 in California gets ten free packs, each for any pack of 15 treats. */
export const freePacks = at => (Number.isFinite(at) && at < Date.UTC(2027, 0, 2, 8) ? FREE : 0);

const sorted = new WeakMap(),
  worked = new WeakMap();
const shelves = list => {
  let s = sorted.get(list);
  if (!s) {
    s = OLD.map(() => KIND.map(() => []));
    for (const t of list) s[t.first]?.[t.kind]?.push(t);
    sorted.set(list, s);
  }
  return s;
};
/** The chance of every kind in each slot of a pack, with the outfits shared out. This is what the page with the odds shows, too. */
export function odds(list, k, old) {
  let o = worked.get(list);
  if (!o) worked.set(list, (o = {}));
  return (o[k + (old ? 'old' : '')] ??= share(list, k, old && Array.isArray(OLD[k].was) ? OLD[k].was : OLD[k].slots));
}
function share(list, k, slots) {
  const P = OLD[k],
    shelf = shelves(list)[k],
    has = SHARE.map((w, i) => (shelf[10 + i].length ? w : 0)),
    all = has.reduce((a, b) => a + b, 0);
  return slots.map(slot => {
    const o = KIND.map((_, r) => (shelf[r].length ? slot[r] || 0 : 0));
    if (all)
      has.forEach((w, i) => {
        o[10 + i] = ((slot.outfit || 0) * w) / all;
      });
    o[P.low] = 0;
    o[P.low] = 1 - o.reduce((a, b) => a + b, 0);
    return o;
  });
}
export const empty = (had = []) => ({
  own: Object.fromEntries([...had].map(id => [id, 1])),
  spent: 0,
  back: 0,
  stars: 0,
  free: 0,
  packs: 0,
  steps: 0,
  bare: 0,
  dull: 0,
  dry: OLD.map(() => 0),
}); // bare: packs since the last one with an outfit. dull: since the last one with a legendary
const plainest = got => got.reduce((a, g) => (REPEAT[g.r] < REPEAT[a.r] ? g : a));
/** What the next pack holds: five things, the most special last. Only regulars may come twice while others of their kind are missing. */
function deal(list, b, seed, k, old) {
  const P = OLD[k],
    shelf = shelves(list)[k],
    roll = dice(`${seed}:pack:${b.packs}`),
    mine = new Set();
  const got = odds(list, k, old).map(o => {
    let p = roll(),
      r = P.low;
    for (let i = KIND.length - 1; i >= 0; i--)
      if (i !== P.low) {
        if (p < o[i]) {
          r = i;
          break;
        }
        p -= o[i];
      }
    return { r, at: roll() };
  });
  if (!P.low && got.every(g => !g.r)) got[4].r = 1; // a rare one, or better, in every pack that has regulars
  if (P.by && b.dry[k] + 1 >= P.by && !got.some(g => g.r === 4)) plainest(got).r = 4;
  if (P.was && !old && b.bare + 1 >= SURE && !got.some(g => g.r > 9 && shelf[g.r].some(t => !b.own[t.id]))) {
    // this comes last, so the dice before it fall as they always did
    const w = SHARE.map((w, i) => (shelf[10 + i].some(t => !b.own[t.id]) ? w : 0));
    let at = roll() * w.reduce((a, b) => a + b, 0);
    const i = w.findIndex(w => (at -= w) < 0);
    if (i >= 0) plainest(got).r = 10 + i; // who has all of this pack's outfits keeps it for another pack
  }
  return got
    .map(({ r, at }) => {
      const all = shelf[r],
        fresh = r ? all.filter(t => !b.own[t.id] && !mine.has(t.id)) : all,
        from = fresh.length ? fresh : all,
        t = from[Math.floor(at * from.length)];
      mine.add(t.id);
      return t;
    })
    .sort((x, y) => REPEAT[x.kind] - REPEAT[y.kind]);
}
const STEP = /[+*=k][0-9a-z]{2}|[jJ][0-9a-z]|[A-Za-z]/g; // a game from before today's rules stops at a j or a k, because it knows neither, and shows what came before
/** No log is longer: some 45 packs a day for thirty years. */
export const LONGEST = 500000;
export const packSteps = log => (typeof log === 'string' && log.length <= LONGEST ? log.match(STEP) || [] : []);
export const isPack = s => s.length === 1 || s[0] === 'j' || s[0] === 'J';
export const packsIn = log => packSteps(log).filter(isPack).length;
/** Which pack an old letter opens, by its place in OLD: from "a" on, and for newer odds from "z" back. */
export const packOf = s => {
  const i = s.toLowerCase().charCodeAt(0) - 97;
  return i > 12 ? 25 - i : i;
};
export const oldStep = (id, free) => {
  const k = OLD.findIndex(p => p.id === id),
    c = String.fromCharCode(97 + (OLD[k].was ? 25 - k : k));
  return free ? c.toUpperCase() : c;
};
const place = (list, t) => list.indexOf(t).toString(36).padStart(2, '0');
export const makingStep = (list, t) => '+' + place(list, t),
  oldStar = (list, t) => '*' + place(list, t),
  starStep = (list, t) => 'k' + place(list, t),
  giftStep = (list, t) => '=' + place(list, t);

/**
 * Takes one step on top of a collection, in place, and tells what came of it, or null when it can't be.
 * C: { list, seed, from, keys, most, free }. The seeds are as in old-chests.js. most: the treats there are to spend. free: the free packs.
 */
export function step(b, C, s, blank) {
  const jar = C.most - b.spent + b.back;
  if (s[0] === '=') {
    const t = C.list[parseInt(s.slice(1), 36)];
    if (!t) return null;
    const fresh = !b.own[t.id];
    b.own[t.id] = (b.own[t.id] || 0) + 1;
    b.steps++;
    return { given: t, fresh };
  }
  if (s[0] === 'j' || s[0] === 'J') return openNow(b, C, s, blank, jar);
  if (s[0] === 'k') {
    const t = C.list[parseInt(s.slice(1), 36)],
      price = t && starsFor(t);
    if (!price || b.own[t.id] || b.stars < price) return null;
    b.stars -= price;
    b.own[t.id] = 1;
    b.steps++;
    return { made: t };
  }
  if (s.length === 3) {
    const t = C.list[parseInt(s.slice(1), 36)],
      price = t && (s[0] === '+' ? MAKING : STARS)[t.kind];
    if (!price || b.own[t.id] || (s[0] === '+' ? jar : b.stars) < price) return null;
    if (s[0] === '+') b.spent += price;
    else b.stars -= price;
    b.own[t.id] = 1;
    b.steps++;
    return { made: t };
  }
  const k = packOf(s),
    P = OLD[k],
    old = s.toLowerCase() < 'n',
    free = s < 'a';
  if (
    !P ||
    (!old && !P.was) ||
    !shelves(C.list)[k][P.low].length ||
    (free ? P.price > 15 || b.free >= C.free : jar < P.price)
  )
    return null;
  const seed = seedFor(C, b.packs);
  if (!seed) return null;
  let left = P.price; // repeats give back what the pack cost at most, or a script could live off them
  const got = deal(C.list, b, seed, k, old).map(t => {
    if (blank) return { item: t, fresh: false, back: 0 };
    const fresh = !b.own[t.id],
      back = fresh ? 0 : Math.min(REPEAT[t.kind], left);
    left -= back;
    b.own[t.id] = (b.own[t.id] || 0) + 1;
    b.back += back;
    return { item: t, fresh, back };
  });
  if (free) b.free++;
  else b.spent += P.price;
  b.stars += P.stars;
  b.packs++;
  b.steps++;
  b.dry[k] = got.some(g => g.item.kind === 4) ? 0 : b.dry[k] + 1;
  b.bare = got.some(g => g.item.kind > 9) ? 0 : b.bare + 1;
  b.dull = got.some(g => g.item.kind === 4) ? 0 : b.dull + 1;
  return { got };
}
/** The whole collection from its log. had: the ids of cards from the old chests, which count as found. blank: tells for a step and its place whether nothing comes of it. It ends at the first step that can't be. */
export function collection({
  list,
  seed,
  from = -1,
  keys = '',
  log,
  most = Infinity,
  free = 0,
  had,
  blank = () => false,
}) {
  const b = empty(had),
    C = { list, seed, from, keys, most, free };
  let i = 0;
  for (const s of packSteps(log)) if (!step(b, C, s, blank(s, i++))) break;
  return b;
}

/* ---------- today: five packs, one ladder, one table of odds ---------- */
/** How rare a thing is, from the plainest up. A movie is a card that plays a film. The family is Lizzy, Jack and the Baby Peppers, who are in every pack. */
export const RUNGS = [
  'Regular',
  'Rare',
  'Super rare',
  'Full art',
  'Legendary',
  'Special art',
  'Movie',
  'Family',
  'Outfit',
];
const LEGEND = 4,
  FAMILY = 7,
  SUIT = 8;
/** What every pack costs, and the stars it brings. */
export const PRICE = 15,
  STAR = 1;
/** Stars to choose a card, by rung, and an outfit, by kind. */
export const CHOOSE = [5, 10, 20, 25, 40, 50, 75, 150],
  SUITS = [30, 50, 75, 100, 150, 150];
export const starsFor = t => (t.kind > 9 ? SUITS[t.kind - 10] : CHOOSE[t.rung] || 0);
/** Treats a repeat gives back, by rung. All of a pack together never give back more than it cost. */
export const AGAIN = [1, 2, 4, 4, 8, 10, 15, 15, 15];
/** Every pack there ever was, in the order of OLD, as the screens know them, and the family. open: sold today. */
export const PACKS = [
  ...OLD.map(({ id }) => ({ id, price: PRICE, stars: STAR, open: false })),
  { id: 'family', price: PRICE, stars: STAR, open: false },
];
/** The pack that stands for the family. */
export const KIN = PACKS.length - 1;
// What a "j" and its character open. all: only so many things of the list are in it, counted from its start. A line here never changes
// once it is out, and neither do the odds below. To put new cards in a pack: add them at the end of the list, and then a new line here.
const NOW = [
  { pack: 0, all: 321 },
  { pack: 3, all: 321 },
  { pack: 6, all: 321 },
  { pack: 7, all: 321 },
  { pack: 8, all: 321 },
];
for (const n of NOW) PACKS[n.pack].open = true;
/** The chance of each rung for the fourth and the fifth card. The first three are always regular, and whatever is left over is a rare. */
export const FOURTH = [0, 0, 0.13, 0.055, 0.02, 0.011, 0.007, 0.0018],
  FIFTH = [0, 0, 0.24, 0.12, 0.05, 0.029, 0.018, 0.0049];
/** One pack in so many is golden: five cards from full art up. One in so many has an outfit, as a sixth thing. */
export const GOLDEN = 300,
  DRESSED = 90,
  GOLD = [0, 0, 0, 0.6, 0, 0.25, 0.12, 0.03];
/** A legendary comes at the latest with so many packs, of whatever kind; a pack that has none yet leaves it to the next one that does. For outfits that is SURE. */
export const BY = 30;
const stocked = new WeakMap();
/** What is in a pack of today: by rung, with the family and every outfit there is. */
function stock(list, n) {
  let all = stocked.get(list);
  if (!all) stocked.set(list, (all = []));
  if (all[n]) return all[n];
  const { pack, all: upto } = NOW[n],
    l = list.slice(0, upto),
    s = RUNGS.map(() => []);
  for (const t of l) if (t.rung === FAMILY || t.pack === pack) s[t.rung].push(t);
  s.suits = l.filter(t => t.rung === SUIT);
  return (all[n] = s);
}
/** A step of the ladder that a pack has nothing for goes to the next one down, or else up. */
const filledRung = (s, r) => {
  for (let i = r; i >= 0; i--) if (s[i].length) return i;
  for (let i = r; i < SUIT; i++) if (s[i].length) return i;
  return -1;
};
const pickRung = (o, p) => {
  for (let r = FAMILY; r > 1; r--) {
    if (p < o[r]) return r;
    p -= o[r];
  }
  return 1;
};
const newest = pack => NOW.findLastIndex(n => n.pack === pack);
/** The step that opens a pack today. */
export const openStep = (id, free) => {
  const n = newest(PACKS.findIndex(p => p.id === id));
  return n < 0 ? '' : (free ? 'J' : 'j') + n.toString(36);
};
/** The pack a step opens, by its place in PACKS, by the old rules or today's. */
export const packAt = s =>
  /^j/i.test(s) && s.length === 2 ? (NOW[parseInt(s[1], 36)]?.pack ?? -1) : OLD[packOf(s)] ? packOf(s) : -1;
/** Can a step still be done? Old ones are only read. */
export const stillDone = s =>
  (s[0] === 'k' && s.length === 3) ||
  (s.length === 2 && NOW[parseInt(s[1], 36)] !== undefined && newest(packAt(s)) === parseInt(s[1], 36));
/** For the page with the odds: the chance of one or more of each rung in a pack, [{ rung, name, chance }], golden packs left out. */
export function oddsNow(list, pack) {
  const s = stock(list, newest(pack)),
    has = RUNGS.map(() => 0),
    all = o => [0, 1 - o.reduce((a, b) => a + b, 0), ...o.slice(2)];
  has[0] = 1;
  all(FOURTH).forEach((p, a) =>
    all(FIFTH).forEach((q, b) => {
      // both cards together, because two of a rung with a single card in it can't be: the second one is from the next rung down
      const x = filledRung(s, a);
      let y = filledRung(s, b);
      if (y === x && s[x].length < 2) y = filledRung(s, x - 1);
      for (const r of new Set([x, y])) if (r) has[r] += p * q;
    }),
  );
  return RUNGS.slice(0, SUIT)
    .map((name, rung) => ({ rung, name, chance: has[rung] }))
    .filter(x => x.chance > 1e-9);
}
/** What the next pack holds, by today's rules: five things and perhaps an outfit, the most special last. */
function dealNow(list, b, seed, n) {
  const s = stock(list, n),
    roll = dice(`${seed}:now:${b.packs}`),
    mine = new Set(),
    due = b.dull + 1 >= BY && s[LEGEND].length > 0,
    golden = roll() < 1 / GOLDEN && !due,
    rolls = Array.from({ length: 5 }, () => [roll(), roll()]),
    suit = roll(),
    which = roll();
  const rungs = rolls.map(([p], i) => (golden ? pickRung(GOLD, p) : i < 3 ? 0 : pickRung(i < 4 ? FOURTH : FIFTH, p)));
  if (golden)
    rungs.forEach((r, i) => {
      if (r < 3) rungs[i] = 3;
    });
  if (due && !rungs.includes(LEGEND)) rungs[rungs[3] <= rungs[4] ? 3 : 4] = LEGEND;
  const got = rungs.map((r, i) => {
    let q = filledRung(s, r),
      other = s[q].filter(t => !mine.has(t.id));
    while (!other.length && q > 0) other = s[--q].filter(t => !mine.has(t.id));
    const fresh = r ? other.filter(t => !b.own[t.id]) : other,
      from = fresh.length ? fresh : other,
      t = from[Math.floor(rolls[i][1] * from.length)];
    mine.add(t.id);
    return t;
  });
  if (suit < 1 / DRESSED || b.bare + 1 >= SURE) {
    // one of this pack that is missing, or else of another pack, or else a repeat
    const lack = l => l.filter(t => !b.own[t.id]),
      here = s[SUIT],
      l = [lack(here), lack(s.suits), here, s.suits].find(l => l.length) || [],
      w = l.map(t => SHARE[t.kind - 10] / l.filter(o => o.kind === t.kind).length);
    let at = which * w.reduce((a, c) => a + c, 0),
      i = w.findIndex(c => (at -= c) < 0);
    if (l.length) got.push(l[i < 0 ? l.length - 1 : i]);
  }
  return { golden, due, got: got.sort((x, y) => x.rung - y.rung) };
}
function openNow(b, C, s, blank, jar) {
  const n = parseInt(s[1], 36),
    free = s[0] === 'J';
  if (!NOW[n] || (free ? b.free >= C.free : jar < PRICE) || filledRung(stock(C.list, n), 0) < 0) return null;
  const seed = seedFor(C, b.packs);
  if (!seed) return null;
  let left = PRICE;
  const { golden, due, got: l } = dealNow(C.list, b, seed, n);
  const got = l.map(t => {
    if (blank) return { item: t, fresh: false, back: 0 };
    const fresh = !b.own[t.id],
      back = fresh ? 0 : Math.min(AGAIN[t.rung], left);
    left -= back;
    b.own[t.id] = (b.own[t.id] || 0) + 1;
    b.back += back;
    return { item: t, fresh, back };
  });
  if (free) b.free++;
  else b.spent += PRICE;
  b.stars += STAR;
  b.packs++;
  b.steps++;
  b.dull = l.some(t => t.rung === LEGEND) ? 0 : b.dull + 1;
  b.bare = l.some(t => t.rung === SUIT) ? 0 : b.bare + 1;
  return { got, golden };
}
