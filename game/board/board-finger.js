// What shows where the finger is: a light square that follows it, and on big boards a magnifier above it.
import { clamp } from '../lib/math.js';
import { PEPPER } from '../rules/board-logic.js';
import { lensEl, lensPanes, pressEl } from './board-markup.js';
import { classOf } from './board-squares.js';
import { columnAt, rowAt, view } from './board-state.js';

/** The magnifier in pixels: how wide it is, how far above the finger, how far beside it, and the least to the edge of the screen. */
const LENS = 138,
  LENS_ABOVE = 46,
  LENS_BESIDE = 56,
  LENS_EDGE = 4;
/** Squares on a board with more than this in a row are smaller than a finger. */
const LENS_FROM = 8;

/** Does this board need a magnifier? */
export const needsLens = () => view.size > LENS_FROM;

/** Lights up square i under the finger. kind: the class that says what will happen there. */
export function showFinger(i, kind) {
  if (i < 0 || !view.game || view.game.st[i] === PEPPER) {
    pressEl.style.visibility = 'hidden';
    lensEl.style.visibility = 'hidden';
    return;
  }
  pressEl.className = kind;
  pressEl.style.transform = `translate(${columnAt(i) * 100}%,${rowAt(i) * 100}%)`;
  pressEl.style.visibility = 'visible';
}

/** Puts the magnifier away. */
export const hideLens = () => {
  if (lensEl.style.visibility !== 'hidden') lensEl.style.visibility = 'hidden';
};

/** The finger is gone: nothing is lit. */
export const hideFinger = () => {
  pressEl.style.visibility = 'hidden';
  hideLens();
};

/** The nine panes: square i and the eight around it. */
function fillPanes(i, kind) {
  for (let pane = 0; pane < 9; pane++) {
    const row = rowAt(i) + ((pane / 3) | 0) - 1,
      column = columnAt(i) + (pane % 3) - 1,
      isOff = column < 0 || row < 0 || column >= view.size || row >= view.size,
      j = row * view.size + column,
      isMiddle = pane === 4 && kind && view.game.st[j] !== PEPPER,
      look = isOff ? 'c off' : classOf(j) + (isMiddle ? ' ' + kind : '');
    if (lensPanes[pane].className !== look) lensPanes[pane].className = look;
  }
}

/** The magnifier over square i, for a finger at x, y on the screen. */
export function showLens(i, x, y, kind) {
  fillPanes(i, kind);
  const { place } = view,
    fingerX = x - place.x,
    fingerY = y - place.y;
  let left = fingerX - LENS / 2,
    top = fingerY - LENS - LENS_ABOVE;
  // no room above the finger: beside it
  if (top < -place.top) {
    top = Math.max(-place.top, fingerY - LENS / 2);
    left = fingerX > place.w / 2 ? fingerX - LENS - LENS_BESIDE : fingerX + LENS_BESIDE;
  }
  left = clamp(left, LENS_EDGE - place.left, place.room - place.left - LENS - LENS_EDGE);
  lensEl.style.transform = `translate(${left | 0}px,${top | 0}px)`;
  lensEl.style.visibility = 'visible';
}
