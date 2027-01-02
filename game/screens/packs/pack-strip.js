// The layer with one pack up close: a strip with all packs side by side that a finger swipes, and what lies over it.
// Only the pack in front is built at once. The others are empty places until fillPlace() is called for them.
import { packFront, packFrontSmall } from '../../art.js';
import { cards } from '../../state/collection/collection.js';
import { PACK_LOOKS, SHELF, packTitle } from '../../rules/piece-catalog.js';
import { inkColor, app } from '../../ui/app-element.js';
import { fitText, titleStretches } from '../../ui/text-fit.js';
import { onResize } from '../../ui/window-size.js';
import { foundIn } from './pack-words.js';
import { closeUpLayer, keepSlabHeight, makeElement, shop } from './pack-shop-state.js';
import { treatsCounter } from './treats-counter.js';

/* ---------- the large picture of the pack a finger is on ---------- */

/** Half of the wait is over before the finger lifts. */
let touched = { pack: -1, isReady: false };
export function fetchFront(pack) {
  if (touched.pack === pack) return;
  const mine = (touched = { pack, isReady: false }),
    image = new Image();
  image.fetchPriority = 'high';
  image.src = packFront(PACK_LOOKS[pack].file);
  image.decode().then(
    () => {
      mine.isReady = true;
    },
    () => {
      if (touched === mine) touched = { pack: -1, isReady: false };
    },
  );
}
export const isFrontReady = pack => touched.pack === pack && touched.isReady;

/* ---------- html ---------- */

/** One pack. withLarge: with the large picture from the start. Otherwise the grid's stands there, and the address of the large one waits in data-src. */
function packHtml(pack, withLarge) {
  const { does, file } = PACK_LOOKS[pack],
    [large, small] = [packFront(file), packFrontSmall(file)],
    loading = withLarge ? 'fetchpriority="high"' : `fetchpriority="low" data-src="${large}"`,
    decoding = withLarge && isFrontReady(pack) ? 'sync' : 'async';
  return `<span class="fit"><span>${does}</span></span><img class="w" ${loading} decoding="${decoding}" width="640" height="1130" style="background:url(${small}) 0 0/100% 100%" src="${withLarge ? large : small}" alt="${packTitle(PACK_LOOKS[pack])}"><small class="tag">${foundIn(pack)}</small>`;
}

const GRID_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M1 1h6v10H1zM9 1h6v10H9zM17 1h6v10h-6zM1 13h6v10H1zM9 13h6v10H9zM17 13h6v10h-6z"/></svg>';
const arrow = (side, label, line, isOff) =>
  `<button class="arr ${side}" ${isOff ? 'disabled' : ''} aria-label="${label}"><svg viewBox="0 0 20 32" aria-hidden="true"><path d="${line}" fill="none" stroke="currentColor" stroke-width="6"/></svg></button>`;

/** The whole layer. place: which pack of the shelf is in front, -1: none yet, and the layer waits beside the screen. */
export function stripHtml(place, withLarge) {
  const packs = SHELF.map(
      (pack, i) =>
        `<div ${i === place ? 'class="now"' : ''} data-n="${pack}" style="--ink:${inkColor(PACK_LOOKS[pack].ink)}">${i === place ? packHtml(pack, withLarge) : ''}</div>`,
    ),
    dots = SHELF.map((_, i) => `<i class="${i === place ? 'on' : ''}"></i>`);
  return `<div class="pk-one ${place < 0 ? 'off' : ''}"><div class="side" tabindex="0" role="group" aria-label="Packs, swipe sideways">${packs.join('')}</div>${treatsCounter()}<button class="zoom" data-all>${GRID_ICON}All packs</button><span class="pips ${cards.free ? 'less' : ''}" aria-hidden="true">${dots.join('')}</span>${arrow('l', 'Pack before', 'M17 3L5 16l12 13', !place)}${arrow('r', 'Next pack', 'M3 3l12 13L3 29', place >= SHELF.length - 1)}</div>`;
}

/* ---------- building ---------- */

/** The strip on #packs, which is made when it isn't there yet. */
export function needStrip(screen, place = -1, withLarge = false) {
  let layer = closeUpLayer();
  if (!layer) {
    layer = makeElement(stripHtml(place, withLarge));
    layer.counts = shop.counts;
    keepSlabHeight(layer, '0px');
    screen.querySelector('.in').append(layer);
  }
  return layer.querySelector('.side');
}
/** Builds the pack at this place, if there is such a place and it is still empty. */
export function fillPlace(strip, place) {
  const box = strip.children[place];
  if (!box || box.firstChild) return;
  box.innerHTML = packHtml(SHELF[place]);
  fitText(box.firstChild);
}
/** The address of the large picture of a built pack, once: after that it is on its way. */
export function takeLargeAddress(image) {
  const { src } = image.dataset;
  delete image.dataset.src;
  return src;
}

/* ---------- sizes ---------- */

/** How high the middle of a picture lies in its box, and how wide it is laid out. */
export const middleOf = image => [image.offsetTop + image.offsetHeight / 2, image.offsetWidth];

let sizes = null;
onResize(() => {
  sizes = null;
});
/** What every pack up close has in common, measured once so that nothing is while a finger moves: { width, stretches, middle }. stretches: how wide the letters of each name get. */
export function measureStrip(strip, title) {
  const textSize = app.style.getPropertyValue('--tx');
  if (sizes?.textSize !== textSize)
    sizes = {
      textSize,
      width: strip.clientWidth,
      stretches: titleStretches(
        title,
        SHELF.map(pack => PACK_LOOKS[pack].name),
      ),
      middle: middleOf(strip.querySelector('.w')),
    };
  return sizes;
}
/** What was measured last, or null. */
export const knownSizes = () => sizes;
