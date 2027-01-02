// Gets the next opening ready while nothing else is going on: the frame first, then the pictures of the cards that will be in the pack. So a tap opens it at once.
// A pack is dealt from a seed, so what it will hold is known. This only fetches pictures; what the player gets is worked out by cards.open().
import { E } from '../../state/game.js';
import { cards } from '../../state/collection/collection.js';
import { bookOf } from '../../rules/old-chests.js';
import { copyOfBook, emptyBook } from '../../rules/packs/book.js';
import { packSteps } from '../../rules/packs/pack-log.js';
import { PACKS } from '../../rules/packs/prices.js';
import { takeStep } from '../../rules/packs/replay.js';
import { openStep } from '../../rules/packs/todays-packs.js';
import { LIST } from '../../rules/piece-catalog.js';
import { currentScreen } from '../../ui/current-screen.js';
import {
  dropFrame,
  frameSize,
  isFrameOff,
  isFrameReady,
  loadFrame,
  pieceForFrame,
  tellFrame,
} from './opening-iframe.js';
import { inQuiet, shop } from './pack-shop-state.js';
import { whenStill } from './pack-zoom.js';

const QUIET_AFTER = 350, // after the last move on the screen
  LONG_LOG = 200, // characters, about a hundred packs
  SLICE_MS = 4,
  SLICE_PAUSE = 24;
/** Screens where the next thing may be opening a pack. Treats, stars and a single card only keep the frame. */
const OPENS_PACKS = new Set(['packs', 'haul']);

let timer = 0,
  warmFor = ''; // the pack and cards the frame got last

/** A while after the last move, or with the five cards on the screen: first the frame, then the pictures of the next pack. */
export function prepareSoon(pack, after = QUIET_AFTER) {
  clearTimeout(timer);
  timer = setTimeout(() => inQuiet(() => prepare(pack)), after);
}
function prepare(pack) {
  if (!OPENS_PACKS.has(currentScreen.id) || !cards.can(pack)) return;
  const isGrid = currentScreen.id === 'packs' && !shop.isCloseUp;
  if (isFrameOff()) loadFrame();
  else if (isFrameReady() && !isGrid) warm(pack); // from the grid a pack has to grow with nothing else to do
}
/** The pack is opened now, or nobody is near the shop any more. */
export function stopPreparing() {
  clearTimeout(timer);
  warmFor = '';
}
export function leaveFrame() {
  stopPreparing();
  dropFrame();
}

/** Tells the frame to fetch what the next pack holds. */
let lastAsked = 0;
async function warm(pack) {
  if (navigator.connection?.saveData) return;
  const mine = ++lastAsked,
    pieces = await nextPieces(pack, () => mine === lastAsked);
  if (!pieces || mine !== lastAsked || shop.opening || !isFrameReady() || !OPENS_PACKS.has(currentScreen.id)) return;
  const key = pack + pieces.map(piece => piece.id).join();
  if (key === warmFor) return;
  warmFor = key;
  setTimeout(() => {
    if (warmFor === key && isFrameReady() && !shop.opening)
      tellFrame({ do: 'warm', p: pack, cards: pieces.map(pieceForFrame), ...frameSize() });
  }, SLICE_PAUSE);
}

/* ---------- what the next pack holds ---------- */

/** What is worked out of the log so far, until the log changes. */
let played = { key: '', book: null };
/**
 * The same as cards.peek(), a few milliseconds at a time. It plays the whole log again, and somebody with hundreds of packs waited for that.
 * isWanted: asked after each pause. Gives [{ id, outfit }], or null when the pack can't be opened or nobody wants to know any more.
 */
async function nextPieces(pack, isWanted) {
  const { seed, keys, log } = E.S.packs;
  if (log.length < LONG_LOG) return cards.peek(pack);
  const can = cards.can(pack);
  if (!can) return null;
  const key = [seed, keys, log, E.S.cards.log].join('|'),
    // whether it can be paid was asked above
    terms = { list: LIST, seed, from: seed ? -1 : 0, keys, free: Infinity, most: Infinity };
  if (played.key !== key) {
    const book = await playLog(log, terms, isWanted);
    if (!book) return null;
    played = { key, book };
  }
  const result = takeStep(copyOfBook(played.book), terms, openStep(PACKS[pack].id, can === 'free'));
  return result ? result.got.map(({ item }) => ({ id: item.id, outfit: item.outfit })) : null;
}
async function playLog(log, terms, isWanted) {
  const old = bookOf(E.S.cards),
    book = emptyBook([...Object.keys(old.own), ...Object.keys(old.shiny)]);
  let since = performance.now();
  for (const step of packSteps(log)) {
    if (!takeStep(book, terms, step)) break;
    if (performance.now() - since <= SLICE_MS) continue;
    await new Promise(done => setTimeout(() => inQuiet(done), SLICE_PAUSE));
    await whenStill();
    if (!isWanted()) return null;
    since = performance.now();
  }
  return book;
}
