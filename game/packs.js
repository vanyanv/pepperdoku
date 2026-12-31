// Five-card packs: what a day of playing pays, what is in a pack, and what treats, stars and free packs buy.
// Like cards.js, there is no page in here, because the server runs the same file. Nothing in the live game uses it yet.
//
// A list holds everything that can be found: [{ id, pack, kind }]. pack is a place in PACKS, kind a place in KIND. It is kept
// apart from these rules. Once a pack is out, its part of the list never changes, and new things only go at the end of the list:
// what somebody found is worked out again from a seed and a log, so any other change would swap the cards players already own.
//
// The log has one step after another. "a" opens the first pack in PACKS for treats, "A" opens the same one with a free pack,
// "z" and "Z" do that by the newer odds, for packs whose odds have changed since they came out, "y" is the second pack, and so on:
// what was opened with an old letter is worked out by the old odds for good.
// "+" and two characters makes a card from treats, "*" and two characters takes something for stars, "=" and two characters is
// something that was given. Only the server writes that one.
import { FIRST, dice, seedFor } from './cards.js';
import { isBig, isHard } from './hard.js';

export const KIND = ['Regular', 'Rare', 'Super rare', 'Full art', 'Legendary', 'Gold', 'Baby', '', 'Ultra rare', 'Mega rare',
  'Regular outfit', 'Rare outfit', 'Super rare outfit', 'Legendary outfit', 'Ultra rare outfit', 'Mega rare outfit'];
/** Treats to make a card, by kind. Babies, megas and outfits can't be made. */
export const MAKING = { 0: 15, 1: 60, 2: 100, 3: 120, 4: 225, 5: 400, 8: 500 };
/** Stars to choose one, by kind. */
export const STARS = { 6: 100, 9: 300, 10: 30, 11: 50, 12: 75, 13: 100, 14: 150, 15: 250 };
/** Treats a repeat gives back, by kind. All of a pack together never give back more than it cost. */
export const REPEAT = [1, 3, 8, 8, 20, 30, 60, 0, 40, 60, 15, 20, 30, 40, 50, 60];

/* ---------- what a day pays ---------- */
export const DAILY = 15, SEVENTH = 60, FULL = 10, MOST = 60, ENDLESS = 2, RUSH = 1, HARD = 5, BIG = 12, RACE = 5; // SEVENTH comes on top, for every 7th daily. FULL: levels a day that pay 2 without a slip. MOST: what everything but the daily and levels pays in a day. HARD and BIG: for a hard level and a Big quilt, all day long and however it went
const whole = (v, most) => Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), most) : 0, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const real = k => { const t = /^\d{4}-\d\d-\d\d$/.test(k) ? Date.parse(k) : NaN; return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === k; };
/** A player's jar. was: the treats earned before these rules, which stay. days: for each day, how many levels, the treats from everything but the daily, 1 if the daily was finished, and if there are any, the treats that count towards MOST. */
export const newJar = (was = FIRST) => ({ was, days: {} });
/** Pays for something finished on a day ("2027-02-01") and tells how many treats that was. what: 'daily', 'level', 'hard' (a hard level), 'big' (a Big quilt), 'endless', 'hardcore' or 'rush'. left: the treats left at the end of a level, 3 only without a slip or a hint. An ordinary level pays 1, or 2 without a slip for the first ten of a day. Levels pay however many there are, the rest up to MOST a day. Only a first finish is worth a call, a level played again pays nothing. */
export function pay(jar, day, what, left = 1) {
  const d = jar.days[day] ??= [0, 0, 0];
  if (what === 'daily') { if (d[2]) return 0; d[2] = 1; return DAILY + (dailies(jar) % 7 ? 0 : SEVENTH); }
  const other = { endless: ENDLESS, rush: RUSH, race: RACE, hardcore: ENDLESS }[what];
  if (other) { const got = Math.min(other, MOST - (d[3] || 0)); if (got) { d[3] = (d[3] || 0) + got; d[1] += got; } return got; }
  d[0]++; const n = { hard: HARD, big: BIG }[what] ?? (left > 2 && d[0] <= FULL ? 2 : 1); d[1] += n; return n;
}
export const dailies = jar => Object.values(jar.days).reduce((s, d) => s + d[2], 0);
export const earnedIn = jar => jar.was + Object.values(jar.days).reduce((s, d) => s + d[1], 0) + dailies(jar) * DAILY + Math.floor(dailies(jar) / 7) * SEVENTH;
/** The most that a player's first so many levels can have paid. */
const sums = [0]; export const paidBy = levels => { for (let i = sums.length - 1; i < levels; i++) sums.push(sums[i] + (isBig(i) ? BIG : isHard(i) ? HARD : 2)); return sums[Math.max(0, levels | 0)]; };
/** A phone counts its own levels. What it says is taken up to TRUST a day, which is about 100 levels, because levels solved offline or before signing up are never checked here. Above that it counts as far as the checked ones can have paid. LATE: a little more, for levels that are still on their way. */
export const TRUST = 200, LATE = 200, believed = (jar, levels) => earnedIn(jar) - Math.max(0, Object.values(jar.days).reduce((s, d) => s + Math.max(0, d[1] - TRUST), 0) - paidBy(levels) - LATE);
/** A jar as it may be believed: no day pays more than it can, and none lies before `from` or after `to`. */
export function tidyJar(jar, { was = Infinity, from = '', to = '9999' } = {}) {
  const j = obj(jar), days = {};
  for (const [k, d] of Object.entries(obj(j.days))) if (real(k) && k >= from && k <= to && Array.isArray(d)) { const n = whole(d[0], 5000), t = whole(d[1], MOST + BIG * n), one = d[2] === 1 ? 1 : 0, rest = whole(d[3], MOST); if (n || t || one) days[k] = rest ? [n, t, one, rest] : [n, t, one]; }
  return { was: Math.min(whole(j.was, 1e7), was), days };
}
/** Two jars of one player, from two devices: for each day the better one counts. */
export function joinJars(a, b) { const days = { ...a.days }; for (const [k, d] of Object.entries(b.days)) days[k] = days[k] ? Array.from({ length: Math.max(d.length, days[k].length) }, (_, i) => Math.max(d[i] || 0, days[k][i] || 0)) : d; return { was: Math.max(a.was, b.was), days }; }

/* ---------- packs ---------- */
// One slot is one card: the chance of each kind, and whatever is left over goes to the pack's lowest kind.
// `outfit` is the chance of any outfit. It is shared out over the kinds of outfit the pack has, by SHARE.
const SHARE = [35, 28, 18, 11, 6, 2];
const snowed = [{ 1: .095, 2: .012, 3: .005, 4: .003 }, { 1: .3, 2: .1, 3: .04, 4: .01, 5: .005, 6: 1 / 600, outfit: 1.5 / 400 }, { 1: .2, 2: .2, 3: .12, 4: .03, 5: .015, 6: 1 / 200, outfit: 1.5 / 200 }];
const five = ([most, fourth, last]) => [most, most, most, fourth, last], old = { 1: .25, 4: .05 };
const nine = [{ 1: .12, 4: .004 }, { 1: .4, 4: .02, 8: .001, outfit: 1.5 / 400 }, { 1: .5, 4: .04, 8: .003, outfit: 1.5 / 200 }], more4 = nine.map(s => ({ ...s, 4: s[4] * 2 }));
/** After so many packs without an outfit, less one, the next pack that can hold one does, and it is a new one. Packs of every kind count. */
export const SURE = 90;
/** was: true or the old slots, for a pack that had other odds or no SURE when it came out. Never change slots or was of a pack that is out: give it new letters, see openStep. by: at the latest, every so many packs of a kind hold a legendary card. stars: what one gives, also when it was free. season: only sold then. */
export const PACKS = [
  { id: 'snowed', price: 15, stars: 1, low: 0, by: 30, was: true, slots: five(snowed) },
  { id: 'christmas', price: 15, stars: 1, low: 0, by: 12, slots: five([old, old, old]), season: ['12-01', '01-06'] },
  { id: 'after', price: 15, stars: 1, low: 0, by: 30, was: true, slots: five(snowed) },
  { id: 'classic', price: 15, stars: 1, low: 0, by: 12, slots: five([old, old, old]) },
  { id: 'deluxe', price: 60, stars: 4, low: 2, was: true, slots: five([{ 3: .2 }, { 3: .35, 5: .03, 8: .02, outfit: 1.5 / 100 }, { 3: .3, 5: .1, 8: .05, 9: 1 / 200, outfit: 1.5 / 60 }]) },
  { id: 'tour', price: 15, stars: 1, low: 0, by: 30, slots: five([{ 1: .1, 3: .01 }, { 1: .3, 3: .05, 4: .01 }, { 1: .25, 3: .18, 4: .05 }]) },
  { id: 'dream', price: 60, stars: 4, low: 3, by: 30, slots: five([{ 4: .03 }, { 4: .12, 8: .02 }, { 4: .3, 8: .12 }]) },
  { id: 'nine', price: 15, stars: 1, low: 0, by: 30, was: five(nine), slots: five(more4) },
  { id: 'sin', price: 15, stars: 1, low: 0, by: 30, was: true, slots: five([{ 1: .1, 2: .02, 3: .005, 4: .003 }, { 1: .3, 2: .1, 3: .04, 4: .012, 5: .004, 8: .001, outfit: 1.5 / 400 }, { 1: .22, 2: .2, 3: .12, 4: .03, 5: .012, 6: 1 / 250, 8: .003, outfit: 1.5 / 200 }]) },
];
export const inSeason = ({ season }, day) => { if (!season) return true; const d = day.slice(5), [a, b] = season; return a <= b ? d >= a && d <= b : d >= a || d <= b; };
export const FREE = 10;
/** Everyone with an account by the end of January 1, 2027 in California gets ten free packs, each for any pack of 15 treats. */
export const freePacks = at => Number.isFinite(at) && at < Date.UTC(2027, 0, 2, 8) ? FREE : 0;

const sorted = new WeakMap(), worked = new WeakMap();
const shelves = list => { let s = sorted.get(list); if (!s) { s = PACKS.map(() => KIND.map(() => [])); for (const t of list) s[t.pack]?.[t.kind]?.push(t); sorted.set(list, s); } return s; };
/** The chance of every kind in each slot of a pack, with the outfits shared out. This is what the page with the odds shows, too. */
export function odds(list, k, old) { let o = worked.get(list); if (!o) worked.set(list, o = {}); return o[k + (old ? 'old' : '')] ??= share(list, k, old && Array.isArray(PACKS[k].was) ? PACKS[k].was : PACKS[k].slots); }
function share(list, k, slots) {
  const P = PACKS[k], shelf = shelves(list)[k], has = SHARE.map((w, i) => shelf[10 + i].length ? w : 0), all = has.reduce((a, b) => a + b, 0);
  return slots.map(slot => { const o = KIND.map((_, r) => shelf[r].length ? slot[r] || 0 : 0); if (all) has.forEach((w, i) => { o[10 + i] = (slot.outfit || 0) * w / all; }); o[P.low] = 0; o[P.low] = 1 - o.reduce((a, b) => a + b, 0); return o; });
}
export const empty = (had = []) => ({ own: Object.fromEntries([...had].map(id => [id, 1])), spent: 0, back: 0, stars: 0, free: 0, packs: 0, steps: 0, bare: 0, dry: PACKS.map(() => 0) }); // bare: packs since the last one with an outfit
const plainest = got => got.reduce((a, g) => REPEAT[g.r] < REPEAT[a.r] ? g : a);
/** What the next pack holds: five things, the most special last. Only regulars may come twice while others of their kind are missing. */
function deal(list, b, seed, k, old) {
  const P = PACKS[k], shelf = shelves(list)[k], roll = dice(`${seed}:pack:${b.packs}`), mine = new Set();
  const got = odds(list, k, old).map(o => { let p = roll(), r = P.low; for (let i = KIND.length - 1; i >= 0; i--) if (i !== P.low) { if (p < o[i]) { r = i; break; } p -= o[i]; } return { r, at: roll() }; });
  if (!P.low && got.every(g => !g.r)) got[4].r = 1; // a rare one, or better, in every pack that has regulars
  if (P.by && b.dry[k] + 1 >= P.by && !got.some(g => g.r === 4)) plainest(got).r = 4;
  if (P.was && !old && b.bare + 1 >= SURE && !got.some(g => g.r > 9 && shelf[g.r].some(t => !b.own[t.id]))) { // this comes last, so the dice before it fall as they always did
    const w = SHARE.map((w, i) => shelf[10 + i].some(t => !b.own[t.id]) ? w : 0); let at = roll() * w.reduce((a, b) => a + b, 0); const i = w.findIndex(w => (at -= w) < 0); if (i >= 0) plainest(got).r = 10 + i; // who has all of this pack's outfits keeps it for another pack
  }
  return got.map(({ r, at }) => { const all = shelf[r], fresh = r ? all.filter(t => !b.own[t.id] && !mine.has(t.id)) : all, from = fresh.length ? fresh : all, t = from[Math.floor(at * from.length)]; mine.add(t.id); return t; }).sort((x, y) => REPEAT[x.kind] - REPEAT[y.kind]);
}
const STEP = /[+*=][0-9a-z]{2}|[A-Za-z]/g;
/** No log is longer: some 45 packs a day for thirty years. */
export const LONGEST = 500000;
export const packSteps = log => typeof log === 'string' && log.length <= LONGEST ? log.match(STEP) || [] : [];
export const packsIn = log => packSteps(log).filter(s => s.length === 1).length;
/** Which pack a letter opens, by its place in PACKS: from "a" on, and for newer odds from "z" back. */
export const packOf = s => { const i = s.toLowerCase().charCodeAt(0) - 97; return i > 12 ? 25 - i : i; };
export const openStep = (id, free) => { const k = PACKS.findIndex(p => p.id === id), c = String.fromCharCode(97 + (PACKS[k].was ? 25 - k : k)); return free ? c.toUpperCase() : c; };
const place = (list, t) => list.indexOf(t).toString(36).padStart(2, '0');
export const makingStep = (list, t) => '+' + place(list, t), starStep = (list, t) => '*' + place(list, t), giftStep = (list, t) => '=' + place(list, t);

/**
 * Takes one step on top of a collection, in place, and tells what came of it, or null when it can't be.
 * C: { list, seed, from, keys, most, free }. The seeds are as in cards.js. most: the treats there are to spend. free: the free packs.
 */
export function step(b, C, s, blank) {
  const jar = C.most - b.spent + b.back;
  if (s[0] === '=') { const t = C.list[parseInt(s.slice(1), 36)]; if (!t) return null; const fresh = !b.own[t.id]; b.own[t.id] = (b.own[t.id] || 0) + 1; b.steps++; return { given: t, fresh }; }
  if (s.length === 3) {
    const t = C.list[parseInt(s.slice(1), 36)], price = t && (s[0] === '+' ? MAKING : STARS)[t.kind]; if (!price || b.own[t.id] || (s[0] === '+' ? jar : b.stars) < price) return null;
    if (s[0] === '+') b.spent += price; else b.stars -= price; b.own[t.id] = 1; b.steps++; return { made: t };
  }
  const k = packOf(s), P = PACKS[k], old = s.toLowerCase() < 'n', free = s < 'a'; if (!P || !old && !P.was || !shelves(C.list)[k][P.low].length || (free ? P.price > 15 || b.free >= C.free : jar < P.price)) return null;
  const seed = seedFor(C, b.packs); if (!seed) return null;
  let left = P.price; // repeats give back what the pack cost at most, or a script could live off them
  const got = deal(C.list, b, seed, k, old).map(t => { if (blank) return { item: t, fresh: false, back: 0 }; const fresh = !b.own[t.id], back = fresh ? 0 : Math.min(REPEAT[t.kind], left); left -= back; b.own[t.id] = (b.own[t.id] || 0) + 1; b.back += back; return { item: t, fresh, back }; });
  if (free) b.free++; else b.spent += P.price; b.stars += P.stars; b.packs++; b.steps++; b.dry[k] = got.some(g => g.item.kind === 4) ? 0 : b.dry[k] + 1; b.bare = got.some(g => g.item.kind > 9) ? 0 : b.bare + 1; return { got };
}
/** The whole collection from its log. had: the ids of cards from the old chests, which count as found. blank: tells for a step and its place whether nothing comes of it. It ends at the first step that can't be. */
export function collection({ list, seed, from = -1, keys = '', log, most = Infinity, free = 0, had, blank = () => false }) { const b = empty(had), C = { list, seed, from, keys, most, free }; let i = 0; for (const s of packSteps(log)) if (!step(b, C, s, blank(s, i++))) break; return b; }
