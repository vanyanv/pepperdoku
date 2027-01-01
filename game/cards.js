// The Pepper cards: which ones there are, what is in a chest, and what a collection is worth. No page or browser in here,
// because the server runs the same file to work out other players' card books.
//
// A collection is never stored as a list of cards. It is a seed and a log of what was done: "x" or "c" opens a chest
// (Christmas or Classic), "m" and two characters makes one card. The seed and the place in the log decide what a chest
// holds, so the same log gives the same cards on every phone, and a changed save can't add a card that was never found.
// On the website the seeds come from the server, one for every ten chests: chest number `from` is the first one with a seed
// from `keys`. The chests before it, and every chest of a game without a server, use the book's own seed.
// Treats aren't stored either: they follow from the levels, dailies, quilts and rushes already in the save.
export const EDITIONS = [
  { id: 'x', name: 'Christmas', from: '2026-12-01', to: '2027-01-06' },
  { id: 'c', name: 'Classic' },
];
export const RARITY = ['Regular', 'Rare', 'Legendary'];
export const PRICE = 15,
  FIRST = 15,
  MAKE = [8, 20, 45],
  BACK = [1, 3, 8],
  SHINY_BY = 10,
  LEGEND_BY = 12;
export const ODDS = [0.7, 0.25, 0.05],
  SHINY = 0.05; // at the latest, every 10th chest has a shiny one and every 12th a legendary one

// Every card is one of the game's own Pepper loops in front of a still scene (cards/<id>.webp).
// x, w: left and width, b: bottom, all in % of the scene. flip: she faces the other way.
// An edition that is out never changes, or chests opened long ago would hold other cards. New ones come as a new edition, at the end of this list.
const card =
  (ed, r) =>
  ([id, name, pose, x, w, b, flip]) => ({ id, name, pose, x, w, b, flip: !!flip, ed, r });
export const CARDS = [
  ...[
    ['santa', 'Dear Santa', 'mail', 11, 80, 15],
    ['unopened', 'Not opened. Yet.', 'box', 12, 76, 7],
    ['snow', 'First snow', 'party', 7, 86, 13],
    ['kitchen', 'Pudding inspector', 'berries', 11, 80, 7],
  ].map(card('x', 0)),
  ...[
    ['stocking', 'Stocking stuffer', 'peek', 14, 72, 40.5],
    ['fire', 'Silent night', 'sleep', 13, 75, 15],
    ['carol', 'Carol singer', 'wave', 10, 80, 10],
  ].map(card('x', 1)),
  ...[['roof', 'Night shift', 'title', 3, 94, 24.5]].map(card('x', 2)),
  ...[
    ['hall', 'Oh, it’s you', 'wave', 9, 82, 11],
    ['sill', 'The blep', 'blep', 20, 88, 8],
    ['laundry', 'Who took my sock?', 'puzzled', 10, 80, 9],
    ['study', 'Detective Pepper', 'puzzled', 10, 80, 10, 1],
    ['bath', 'Bath day', 'shy', 10, 80, 7],
    ['moving', 'If I fits', 'box', 12, 76, 8],
    ['street', 'Special delivery', 'mail', 11, 80, 11, 1],
    ['bakery', 'Just looking', 'peek', 14, 72, 35],
    ['bed', 'Five more minutes', 'sleep', 12, 76, 15],
    ['hallway', 'Zoomies recovery', 'joy', 8, 84, 8],
    ['sofa', 'Lazy Sunday', 'title', 3, 94, 22],
    ['garden', 'The berry heist', 'berries', 11, 80, 9],
    ['fort', 'No dogs allowed', 'huff', 9, 84, 7, 1],
  ].map(card('c', 0)),
  ...[
    ['cloud', 'Cloud nap', 'sleep', 15, 72, 20],
    ['leaves', 'Leaf pile', 'joy', 9, 82, 11, 1],
    ['tulips', 'Garden patrol', 'peek', 14, 72, 34],
    ['birthday', 'Birthday girl', 'party', 8, 84, 11],
    ['beach', 'Beach day', 'title', 3, 94, 17],
    ['stage', 'Drama queen', 'shy', 10, 82, 10],
    ['ship', 'Captain Pepper', 'box', 14, 72, 8],
    ['balcony', 'Love letter', 'mail', 11, 78, 11],
  ].map(card('c', 1)),
  ...[
    ['podium', 'Champion napper', 'trophy', 14, 74, 21],
    ['moon', 'Moon cat', 'title', 3, 94, 24],
    ['throne', 'Queen Pepper', 'huff', 9, 80, 14],
  ].map(card('c', 2)),
];
CARDS.forEach((c, i) => {
  c.i = i;
  c.n = CARDS.filter((o, j) => o.ed === c.ed && j <= i).length;
});
const OF = {};
for (const c of CARDS) (OF[c.ed] ??= [[], [], []])[c.r].push(c);
export const setOf = ed => CARDS.filter(c => c.ed === ed);
/** Which chest is on sale on a day ("2026-12-24"). */
export const onSale = day => (EDITIONS.find(e => e.from && day >= e.from && day <= e.to) || EDITIONS.at(-1)).id;

/** Four 32-bit mixes, seeded with text: the same text always gives the same numbers from 0 to 1. */
export function dice(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  a = (Math.imul(a ^ (a >>> 13), 3266489909) ^ 0) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const SEED = /^[0-9a-f]{16}$/;
export const newSeed = () =>
  [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');

const empty = () => ({ own: {}, shiny: {}, spent: 0, back: 0, chests: 0, dry: 0, plain: 0 });
/** What chest number b.chests holds: three cards, the most special last. An edition's chest has one card of its own and two Classics. */
function chest(b, seed, ed) {
  const roll = dice(`${seed}:${b.chests}`),
    got = [0, 1, 2].map(k => {
      const set = OF[k === 2 ? ed : 'c'],
        p = roll(),
        r = p < ODDS[2] ? 2 : p < ODDS[2] + ODDS[1] ? 1 : 0;
      return { ed: set, r, at: roll(), shiny: roll() < SHINY };
    });
  if (!b.chests) {
    got[2].r = Math.max(1, got[2].r);
  } // the first chest always has something special
  if (b.plain + 1 >= LEGEND_BY && !got.some(g => g.r === 2)) got[2].r = 2;
  if (b.dry + 1 >= SHINY_BY && !got.some(g => g.shiny)) got[2].shiny = true;
  return got
    .map(({ ed, r, at, shiny }) => ({ card: ed[r][Math.floor(at * ed[r].length)], shiny }))
    .sort((a, c) => a.shiny - c.shiny || a.card.r - c.card.r);
}
export const BATCH = 10;
/** Does this book get its seeds from the server? `from` is -1 until it does, and `keys` is one text, with a space between the seeds. */
export const hasSeeds = ({ from }) => Number.isInteger(from) && from >= 0;
/** The seed for chest number n of a book, or undefined when it still has to be fetched. */
export const seedFor = ({ seed, from, keys }, n) => {
  if (!hasSeeds({ from }) || n < from) return seed;
  const k = Math.floor((n - from) / BATCH),
    s = typeof keys === 'function' ? keys(k) : typeof keys === 'string' ? keys.split(' ')[k] : '';
  return typeof s === 'string' && SEED.test(s) ? s : undefined;
};
/** Adds one step to a book and tells what came of it. Steps that can't be: null. blank: the treats are gone, but no card comes of it. */
function act(b, C, step, blank) {
  if (step[0] === 'm') {
    const c = CARDS[parseInt(step.slice(1), 36)];
    if (!c || b.own[c.id] || b.shiny[c.id]) return null;
    if (!blank) b.own[c.id] = 1;
    b.spent += MAKE[c.r];
    return { made: c };
  }
  if (!OF[step]) return null;
  const seed = seedFor(C, b.chests);
  if (!seed) return null;
  const got = chest(b, seed, step).map(({ card: c, shiny }) => {
    if (blank) return { card: c, shiny, fresh: false, back: 0 };
    const box = shiny ? b.shiny : b.own,
      fresh = !box[c.id],
      back = fresh ? 0 : BACK[c.r] * (shiny ? 5 : 1);
    box[c.id] = (box[c.id] || 0) + 1;
    b.back += back;
    return { card: c, shiny, fresh, back };
  });
  b.spent += PRICE;
  b.chests++;
  b.dry = got.some(g => g.shiny) ? 0 : b.dry + 1;
  b.plain = got.some(g => g.card.r === 2) ? 0 : b.plain + 1;
  return { got };
}
export const stepsOf = log => log.match(/m[0-9a-z]{2}|[a-ln-z]/g) || [];
export const chestsIn = log => stepsOf(log).filter(s => OF[s]).length;
/** The whole collection from its log. `most`: treats that can have been earned; steps past that don't count. `blank`: tells for a step and its place whether nothing comes of it. */
export function bookOf({ seed, log, from, keys } = {}, most = Infinity, blank = () => false) {
  const C = { seed, from, keys };
  const b = empty();
  if (typeof seed !== 'string' || !SEED.test(seed) || typeof log !== 'string' || log.length > 60000) return b;
  let i = 0;
  for (const s of stepsOf(log)) {
    if (OF[s] && !seedFor(C, b.chests)) break;
    if (b.spent - b.back + (s[0] === 'm' ? MAKE[CARDS[parseInt(s.slice(1), 36)]?.r] || 0 : PRICE) > most) break;
    act(b, C, s, blank(s, i++));
  }
  return b;
}
export const makeStep = c => 'm' + c.i.toString(36).padStart(2, '0');
/** Opens or makes on top of a book, in place. C: the stored book, or just its seed. */
export const take = (b, C, step) => act(b, typeof C === 'string' ? { seed: C } : C, step);

const values = o => (o && typeof o === 'object' ? Object.values(o) : []),
  whole = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const three = v => Math.min(3, whole(v));
export const DAILY = 10,
  WEEK = 15;
const real = k => {
  const t = /^\d{4}-\d\d-\d\d$/.test(k) ? Date.parse(k) : NaN;
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === k;
}; // a day that exists, written the one way the game writes it
/** Treats earned: what was left of the three at the end of each level, more for dailies and full weeks, two per endless quilt and one per rush board. */
export function earned({ stars, daily, late, won, rushed }) {
  const days = Object.keys(daily && typeof daily === 'object' ? daily : {})
    .filter(real)
    .map(k => Date.parse(k) / 864e5)
    .sort((a, b) => a - b);
  let run = 0,
    weeks = 0;
  days.forEach((d, i) => {
    run = d === days[i - 1] + 1 ? run + 1 : 1;
    if (run % 7 === 0) weeks++;
  });
  return (
    FIRST +
    values(stars).reduce((s, v) => s + three(v), 0) +
    days.length * DAILY +
    weeks * WEEK +
    values(late).reduce((s, v) => s + three(v?.stars), 0) +
    whole(won) * 2 +
    whole(rushed)
  );
}
/** The favourite, as stored: a card's id, with "*" for its shiny one. */
export function favourite(fav, b) {
  const id = typeof fav === 'string' ? fav : '',
    shiny = id.endsWith('*'),
    c = CARDS.find(c => c.id === (shiny ? id.slice(0, -1) : id));
  return c && (shiny ? b.shiny : b.own)[c.id] ? id : '';
}
