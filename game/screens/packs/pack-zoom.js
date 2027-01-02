// The way from the grid to one pack up close and back. The color of the tapped pack grows over the grid, and the pack with it; going back, both shrink to their place.
// Only transforms and opacity move, each in a layer of its own, so the page has nothing to do between the first picture and the last. The outfits do the same (wardrobe).
// The screen changes at once, and the movement goes over it. All of it is read before anything is written.
import { PACK_LOOKS } from '../../rules/piece-catalog.js';
import { inkColor } from '../../ui/app-element.js';
import { calm } from '../../ui/display-mode.js';
import { openScreen } from '../../ui/open-screen.js';
import { holdTaps } from '../../ui/taps.js';
import { holdFrame } from './opening-iframe.js';
import { closeUpLayer, inQuiet, shop } from './pack-shop-state.js';
import { knownSizes, middleOf } from './pack-strip.js';

const ZOOM = {
  duration: 260,
  delay: -16, // the first picture has moved already
  easing: 'cubic-bezier(.3,.7,.1,1)',
  fill: 'both',
};
/** For what fades: at an even speed. */
const FADE = { duration: ZOOM.duration, delay: ZOOM.delay };
const OVER_AT_LATEST = 600,
  NO_TAPS_MS = 180;
/** How the large pack lies. The same as .side .w in pack-close-up.css. */
const LARGE = 'translateX(-50%) translate(0,0) scale(1) rotate(-5deg)';

/* ---------- is anything moving? ---------- */

let still = Promise.resolve(),
  moving = null;
/** Goes on when nothing zooms. Until then nothing is fetched, built or drawn ahead. */
export const whenStill = () => still;
export const isZooming = () => !!moving;
/** Gives the function that says it is over. */
function beginZoom() {
  const mine = (moving = {});
  let isOver;
  still = new Promise(done => {
    isOver = () => {
      if (moving === mine) moving = null;
      done();
    };
  });
  setTimeout(isOver, OVER_AT_LATEST);
  holdFrame();
  return isOver;
}

/** What is left to do after a zoom, at the latest when the next one begins. */
let cleanUp = null;
function cleanUpNow() {
  const work = cleanUp;
  cleanUp = null;
  work?.();
}
function afterZoom(animation, isOver, work) {
  cleanUp = work;
  animation.onfinish = () => {
    isOver();
    inQuiet(() => {
      if (cleanUp === work) cleanUpNow();
    });
  };
}

/* ---------- where things are ---------- */

/** Where a pack lies in the grid. */
function placeInGrid(button) {
  const picture = button.querySelector('img');
  return {
    tile: button.getBoundingClientRect(),
    picture: picture.getBoundingClientRect(),
    width: picture.offsetWidth, // as laid out, before it was turned
    box: button.closest('.pick').getBoundingClientRect(),
  };
}
/** The large pack moved and shrunk to its picture in the grid. middle, width: of the large one, see middleOf(). */
const asInGrid = ({ picture, width: small, box }, [middle, width]) =>
  `translateX(-50%) translate(${picture.left + picture.width / 2 - box.left - box.width / 2}px,${picture.top + picture.height / 2 - box.top - middle}px) scale(${small / width}) rotate(-3deg)`;
/** A block of the pack's color over the whole grid, and the transform with which it lies on the one tile. */
function colorBlock({ tile, box }, pack) {
  const block = document.createElement('i');
  block.className = 'inkb';
  block.style.cssText = `background:${inkColor(PACK_LOOKS[pack].ink)};height:${box.height}px`;
  return [
    block,
    `translate(${tile.left - box.left}px,${tile.top - box.top}px) scale(${tile.width / box.width},${tile.height / box.height})`,
  ];
}

/* ---------- in and out ---------- */

/** From the grid to the pack of this button. */
export function zoomIn(button) {
  cleanUpNow();
  const pack = +button.dataset.p,
    place = placeInGrid(button),
    grid = button.closest('.pk-all'),
    isOver = beginZoom(),
    screen = openScreen('packs', pack);
  if (calm.matches || !screen?.querySelector) {
    isOver();
    grid.classList.add('off');
    return;
  }
  holdTaps(NO_TAPS_MS);
  const closeUp = closeUpLayer(),
    front = closeUp.querySelector('.now'),
    picture = front.querySelector('.w'),
    [block, onTile] = colorBlock(place, pack);
  button.classList.remove('down');
  grid.classList.add('ghost');
  closeUp.classList.add('bare');
  closeUp.before(block);
  const growing = [
    picture.animate([{ transform: asInGrid(place, knownSizes().middle) }, { transform: LARGE }], ZOOM),
    block.animate([{ transform: onTile }, { transform: 'none' }], ZOOM),
  ];
  for (const element of [...front.querySelectorAll('.fit,.tag'), ...closeUp.querySelectorAll('.pips,.zoom')])
    element.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], FADE);
  // the packs hide the rest by now
  afterZoom(growing[1], isOver, () => {
    growing.forEach(animation => animation.cancel());
    closeUp.classList.remove('bare');
    grid.classList.replace('ghost', 'off');
    block.remove();
  });
}

/** From the pack that is up close to its place in the grid. */
export function zoomOut() {
  cleanUpNow();
  const { pack } = shop,
    closeUp = closeUpLayer(),
    strip = closeUp.querySelector('.side'),
    front = strip.querySelector('.now'),
    picture = front?.querySelector('.w'),
    { rotate, translate } = picture ? getComputedStyle(picture) : {}, // it hangs by a thread, and goes on from wherever it is
    middle = picture && (knownSizes()?.middle || middleOf(picture)),
    isOver = beginZoom(),
    button = openScreen('packs').querySelector(`[data-p="${pack}"]`),
    grid = button.closest('.pick');
  button.focus({ preventScroll: true });
  if (grid.scrollHeight > grid.clientHeight) button.scrollIntoView({ block: 'nearest' });
  if (!front || calm.matches) {
    isOver();
    closeUp.classList.add('off');
    return;
  }
  holdTaps(NO_TAPS_MS);
  const place = placeInGrid(button),
    [block, onTile] = colorBlock(place, pack);
  closeUp.classList.add('bare', 'ghost');
  strip.before(block);
  const shrinking = [
    picture.animate(
      [
        { transform: LARGE, rotate, translate },
        { transform: asInGrid(place, middle), rotate: '0deg', translate: '0 0' },
      ],
      ZOOM,
    ),
    block.animate([{ transform: 'none' }, { transform: onTile }], ZOOM),
    closeUp.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { ...FADE, fill: 'both' }),
  ];
  afterZoom(shrinking[2], isOver, () => {
    closeUp.classList.add('off');
    closeUp.classList.remove('bare', 'ghost');
    block.remove();
    front.classList.remove('now');
    shrinking.forEach(animation => animation.cancel());
  });
}
