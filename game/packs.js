// Five-card packs: what a day of playing pays, what is in a pack, and what treats, stars and free packs buy.
// Like cards.js, there is no page in here, because the server runs the same file. Nothing in the live game uses it yet.
//
// A list holds everything that can be found: [{ id, pack, kind }]. pack is a place in PACKS, kind a place in KIND. It is kept
// apart from these rules. Once a pack is out, its part of the list never changes, and new things only go at the end of the list:
// what somebody found is worked out again from a seed and a log, so any other change would swap the cards players already own.
//
// The log has one step after another. "a" opens the first pack in PACKS for treats, "A" opens the same one with a free pack,
// "+" and two characters makes a card from treats, "*" and two characters takes something for stars, "=" and two characters is
// something that was given. Only the server writes that one.
import { FIRST, dice, seedFor } from './cards.js';

export const KIND = ['Regular', 'Rare', 'Super rare', 'Full art', 'Legendary', 'Gold', 'Baby', '', 'Ultra rare', 'Mega rare',
  'Regular outfit', 'Rare outfit', 'Super rare outfit', 'Legendary outfit', 'Ultra rare outfit', 'Mega rare outfit'];
/** Treats to make a card, by kind. Babies, megas and outfits can't be made. */
export const MAKING = { 0: 15, 1: 60, 2: 100, 3: 120, 4: 225, 5: 400, 8: 500 };
/** Stars to choose one, by kind. */
export const STARS = { 6: 100, 9: 300, 10: 30, 11: 50, 12: 75, 13: 100, 14: 150, 15: 250 };
/** Treats a repeat gives back, by kind. All of a pack together never give back more than it cost. */
export const REPEAT = [1, 3, 8, 8, 20, 30, 60, 0, 40, 60, 15, 20, 30, 40, 50, 60];

/* ---------- what a day pays ---------- */
export const DAILY = 15, SEVENTH = 60, FULL = 10, MOST = 60, ENDLESS = 2, RUSH = 1, HARD = 5, BIG = 12, RACE = 5; // SEVENTH comes on top, for every 7th daily. FULL: boards a day that pay all their treats. HARD and BIG: for a hard level and a Big quilt, all day long and however it went
const whole = (v, most) => Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), most) : 0, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const real = k => { const t = /^\d{4}-\d\d-\d\d$/.test(k) ? Date.parse(k) : NaN; return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === k; };
/** A player's jar. was: the treats earned before these rules, which stay. days: for each day, how many levels, the treats from everything but the daily, and 1 if the daily was finished. */
export const newJar = (was = FIRST) => ({ was, days: {} });
/** Pays for something finished on a day ("2027-02-01") and tells how many treats that was. what: 'daily', 'level', 'hard' (a hard level), 'big' (a Big quilt), 'endless', 'hardcore' or 'rush'. left: the treats left at the end of a level, 3 only without a slip or a hint. An ordinary level pays 1, or 2 without a slip. After the first ten of a day only one without a slip still pays, 1. Only a first finish is worth a call, a level played again pays nothing. */
export function pay(jar, day, what, left = 1) {
  const d = jar.days[day] ??= [0, 0, 0];
  if (what === 'daily') { if (d[2]) return 0; d[2] = 1; return DAILY + (dailies(jar) % 7 ? 0 : SEVENTH); }
  const plain = () => (left > 2 ? 2 : 1) - (d[0] > FULL ? 1 : 0); if (what === 'level' || what === 'hard' || what === 'big') d[0]++;
  const n = { endless: ENDLESS, rush: RUSH, race: RACE, hardcore: ENDLESS, hard: HARD, big: BIG }[what] ?? plain(), got = Math.min(n, MOST - d[1]); d[1] += got; return got;
}
export const dailies = jar => Object.values(jar.days).reduce((s, d) => s + d[2], 0);
export const earnedIn = jar => jar.was + Object.values(jar.days).reduce((s, d) => s + d[1], 0) + dailies(jar) * DAILY + Math.floor(dailies(jar) / 7) * SEVENTH;
/** A jar as it may be believed: no day pays more than it can, and none lies before `from` or after `to`. */
export function tidyJar(jar, { was = Infinity, from = '', to = '9999' } = {}) {
  const j = obj(jar), days = {};
  for (const [k, d] of Object.entries(obj(j.days))) if (real(k) && k >= from && k <= to && Array.isArray(d)) { const n = whole(d[0], 100000), t = whole(d[1], MOST), one = d[2] === 1 ? 1 : 0; if (n || t || one) days[k] = [n, t, one]; }
  return { was: Math.min(whole(j.was, 1e7), was), days };
}
/** Two jars of one player, from two devices: for each day the better one counts. */
export function joinJars(a, b) { const days = { ...a.days }; for (const [k, d] of Object.entries(b.days)) days[k] = days[k] ? d.map((v, i) => Math.max(v, days[k][i])) : d; return { was: Math.max(a.was, b.was), days }; }

/* ---------- packs ---------- */
// One slot is one card: the chance of each kind, and whatever is left over goes to the pack's lowest kind.
// `outfit` is the chance of any outfit. It is shared out over the kinds of outfit the pack has, by SHARE.
const SHARE = [35, 28, 18, 11, 6, 2];
const snowed = [{ 1: .095, 2: .012, 3: .005, 4: .003 }, { 1: .3, 2: .1, 3: .04, 4: .01, 5: .005, 6: 1 / 600, outfit: 1.5 / 400 }, { 1: .2, 2: .2, 3: .12, 4: .03, 5: .015, 6: 1 / 200, outfit: 1.5 / 200 }];
const five = ([most, fourth, last]) => [most, most, most, fourth, last], old = { 1: .25, 4: .05 };
/** by: at the latest, every so many packs of a kind hold a legendary card. stars: what one gives, also when it was free. season: only sold then. */
export const PACKS = [
  { id: 'snowed', price: 15, stars: 1, low: 0, by: 30, slots: five(snowed) },
  { id: 'christmas', price: 15, stars: 1, low: 0, by: 12, slots: five([old, old, old]), season: ['12-01', '01-06'] },
  { id: 'after', price: 15, stars: 1, low: 0, by: 30, slots: five(snowed) },
  { id: 'classic', price: 15, stars: 1, low: 0, by: 12, slots: five([old, old, old]) },
  { id: 'deluxe', price: 60, stars: 4, low: 2, slots: five([{ 3: .2 }, { 3: .35, 5: .03, 8: .02, outfit: 1.5 / 100 }, { 3: .3, 5: .1, 8: .05, 9: 1 / 200, outfit: 1.5 / 60 }]) },
  { id: 'tour', price: 15, stars: 1, low: 0, by: 30, slots: five([{ 1: .1, 3: .01 }, { 1: .3, 3: .05, 4: .01 }, { 1: .25, 3: .18, 4: .05 }]) },
  { id: 'dream', price: 60, stars: 4, low: 3, by: 30, slots: five([{ 4: .03 }, { 4: .12, 8: .02 }, { 4: .3, 8: .12 }]) },
  { id: 'nine', price: 15, stars: 1, low: 0, by: 30, slots: five([{ 1: .12, 4: .004 }, { 1: .4, 4: .02, 8: .001, outfit: 1.5 / 400 }, { 1: .5, 4: .04, 8: .003, outfit: 1.5 / 200 }]) },
  { id: 'sin', price: 15, stars: 1, low: 0, by: 30, slots: five([{ 1: .1, 2: .02, 3: .005, 4: .003 }, { 1: .3, 2: .1, 3: .04, 4: .012, 5: .004, 8: .001, outfit: 1.5 / 400 }, { 1: .22, 2: .2, 3: .12, 4: .03, 5: .012, 6: 1 / 250, 8: .003, outfit: 1.5 / 200 }]) },
];
export const inSeason = ({ season }, day) => { if (!season) return true; const d = day.slice(5), [a, b] = season; return a <= b ? d >= a && d <= b : d >= a || d <= b; };
export const FREE = 10;
/** Everyone with an account by the end of January 1, 2027 in California gets ten free packs, each for any pack of 15 treats. */
export const freePacks = at => Number.isFinite(at) && at < Date.UTC(2027, 0, 2, 8) ? FREE : 0;

const sorted = new WeakMap(), worked = new WeakMap();
const shelves = list => { let s = sorted.get(list); if (!s) { s = PACKS.map(() => KIND.map(() => [])); for (const t of list) s[t.pack]?.[t.kind]?.push(t); sorted.set(list, s); } return s; };
/** The chance of every kind in each slot of a pack, with the outfits shared out. This is what the page with the odds shows, too. */
export function odds(list, k) { let o = worked.get(list); if (!o) worked.set(list, o = []); return o[k] ??= share(list, k); }
function share(list, k) {
  const P = PACKS[k], shelf = shelves(list)[k], has = SHARE.map((w, i) => shelf[10 + i].length ? w : 0), all = has.reduce((a, b) => a + b, 0);
  return P.slots.map(slot => { const o = KIND.map((_, r) => shelf[r].length ? slot[r] || 0 : 0); if (all) has.forEach((w, i) => { o[10 + i] = (slot.outfit || 0) * w / all; }); o[P.low] = 0; o[P.low] = 1 - o.reduce((a, b) => a + b, 0); return o; });
}
export const empty = (had = []) => ({ own: Object.fromEntries([...had].map(id => [id, 1])), spent: 0, back: 0, stars: 0, free: 0, packs: 0, steps: 0, dry: PACKS.map(() => 0) });
/** What the next pack holds: five things, the most special last. Only regulars may come twice while others of their kind are missing. */
function deal(list, b, seed, k) {
  const P = PACKS[k], shelf = shelves(list)[k], roll = dice(`${seed}:pack:${b.packs}`), mine = new Set();
  const got = odds(list, k).map(o => { let p = roll(), r = P.low; for (let i = KIND.length - 1; i >= 0; i--) if (i !== P.low) { if (p < o[i]) { r = i; break; } p -= o[i]; } return { r, at: roll() }; });
  if (!P.low && got.every(g => !g.r)) got[4].r = 1; // a rare one, or better, in every pack that has regulars
  if (P.by && b.dry[k] + 1 >= P.by && !got.some(g => g.r === 4)) got.reduce((a, g) => REPEAT[g.r] < REPEAT[a.r] ? g : a).r = 4; // in place of the plainest one
  return got.map(({ r, at }) => { const all = shelf[r], fresh = r ? all.filter(t => !b.own[t.id] && !mine.has(t.id)) : all, from = fresh.length ? fresh : all, t = from[Math.floor(at * from.length)]; mine.add(t.id); return t; }).sort((x, y) => REPEAT[x.kind] - REPEAT[y.kind]);
}
const STEP = /[+*=][0-9a-z]{2}|[A-Za-z]/g;
/** No log is longer: some 45 packs a day for thirty years. */
export const LONGEST = 500000;
export const packSteps = log => typeof log === 'string' && log.length <= LONGEST ? log.match(STEP) || [] : [];
export const packsIn = log => packSteps(log).filter(s => s.length === 1).length;
export const openStep = (id, free) => { const c = String.fromCharCode(97 + PACKS.findIndex(p => p.id === id)); return free ? c.toUpperCase() : c; };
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
  const k = s.toLowerCase().charCodeAt(0) - 97, P = PACKS[k], free = s < 'a'; if (!P || !shelves(C.list)[k][P.low].length || (free ? P.price > 15 || b.free >= C.free : jar < P.price)) return null;
  const seed = seedFor(C, b.packs); if (!seed) return null;
  let left = P.price; // repeats give back what the pack cost at most, or a script could live off them
  const got = deal(C.list, b, seed, k).map(t => { if (blank) return { item: t, fresh: false, back: 0 }; const fresh = !b.own[t.id], back = fresh ? 0 : Math.min(REPEAT[t.kind], left); left -= back; b.own[t.id] = (b.own[t.id] || 0) + 1; b.back += back; return { item: t, fresh, back }; });
  if (free) b.free++; else b.spent += P.price; b.stars += P.stars; b.packs++; b.steps++; b.dry[k] = got.some(g => g.item.kind === 4) ? 0 : b.dry[k] + 1; return { got };
}
/** The whole collection from its log. had: the ids of cards from the old chests, which count as found. blank: tells for a step and its place whether nothing comes of it. It ends at the first step that can't be. */
export function collection({ list, seed, from = -1, keys = '', log, most = Infinity, free = 0, had, blank = () => false }) { const b = empty(had), C = { list, seed, from, keys, most, free }; let i = 0; for (const s of packSteps(log)) if (!step(b, C, s, blank(s, i++))) break; return b; }
