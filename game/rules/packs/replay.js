// Works out from a log what somebody owns. Nothing else is stored: a seed and a log give the same things on every phone and on the server, and a changed save
// can't add a card that was never found. What the steps look like is in pack-log.js. One log mixes old and new steps, and one book runs through both.
import { emptyBook } from './book.js';
import { makeOldPiece, openOldPack } from './old-dealing.js';
import { OLD_PACKS, oldPackOf } from './old-pack-list.js';
import { packSteps, pieceOfStep } from './pack-log.js';
import { openTodaysPack, takeForStars } from './todays-dealing.js';
import { packOfTodaysStep } from './todays-packs.js';

/** The number of the pack a step opens, by the old rules or today's. -1: none. */
export const packOfStep = step => {
  if (/^j/i.test(step) && step.length === 2) return packOfTodaysStep(step);
  const number = oldPackOf(step);
  return OLD_PACKS[number] ? number : -1;
};

function takeGift(book, { list }, step) {
  const given = pieceOfStep(list, step);
  if (!given) return null;
  const fresh = !book.own[given.id];
  book.own[given.id] = (book.own[given.id] || 0) + 1;
  book.steps++;
  return { given, fresh };
}

/**
 * Takes one step on top of a book, in place, and tells what came of it, or null when it can't be:
 * { got: [{ item, fresh, back }], golden }, { made: piece } or { given: piece, fresh }.
 * terms: { list, seed, from, keys, most, free }. list: every piece, in order. seed, from, keys: see seedFor in dice.js. most: the treats there are to spend, ever.
 * free: the free packs. isBlank: the step counts, but nothing comes of it.
 */
export function takeStep(book, terms, step, isBlank) {
  const how = { isBlank, treats: terms.most - book.spent + book.back };
  switch (step[0]) {
    case '=':
      return takeGift(book, terms, step);
    case 'j':
    case 'J':
      return openTodaysPack(book, terms, step, how);
    case 'k':
      return takeForStars(book, terms, step);
    default:
      return step.length === 3 ? makeOldPiece(book, terms, step, how) : openOldPack(book, terms, step, how);
  }
}

/**
 * The whole book from its log. It ends at the first step that can't be.
 * had: the ids of cards from the old chests, which count as found. blank: tells for a step and its place whether nothing comes of it. The rest: see takeStep.
 */
export function replayLog({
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
  const book = emptyBook(had),
    terms = { list, seed, from, keys, most, free };
  let i = 0;
  for (const step of packSteps(log)) if (!takeStep(book, terms, step, blank(step, i++))) break;
  return book;
}
