// Lights some squares and fades the rest: for a hint, a wrong guess, a question or the lesson. And the reason of a wrong guess, which stays until the next touch.
import { answers } from './board-answers.js';
import { boardEl, playScreen } from './board-markup.js';
import { classOf, squareAt } from './board-squares.js';
import { isDuel, isOver, view } from './board-state.js';
import { howManyLeft, saySoon } from './board-words.js';

/** The frames and the tag that lie over this board. */
export const boardAnswer = answers(boardEl);

let lit = false,
  badT = 0,
  told = -1,
  toldAt = 0; // told: the wrong square whose reason is on the board

/** The reason of a wrong guess goes, the lit squares stay. */
export const forget = () => {
  told = -1;
  boardAnswer.clear();
};

/** Nothing is lit or explained any more, and nothing will be drawn for it: the board is about to change or go. */
export const dropLight = () => {
  clearTimeout(badT);
  lit = false;
  forget();
};

/** Back to plain squares after a while, when nothing else was lit by then. */
export const plainLater = ms => {
  clearTimeout(badT);
  badT = setTimeout(plain, ms);
};

/** Is the reason of a wrong guess on the board? */
export const explains = () => told >= 0;

/** Are some squares lit and the others faded? */
export const isLit = () => lit;

/** From now on the reason why square i is wrong is on the board. */
export function explain(i) {
  told = i;
  toldAt = performance.now();
}

/** Is it about this square? */
export const explainsSquare = i => told === i;

/** Back to plain squares. Costs nothing when nothing was lit. */
export function plain() {
  clearTimeout(badT);
  if (!lit) return;
  lit = false;
  forget();
  for (let i = 0; i < view.size * view.size; i++) {
    const c = classOf(i);
    if (view.shown[i] !== c) view.shown[i] = view.cells[i].className = c;
  }
}

/** The reason of a wrong guess stays until the next touch, wherever that is. A tap too many on the wrong square itself isn't one. */
export const read = () => {
  if (told < 0) return;
  plain();
  if (!isOver()) saySoon(howManyLeft());
};

/** A tap too many on the wrong square, right after the guess. */
export const isStray = i => i === told && performance.now() - toldAt < 600;

playScreen.addEventListener(
  'pointerdown',
  e => {
    if (told >= 0 && !isDuel() && !isStray(squareAt(e.clientX, e.clientY))) read();
  },
  true,
);

/** Lights some squares and fades the rest. kind(i) gives extra classes for a square. */
export function light(kind) {
  clearTimeout(badT);
  lit = true;
  for (let i = 0; i < view.size * view.size; i++) {
    const c = classOf(i) + kind(i);
    if (view.shown[i] !== c) view.shown[i] = view.cells[i].className = c;
  }
}
