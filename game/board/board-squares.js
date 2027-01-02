// The squares: made once for each size of board, and after that only the class of a square changes. Nothing is measured after something was written.
import { CROSS, MAYBE, PEPPER } from '../rules/board-logic.js';
import { calm } from '../ui/display-mode.js';
import { moves } from '../ui/motion-slot.js';
import { app } from '../ui/app-element.js';
import { boardEl, cellsEl, landingEl, playScreen } from './board-markup.js';
import { columnAt, rowAt, squareName, view } from './board-state.js';

/** The class that shows what is in square i. */
export const classOf = (i, st = view.game.st[i]) =>
  `c k${view.patches[i]}${st === CROSS ? (view.game.bad[i] ? ' x no' : ' x') : st === PEPPER ? ' p' : st === MAYBE ? ' m' : ''}`;

/** The same for ears. */
export const nameOf = i =>
  `${squareName(i)}, color ${view.patches[i] + 1}${{ [CROSS]: view.game.bad[i] ? ', not here' : ', crossed off', [PEPPER]: ', Pepper', [MAYBE]: ', maybe' }[view.game.st[i]] || ', empty'}`;

/** Puts square i on the screen as the engine has it. */
export function paint(i) {
  const c = classOf(i);
  if (view.shown[i] === c) return;
  view.shown[i] = view.cells[i].className = c;
  view.cells[i].setAttribute('aria-label', nameOf(i));
}

let popping = null;

/** The mark that just landed: one spare square, always in place, grows and settles over the real one. The squares themselves never move, so nothing is laid out again. */
export function land(i) {
  if (calm.matches) return;
  const st = view.game.st[i],
    at = `translate(${columnAt(i) * 100}%,${rowAt(i) * 100}%)`,
    big = st === PEPPER,
    z = big ? [2.3, 1.05, 1.14, 1] : [2.1, 1.6, 1.2, 1];
  landingEl.className = classOf(i).replace(/^c /, '');
  popping?.cancel();
  if (moves.on) {
    popping = moves.land(i, big, landingEl, at);
    return;
  }
  popping = landingEl.animate(
    z.map(v => ({ transform: `${at} scale(${v})${big && v > 2 ? ' rotate(-8deg)' : ''}`, opacity: 1 })),
    { duration: big ? 240 : 130, easing: 'steps(3)' },
  );
}

/** The squares themselves, made only when the size of the board changes. */
export function makeSquares() {
  if (view.cells.length === view.size * view.size) return;
  // not on #app: every element of the game would be styled anew, 30 ms on a slow phone
  boardEl.style.setProperty('--n', view.size);
  cellsEl.innerHTML = (
    '<div class="r" role="row">' +
    '<div class="c" role="gridcell" tabindex="-1"></div>'.repeat(view.size) +
    '</div>'
  ).repeat(view.size);
  view.cells = [...cellsEl.querySelectorAll('.c')];
  view.shown = [];
}

/** Where the board is. Read when a board opens and when the window changes, never during a move. */
export function measure() {
  let x = 0,
    y = 0,
    e = boardEl;
  while (e && e !== app) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent;
  }
  const a = app.getBoundingClientRect();
  view.place = {
    x: a.left + x + boardEl.clientLeft,
    y: a.top + y + boardEl.clientTop,
    w: boardEl.clientWidth || 1,
    room: playScreen.clientWidth,
    left: x,
    top: y,
  };
}

/** The square at a place on the screen, or -1. */
export const squareAt = (x, y) => {
  const c = Math.floor(((x - view.place.x) / view.place.w) * view.size),
    r = Math.floor(((y - view.place.y) / view.place.w) * view.size);
  return c < 0 || r < 0 || c >= view.size || r >= view.size ? -1 : r * view.size + c;
};

/** Moves the keyboard to a square. */
export const focusSquare = i => {
  if (view.cells[view.cursor]) view.cells[view.cursor].tabIndex = -1;
  view.cursor = i;
  view.cells[i].tabIndex = 0;
  view.cells[i].focus({ preventScroll: true });
};
