// The way from the grid to an outfit and back: the ink of the tapped outfit grows over the grid and Pepper grows with it. Going back, both shrink to her place.
// Only transforms and opacity move, each in a layer of its own, so the page has nothing to do between the first picture and the last, at 60 or at 120 pictures a second.
import { $ } from '../../lib/dom.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { inkColor } from '../../ui/app-element.js';
import { afterPaint } from '../../ui/after-paint.js';
import { openScreen } from '../../ui/open-screen.js';
import { calm } from '../../ui/display-mode.js';
import { holdTaps } from '../../ui/taps.js';
import { currentScreen } from '../../ui/current-screen.js';
import { moves } from '../../ui/motion-slot.js';
import { pageInkOf } from './outfit-order.js';
import { stopPosterLight } from './poster-life.js';

const ZOOM = { duration: 260, delay: -16, easing: 'cubic-bezier(.3,.7,.1,1)', fill: 'both' },
  LONGEST = 700, // milliseconds. By then it counts as over, whatever happened
  QUIET = 180, // milliseconds without surprises for the finger
  // The middle of her is that far down the large picture
  HER_MIDDLE = 0.44,
  FROM_HER_MIDDLE = '50% 44%';

/** Over when the next picture is on the glass. Waits longer for a slow phone than afterFrame() in lib/waiting.js. */
export const untilDrawn = () => new Promise(afterPaint);

let over = Promise.resolve(),
  zooming = false;
/** Ends when nothing zooms. Until then nothing is drawn, built or read ahead. */
export const whenZoomIsOver = () => over;
/** A page that comes in another way says here when it lies still. */
export const waitUntil = stillness => (over = stillness);
/** Is an outfit growing out of the grid right now? Then its page is written over the grid. */
export const isZooming = () => zooming;

/** A block of ink over the grid, and the transform with which it lies on one outfit. */
function inkBlock(tile, grid, ink) {
  const block = document.createElement('i');
  block.className = 'inkb';
  block.style.cssText = `background:${inkColor(ink)};height:${grid.height}px`;
  return [
    block,
    `translate(${tile.left - grid.left}px,${tile.top - grid.top}px) scale(${tile.width / grid.width},${tile.height / grid.height})`,
  ];
}
/** From her place on the poster to her place in the grid. */
function toHerTile(tile, poster) {
  const width = Math.min(tile.width, tile.height * 0.9),
    x = tile.left + width / 2 - poster.left - poster.width / 2,
    y = tile.top + tile.height / 2 - poster.top - poster.height * HER_MIDDLE;
  return `translate(${x}px,${y}px) scale(${(width / poster.width) * 1.35})`;
}

/** The grid stays where it is while the page changes. Before anything has changed that costs nothing; later the browser styles the whole old page for it. */
function pinGrid(grid, box) {
  document.activeElement?.blur?.();
  Object.assign(grid.style, {
    width: box.width + 'px',
    height: box.height + 'px',
    right: 'auto',
    bottom: 'auto',
  });
  grid.classList.add('ghost');
  grid.stopLoading?.();
}

/** Opens the outfit of this tile. */
export function openFromGrid(tile) {
  const id = tile.dataset.o,
    tileBox = tile.getBoundingClientRect(),
    grid = tile.closest('.suits'),
    gridBox = grid.getBoundingClientRect();
  let tellOver;
  over = new Promise(done => (tellOver = done));
  zooming = !calm.matches;
  if (zooming) pinGrid(grid, gridBox);
  const page = openScreen('wardrobe', id);
  zooming = false;
  if (calm.matches || !page?.querySelector) return tellOver();
  holdTaps(QUIET);
  setTimeout(tellOver, LONGEST);
  // still before the first picture: the page is laid out for it anyway, and once is enough
  requestAnimationFrame(() => {
    const pepper = page.querySelector('.pep');
    if (currentScreen !== page || !pepper || !grid.isConnected) return tellOver();
    return grow({ page, pepper, grid, tileBox, gridBox, ink: pageInkOf(pieceById(id)), tellOver });
  });
  return undefined;
}
function grow({ page, pepper, grid, tileBox, gridBox, ink, tellOver }) {
  const posterBox = pepper.getBoundingClientRect(),
    [block, onTile] = inkBlock(tileBox, gridBox, ink);
  grid.after(block);
  pepper.style.transformOrigin = FROM_HER_MIDDLE;
  pepper.animate([{ transform: toHerTile(tileBox, posterBox) }, { transform: 'none' }], ZOOM).onfinish = e => {
    e.target.cancel();
    pepper.style.transformOrigin = '';
  };
  page
    .querySelectorAll('.in>.fit,.mini,.zoom')
    .forEach(other =>
      other.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: ZOOM.duration }),
    );
  block.animate([{ transform: onTile }, { transform: 'none' }], ZOOM).onfinish = () => {
    block.remove();
    grid.closest('.under')?.remove();
    // one thing in a frame
    afterPaint(() => {
      page.showHeads?.();
      afterPaint(() => {
        tellOver();
        if (pepper.isConnected && currentScreen === page) moves.wake?.();
      });
    });
  };
}

/** From the page of an outfit to its tile. */
export function backToGrid(id) {
  stopPosterLight();
  moves.rest?.(); // she holds still while she shrinks
  const pepper = $('#wardrobe .pep'),
    { width, height, left } = getComputedStyle(pepper),
    size = { width, height, left }, // as they are now: the object itself changes with the page
    posterBox = pepper.getBoundingClientRect();
  let tile = null;
  document.activeElement?.blur?.();
  // before go() asks for the same, so the focus goes there once
  afterPaint(() => {
    if (tile?.isConnected && currentScreen.contains(tile)) tile.focus({ preventScroll: true });
  });
  const grid = openScreen('wardrobe').querySelector('.suits');
  tile = grid.querySelector(`[data-o="${id}"]`);
  if (!tile) return;
  grid.hangAround?.(tile);
  if (grid.scrollHeight > grid.clientHeight) tile.scrollIntoView({ block: 'nearest' });
  if (calm.matches) return;
  holdTaps(QUIET);
  shrink({ pepper, size, posterBox, tile, grid, ink: pageInkOf(pieceById(id)) });
}
function shrink({ pepper, size, posterBox, tile, grid, ink }) {
  const tileBox = tile.getBoundingClientRect(),
    gridBox = grid.getBoundingClientRect(),
    [block, onTile] = inkBlock(tileBox, gridBox, ink),
    floor = Object.assign(document.createElement('div'), { className: 'suits ghost floor' });
  floor.inert = true;
  floor.style.height = gridBox.height + 'px';
  pepper.classList.remove('now');
  Object.assign(pepper.style, {
    ...size,
    bottom: 'auto',
    top: posterBox.top - gridBox.top + 'px',
    transformOrigin: FROM_HER_MIDDLE,
  });
  floor.append(block, pepper);
  grid.after(floor);
  pepper.animate([{ transform: 'none' }, { transform: toHerTile(tileBox, posterBox) }], ZOOM);
  block.animate([{ transform: 'none' }, { transform: onTile }], ZOOM);
  floor.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], {
    duration: ZOOM.duration,
  }).onfinish = () => floor.remove();
}
