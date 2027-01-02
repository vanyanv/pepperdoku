// The frame in which a pack is opened: opening/index.html, a page of its own. Here it is loaded, spoken to and taken away again.
//
// It hears { do: 'warm' | 'size' | 'open' | 'fit' | 'stop' | 'free' | 'hold', ... } and says { pack: 'ready' | 'plain' | 'playing' | 'opened' }, see opening.js.
// What its words lead to is in open-pack.js.
import { cardFilm, cardSong, outfitPepper } from '../../art.js';
import { DAY_INKS, OPENING_INKS } from '../../data/inks.js';
import { $ } from '../../lib/dom.js';
import { FIRST_OUTFIT_KIND } from '../../rules/packs/rarity.js';
import { PACK_LOOKS, pieceById } from '../../rules/piece-catalog.js';
import { palmPicture, rarityName } from '../../parts/card/card-face.js';
import { isMovie } from '../../parts/card/card-films.js';
import { lendCardToOpening } from '../../parts/card/live-card.js';
import { inkColor, app } from '../../ui/app-element.js';
import { onResize } from '../../ui/window-size.js';
import { shop } from './pack-shop-state.js';

const REMOVE_AFTER = 60, // so that it can still give back the graphics memory
  HOLD_EVERY = 80;

/** off, coming, ready, or plain when this phone can't draw it. */
let state = 'off',
  frame = null;
export const isFrameOff = () => state === 'off',
  isFrameReady = () => state === 'ready',
  cannotDraw = () => state === 'plain';

/** In braces: Safari takes a last call in place of its caller, and then the message seems to come from the frame itself. */
export function tellFrame(message) {
  frame?.contentWindow?.postMessage(message, location.origin);
}
/** Loads the frame, which then gets its shaders ready. Nothing happens when it is there or can't draw. */
export function loadFrame() {
  if (frame || cannotDraw()) return;
  state = 'coming';
  lendCardToOpening(); // it draws the cards with the game's own chip
  frame = Object.assign(document.createElement('iframe'), {
    className: 'openf',
    title: 'Opening your pack',
    src: 'screens/packs/opening/index.html',
  });
  $('#open').className = 'scr';
  $('#open').replaceChildren(frame);
}
/** Takes the frame away, and gives the graphics memory back. */
export function dropFrame() {
  if (!frame) return;
  tellFrame({ do: 'free' });
  const old = frame;
  frame = null;
  if (!cannotDraw()) state = 'off';
  setTimeout(() => old.remove(), REMOVE_AFTER);
}
export const focusFrame = () => frame?.focus();

/**
 * Calls handlers.ready(), plain(), playing() or opened() when the frame says so.
 * plain: it can't draw. It is gone by then and never comes back before the game is loaded again.
 */
export function onFrameWords(handlers) {
  addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== location.origin) return;
    const word = event.data?.pack;
    if (word === 'ready') state = 'ready';
    if (word === 'plain') {
      state = 'plain';
      frame.remove();
      frame = null;
    }
    if (Object.hasOwn(handlers, word)) handlers[word]();
  });
}

let heldAt = 0;
/** Something moves on the page: the frame waits with its work until it is still again. */
export function holdFrame(event) {
  const isHovering = event?.type === 'pointermove' && !event.buttons;
  if (state === 'off' || state === 'plain' || shop.opening || isHovering) return;
  const now = performance.now();
  if (now - heldAt <= HOLD_EVERY) return;
  heldAt = now;
  tellFrame({ do: 'hold' });
}

/* ---------- sizes: the frame has none of its own while nobody sees it ---------- */

const insets = {};
/** How high something like the notch is, in pixels. name: a custom property of css. */
function insetOf(name) {
  if (name in insets) return insets[name];
  const ruler = document.createElement('i');
  ruler.style.cssText = `position:absolute;height:var(${name})`;
  app.append(ruler);
  insets[name] = ruler.offsetHeight;
  ruler.remove();
  return insets[name];
}
onResize(() => {
  for (const name in insets) delete insets[name];
});
/** The space at the top and the bottom that the phone covers, and how large the player reads. */
export const frameInsets = () => ({
  st: insetOf('--st'),
  sb: insetOf('--sb'),
  tx: +app.style.getPropertyValue('--tx') || 1,
});
/** The same, and how large the frame will be. */
export const frameSize = () => ({ w: app.clientWidth, h: app.clientHeight, ...frameInsets() });

/* ---------- what it has to know ---------- */

const fullAddress = path => new URL(path, document.baseURI).href;
const { tomato, cobalt, marigold, pink, leaf } = DAY_INKS,
  RAY_INKS = { tomato, cobalt, marigold, pink, leaf };
/** Everything the frame has to know about a thing in a pack. */
export function pieceForFrame({ id }) {
  const piece = pieceById(id),
    { name, rung } = piece;
  if (piece.outfit)
    return {
      id: 'f_' + id,
      name,
      face: fullAddress(palmPicture(piece)),
      r: 7, // says "outfit" in there
      o: piece.kind - FIRST_OUTFIT_KIND,
      rung,
      kind: rarityName(piece),
      world: piece.world,
      glow: piece.glow,
      f: fullAddress(outfitPepper(id)),
      ray: RAY_INKS[piece.ink] || cobalt,
    };
  const hasFilm = piece.art === 'v';
  return {
    id,
    name,
    face: fullAddress(palmPicture(piece)),
    r: piece.kind,
    rung,
    kind: rarityName(piece),
    film: hasFilm ? fullAddress(cardFilm(id)) : '',
    heard: isMovie(piece) ? fullAddress(cardSong(id)) : '',
  };
}

/** Sky and violet are deeper while a pack is opened. */
const DEEP_INKS = { sky: OPENING_INKS.sky, violet: OPENING_INKS.violet };
/** What is seen behind the frame, before it has drawn anything. */
export function colorOpeningScreen(pack) {
  const { ink } = PACK_LOOKS[pack];
  $('#open').style.setProperty('--ink', DEEP_INKS[ink] || inkColor(ink));
}
