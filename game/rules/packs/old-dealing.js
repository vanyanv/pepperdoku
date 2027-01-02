// NEVER CHANGE. How packs were opened until 2.32. Every pack from back then is worked out again by this on every start, and on the server. The order of the dice,
// the order of the checks and every number count: a single difference would swap cards players own. tests/golden-packs.mjs watches over it.
import { dice, seedFor } from '../dice.js';
import { putInBook } from './book.js';
import { OLD_PACKS, OLD_REPEAT_TREATS, OLD_STARS, TREATS_TO_MAKE, oldPackOf } from './old-pack-list.js';
import { pieceOfStep, placeText } from './pack-log.js';
import { FIRST_OUTFIT_KIND, KIND_NAMES, OUTFIT_SHARES, OUTFIT_WITHIN, isOutfitKind } from './rarity.js';

const LEGENDARY = 4, // a kind
  LAST_THINGS = 321; // how many of PIECES were out when the last old pack was sold. What came later was never in one, or old packs would be dealt anew
const shelves = new WeakMap(), // list of pieces -> old pack -> kind -> what there is
  worked = new WeakMap(); // list of pieces -> odds that were worked out
function shelvesOf(list) {
  let all = shelves.get(list);
  if (!all) {
    all = OLD_PACKS.map(() => KIND_NAMES.map(() => []));
    for (const piece of list.slice(0, LAST_THINGS)) all[piece.first]?.[piece.kind]?.push(piece);
    shelves.set(list, all);
  }
  return all;
}

/** The chance of every kind in each slot of an old pack, with the outfits shared out. first: by the odds it came out with. */
export function oldOdds(list, number, first) {
  let known = worked.get(list);
  if (!known) worked.set(list, (known = {}));
  const pack = OLD_PACKS[number],
    slots = first && Array.isArray(pack.was) ? pack.was : pack.slots;
  return (known[number + (first ? 'first' : '')] ??= shareOut(list, number, slots));
}
function shareOut(list, number, slots) {
  const { low } = OLD_PACKS[number],
    shelf = shelvesOf(list)[number],
    shares = OUTFIT_SHARES.map((share, i) => (shelf[FIRST_OUTFIT_KIND + i].length ? share : 0)),
    all = shares.reduce((a, b) => a + b, 0);
  return slots.map(slot => {
    const odds = KIND_NAMES.map((_, kind) => (shelf[kind].length ? slot[kind] || 0 : 0));
    if (all)
      shares.forEach((share, i) => {
        odds[FIRST_OUTFIT_KIND + i] = ((slot.outfit || 0) * share) / all;
      });
    odds[low] = 0;
    odds[low] = 1 - odds.reduce((a, b) => a + b, 0);
    return odds;
  });
}

/** The plainest of five cards, the first one of several. */
const plainest = cards =>
  cards.reduce((least, card) => (OLD_REPEAT_TREATS[card.kind] < OLD_REPEAT_TREATS[least.kind] ? card : least));
const kindFor = (odds, low, number) => {
  let rest = number;
  for (let kind = KIND_NAMES.length - 1; kind >= 0; kind--) {
    if (kind === low) continue;
    if (rest < odds[kind]) return kind;
    rest -= odds[kind];
  }
  return low;
};

/** What an old pack held: five things, the most special last. Only regulars may come twice while others of their kind are missing. */
function dealOldPack(list, book, seed, number, first) {
  const pack = OLD_PACKS[number],
    shelf = shelvesOf(list)[number],
    roll = dice(`${seed}:pack:${book.packs}`),
    inPack = new Set(),
    isMissing = piece => !book.own[piece.id];
  const cards = oldOdds(list, number, first).map(odds => {
    const kind = kindFor(odds, pack.low, roll());
    return { kind, at: roll() };
  });
  if (!pack.low && cards.every(card => !card.kind)) cards[4].kind = 1; // a rare one, or better, in every pack that has regulars
  if (pack.by && book.dry[number] + 1 >= pack.by && !cards.some(card => card.kind === LEGENDARY))
    plainest(cards).kind = LEGENDARY;
  const isOutfitDue = pack.was && !first && book.bare + 1 >= OUTFIT_WITHIN;
  if (isOutfitDue && !cards.some(card => isOutfitKind(card.kind) && shelf[card.kind].some(isMissing))) {
    // this comes last, so the dice before it fall as they always did
    const shares = OUTFIT_SHARES.map((share, i) => (shelf[FIRST_OUTFIT_KIND + i].some(isMissing) ? share : 0));
    let rest = roll() * shares.reduce((a, b) => a + b, 0);
    const at = shares.findIndex(share => (rest -= share) < 0);
    if (at >= 0) plainest(cards).kind = FIRST_OUTFIT_KIND + at; // who has all of this pack's outfits keeps it for another pack
  }
  return cards
    .map(({ kind, at }) => {
      const all = shelf[kind],
        fresh = kind ? all.filter(piece => isMissing(piece) && !inPack.has(piece.id)) : all,
        from = fresh.length ? fresh : all,
        piece = from[Math.floor(at * from.length)];
      inPack.add(piece.id);
      return piece;
    })
    .sort((a, b) => OLD_REPEAT_TREATS[a.kind] - OLD_REPEAT_TREATS[b.kind]);
}

/** Does a step that opened a pack until 2.32: a single letter. See takeStep in replay.js. */
export function openOldPack(book, terms, step, { isBlank, treats }) {
  const number = oldPackOf(step),
    pack = OLD_PACKS[number],
    first = step.toLowerCase() < 'n', // a letter from the front of the alphabet: the odds the pack came out with
    isFree = step < 'a'; // a capital
  if (!pack || (!first && !pack.was)) return null;
  if (!shelvesOf(terms.list)[number][pack.low].length) return null;
  if (isFree ? pack.price > 15 || book.free >= terms.free : treats < pack.price) return null;
  const seed = seedFor(terms, book.packs);
  if (!seed) return null;
  const pieces = dealOldPack(terms.list, book, seed, number, first),
    got = putInBook(book, pieces, { worth: piece => OLD_REPEAT_TREATS[piece.kind], most: pack.price, isBlank }),
    hasLegendary = pieces.some(piece => piece.kind === LEGENDARY);
  if (isFree) book.free++;
  else book.spent += pack.price;
  book.stars += pack.stars;
  book.packs++;
  book.steps++;
  book.dry[number] = hasLegendary ? 0 : book.dry[number] + 1;
  book.bare = pieces.some(piece => isOutfitKind(piece.kind)) ? 0 : book.bare + 1;
  book.dull = hasLegendary ? 0 : book.dull + 1;
  return { got };
}
/** Does a step that made a card from treats ("+0a") or took something for stars ("*0a") until 2.32. */
export function makeOldPiece(book, { list }, step, { treats }) {
  const piece = pieceOfStep(list, step),
    withTreats = step[0] === '+',
    price = piece && (withTreats ? TREATS_TO_MAKE : OLD_STARS)[piece.kind];
  if (!price || book.own[piece.id] || (withTreats ? treats : book.stars) < price) return null;
  if (withTreats) book.spent += price;
  else book.stars -= price;
  book.own[piece.id] = 1;
  book.steps++;
  return { made: piece };
}

/** The old steps as they were written. Only tests still write them. */
export const oldPackStep = (id, free) => {
    const number = OLD_PACKS.findIndex(pack => pack.id === id),
      letter = String.fromCharCode(97 + (OLD_PACKS[number].was ? 25 - number : number));
    return free ? letter.toUpperCase() : letter;
  },
  makingStep = (list, piece) => '+' + placeText(list, piece),
  oldStarStep = (list, piece) => '*' + placeText(list, piece);
