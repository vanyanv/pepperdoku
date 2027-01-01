// NEVER CHANGE. The chests of three cards, from before there were packs. Nobody can open one any more, but what players found in them still counts, and is
// worked out again from here on every start. No page or browser in here, because the server runs the same file to work out other players' card books.
//
// A collection is never stored as a list of cards. It is a seed and a log of what was done: "x" or "c" opens a chest
// (Christmas or Classic), "m" and two characters makes one card. The seed and the place in the log decide what a chest
// holds, so the same log gives the same cards on every phone, and a changed save can't add a card that was never found.
// On the website the seeds come from the server, one for every ten chests: chest number `from` is the first one with a seed
// from `keys`. The chests before it, and every chest of a game without a server, use the book's own seed.
// Treats aren't stored either: they follow from the levels, dailies, quilts and rushes already in the save.
import { dice, hasServerSeeds, seedFor, SEED } from './dice.js';
import { WELCOME_TREATS, isDayKey } from './packs/treats.js';

export { SEED, PACKS_PER_SEED as BATCH, hasServerSeeds as hasSeeds, newSeed } from './dice.js'; // temporary: import them from dice.js

export const EDITIONS = [
  { id: 'x', name: 'Christmas', from: '2026-12-01', to: '2027-01-06' },
  { id: 'c', name: 'Classic' },
];
/** What a chest cost in treats, and making a card, by rarity: regular, rare, legendary. */
export const PRICE = 15,
  MAKE = [8, 20, 45];
/** Treats a repeat gave back, by rarity. */
const BACK = [1, 3, 8];
/** At the latest, every 10th chest has a shiny one and every 12th a legendary one. */
export const SHINY_BY = 10,
  LEGEND_BY = 12;
/** The chance of each rarity, and of a shiny one. */
const ODDS = [0.7, 0.25, 0.05],
  SHINY = 0.05;
const RARE = 1,
  LEGENDARY = 2; // places in the lists above
/** No log of chests is longer. */
export const LONGEST_CHEST_LOG = 60000;

// Every card is one of the game's own Pepper loops in front of a still scene (cards/<id>.webp).
// x, w: left and width, b: bottom, all in % of the scene. flip: she faces the other way.
// An edition that is out never changes, or chests opened long ago would hold other cards.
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
CARDS.forEach((card, i) => {
  card.i = i;
  card.n = CARDS.filter((other, j) => other.ed === card.ed && j <= i).length;
});
/** Edition -> rarity -> cards */
const byEdition = {};
for (const card of CARDS) (byEdition[card.ed] ??= [[], [], []])[card.r].push(card);
export const setOf = edition => CARDS.filter(card => card.ed === edition);
/** Which chest was on sale on a day ("2026-12-24"). */
export const onSale = day => (EDITIONS.find(e => e.from && day >= e.from && day <= e.to) || EDITIONS.at(-1)).id;

/** dry: chests since a shiny one. plain: since a legendary one. */
const emptyBook = () => ({ own: {}, shiny: {}, spent: 0, back: 0, chests: 0, dry: 0, plain: 0 });
/** What the next chest holds: three cards, the most special last. An edition's chest has one card of its own and two Classics. */
function openChest(book, seed, edition) {
  const roll = dice(`${seed}:${book.chests}`),
    got = [0, 1, 2].map(k => {
      const set = byEdition[k === 2 ? edition : 'c'],
        number = roll(),
        rarity = number < ODDS[LEGENDARY] ? LEGENDARY : number < ODDS[LEGENDARY] + ODDS[RARE] ? RARE : 0;
      return { set, rarity, at: roll(), shiny: roll() < SHINY };
    }),
    last = got[2];
  if (!book.chests) last.rarity = Math.max(RARE, last.rarity); // the first chest always has something special
  if (book.plain + 1 >= LEGEND_BY && !got.some(g => g.rarity === LEGENDARY)) last.rarity = LEGENDARY;
  if (book.dry + 1 >= SHINY_BY && !got.some(g => g.shiny)) last.shiny = true;
  return got
    .map(({ set, rarity, at, shiny }) => ({ card: set[rarity][Math.floor(at * set[rarity].length)], shiny }))
    .sort((a, b) => a.shiny - b.shiny || a.card.r - b.card.r);
}
const cardOfStep = step => CARDS[parseInt(step.slice(1), 36)];
function makeCard(book, step, isBlank) {
  const card = cardOfStep(step);
  if (!card || book.own[card.id] || book.shiny[card.id]) return null;
  if (!isBlank) book.own[card.id] = 1;
  book.spent += MAKE[card.r];
  return { made: card };
}
/** Adds one step to a book and tells what came of it. Steps that can't be: null. isBlank: the treats are gone, but no card comes of it. */
function takeStep(book, terms, step, isBlank) {
  if (step[0] === 'm') return makeCard(book, step, isBlank);
  if (!byEdition[step]) return null;
  const seed = seedFor(terms, book.chests);
  if (!seed) return null;
  const got = openChest(book, seed, step).map(({ card, shiny }) => {
    if (isBlank) return { card, shiny, fresh: false, back: 0 };
    const box = shiny ? book.shiny : book.own,
      fresh = !box[card.id],
      back = fresh ? 0 : BACK[card.r] * (shiny ? 5 : 1);
    box[card.id] = (box[card.id] || 0) + 1;
    book.back += back;
    return { card, shiny, fresh, back };
  });
  book.spent += PRICE;
  book.chests++;
  book.dry = got.some(g => g.shiny) ? 0 : book.dry + 1;
  book.plain = got.some(g => g.card.r === LEGENDARY) ? 0 : book.plain + 1;
  return { got };
}
/** The steps of a log, as a list of texts. */
export const stepsOf = log => log.match(/m[0-9a-z]{2}|[a-ln-z]/g) || [];
/** How many chests a log opens. */
export const chestsIn = log => stepsOf(log).filter(step => byEdition[step]).length;
/** The whole collection from its log. most: treats that can have been earned; steps past that don't count. blank: tells for a step and its place whether nothing comes of it. */
export function bookOf({ seed, log, from, keys } = {}, most = Infinity, blank = () => false) {
  const terms = { seed, from, keys },
    book = emptyBook();
  if (typeof seed !== 'string' || !SEED.test(seed) || typeof log !== 'string' || log.length > LONGEST_CHEST_LOG)
    return book;
  let i = 0;
  for (const step of stepsOf(log)) {
    if (byEdition[step] && !seedFor(terms, book.chests)) break;
    const price = step[0] === 'm' ? MAKE[cardOfStep(step)?.r] || 0 : PRICE;
    if (book.spent - book.back + price > most) break;
    takeStep(book, terms, step, blank(step, i++));
  }
  return book;
}
/** The step that made a card. Only tests still write it. */
export const makeStep = card => 'm' + card.i.toString(36).padStart(2, '0');
/** Opens or makes on top of a book, in place. terms: the stored book, or just its seed. */
export const take = (book, terms, step) => takeStep(book, typeof terms === 'string' ? { seed: terms } : terms, step);

/* ---------- treats from before there was a jar (packs/treats.js) ---------- */
export const DAILY = 10,
  WEEK = 15;
const valuesOf = object => (object && typeof object === 'object' ? Object.values(object) : []),
  whole = value => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0),
  upToThree = value => Math.min(3, whole(value));
const fullWeeks = days => {
  let run = 0,
    weeks = 0;
  days.forEach((day, i) => {
    run = day === days[i - 1] + 1 ? run + 1 : 1;
    if (run % 7 === 0) weeks++;
  });
  return weeks;
};
/** Treats earned: what was left of the three at the end of each level, more for dailies and full weeks, two per endless quilt and one per rush board. */
export function earned({ stars, daily, late, won, rushed }) {
  const days = Object.keys(daily && typeof daily === 'object' ? daily : {})
    .filter(isDayKey)
    .map(key => Date.parse(key) / 864e5)
    .sort((a, b) => a - b);
  return (
    WELCOME_TREATS +
    valuesOf(stars).reduce((sum, left) => sum + upToThree(left), 0) +
    days.length * DAILY +
    fullWeeks(days) * WEEK +
    valuesOf(late).reduce((sum, day) => sum + upToThree(day?.stars), 0) +
    whole(won) * 2 +
    whole(rushed)
  );
}
/** The favorite, as stored: a card's id, with "*" for its shiny one. Empty when the book doesn't have it. */
export function favourite(stored, book) {
  const text = typeof stored === 'string' ? stored : '',
    shiny = text.endsWith('*'),
    id = shiny ? text.slice(0, -1) : text,
    card = CARDS.find(c => c.id === id);
  return card && (shiny ? book.shiny : book.own)[card.id] ? text : '';
}
