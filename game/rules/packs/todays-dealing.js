// Opens a pack by today's rules. What somebody found is worked out again from here on every start, so the dice have to be thrown in just this order:
// all of them first, whether they are needed or not, and only then is anything decided.
import { dice, seedFor } from '../dice.js';
import { PACK_CONTENTS } from '../../data/pack-list.js';
import { putInBook } from './book.js';
import { pieceOfStep } from './pack-log.js';
import { PACK_PRICE, PACK_STARS, REPEAT_TREATS, starsFor } from './prices.js';
import { FIRST_OUTFIT_KIND, OUTFIT_SHARES, OUTFIT_WITHIN, RUNG } from './rarity.js';
import {
  FIFTH_CARD_ODDS,
  FOURTH_CARD_ODDS,
  GOLDEN_ODDS,
  GOLDEN_ONE_IN,
  LEGENDARY_WITHIN,
  OUTFIT_ONE_IN,
  filledRung,
  lineOfStep,
  stockOf,
} from './todays-packs.js';

const CARDS = 5;
/** Where a number from the dice falls on a table of odds. Left over is a rare. */
const rungFor = (odds, number) => {
  let rest = number;
  for (let rung = RUNG.FAMILY; rung > RUNG.RARE; rung--) {
    if (rest < odds[rung]) return rung;
    rest -= odds[rung];
  }
  return RUNG.RARE;
};

/** How rare each of the five cards is. throws: the dice for each card. */
function rungsOfCards({ throws, isGolden, isLegendaryDue }) {
  const rungs = throws.map(({ forRung }, i) => {
    if (isGolden) return Math.max(RUNG.FULL_ART, rungFor(GOLDEN_ODDS, forRung));
    if (i < 3) return RUNG.REGULAR;
    return rungFor(i < 4 ? FOURTH_CARD_ODDS : FIFTH_CARD_ODDS, forRung);
  });
  if (isLegendaryDue && !rungs.includes(RUNG.LEGENDARY)) rungs[rungs[3] <= rungs[4] ? 3 : 4] = RUNG.LEGENDARY;
  return rungs;
}

/** The outfit of a pack that has one: one of this pack that is missing, or else of another pack, or else a repeat. */
function pickOutfit(stock, book, number) {
  const missing = pieces => pieces.filter(piece => !book.own[piece.id]),
    here = stock.byRung[RUNG.OUTFIT],
    from = [missing(here), missing(stock.outfits), here, stock.outfits].find(pieces => pieces.length) || [],
    weights = from.map(
      piece => OUTFIT_SHARES[piece.kind - FIRST_OUTFIT_KIND] / from.filter(other => other.kind === piece.kind).length,
    );
  let rest = number * weights.reduce((a, b) => a + b, 0);
  const at = weights.findIndex(weight => (rest -= weight) < 0);
  return from[at < 0 ? from.length - 1 : at];
}

/** What the next pack holds: five cards and perhaps an outfit, the most special last. */
function dealPack(list, book, seed, line) {
  const stock = stockOf(list, line),
    roll = dice(`${seed}:now:${book.packs}`),
    isLegendaryDue = book.dull + 1 >= LEGENDARY_WITHIN && stock.byRung[RUNG.LEGENDARY].length > 0,
    isGolden = roll() < 1 / GOLDEN_ONE_IN && !isLegendaryDue,
    throws = Array.from({ length: CARDS }, () => ({ forRung: roll(), forPiece: roll() })),
    forOutfit = roll(),
    whichOutfit = roll();
  const inPack = new Set(),
    unused = rung => stock.byRung[rung].filter(piece => !inPack.has(piece.id));
  const pieces = rungsOfCards({ throws, isGolden, isLegendaryDue }).map((wanted, i) => {
    let rung = filledRung(stock, wanted),
      choice = unused(rung);
    while (!choice.length && rung > 0) choice = unused(--rung);
    // anything but a regular is one that is missing, as long as there are some
    const missing = wanted ? choice.filter(piece => !book.own[piece.id]) : choice,
      from = missing.length ? missing : choice,
      piece = from[Math.floor(throws[i].forPiece * from.length)];
    inPack.add(piece.id);
    return piece;
  });
  if (forOutfit < 1 / OUTFIT_ONE_IN || book.bare + 1 >= OUTFIT_WITHIN) {
    const outfit = pickOutfit(stock, book, whichOutfit);
    if (outfit) pieces.push(outfit);
  }
  return { isGolden, pieces: pieces.sort((a, b) => a.rung - b.rung) };
}

/** Does a step that opens a pack today ("j0", or "J0" with a free one). See takeStep in replay.js. treats: what there is to spend. */
export function openTodaysPack(book, terms, step, { isBlank, treats }) {
  const line = lineOfStep(step),
    isFree = step[0] === 'J';
  if (!PACK_CONTENTS[line]) return null;
  if (isFree ? book.free >= terms.free : treats < PACK_PRICE) return null;
  if (filledRung(stockOf(terms.list, line), RUNG.REGULAR) < 0) return null;
  const seed = seedFor(terms, book.packs);
  if (!seed) return null;
  const { isGolden, pieces } = dealPack(terms.list, book, seed, line),
    got = putInBook(book, pieces, { worth: piece => REPEAT_TREATS[piece.rung], most: PACK_PRICE, isBlank });
  if (isFree) book.free++;
  else book.spent += PACK_PRICE;
  book.stars += PACK_STARS;
  book.packs++;
  book.steps++;
  book.dull = pieces.some(piece => piece.rung === RUNG.LEGENDARY) ? 0 : book.dull + 1;
  book.bare = pieces.some(piece => piece.rung === RUNG.OUTFIT) ? 0 : book.bare + 1;
  return { got, golden: isGolden };
}

/** Takes a thing for stars ("k0a"). */
export function takeForStars(book, { list }, step) {
  const piece = pieceOfStep(list, step),
    price = piece && starsFor(piece);
  if (!price || book.own[piece.id] || book.stars < price) return null;
  book.stars -= price;
  book.own[piece.id] = 1;
  book.steps++;
  return { made: piece };
}
