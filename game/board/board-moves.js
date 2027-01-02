// From what a player means to what the engine does: cross off, pencil, guess. Touch and keys both end here.
import { CROSS, MAYBE, PEPPER, answerColumn } from '../rules/board-logic.js';
import { audio } from '../sound/game-sounds.js';
import { E } from '../state/game.js';
import { feel } from '../ui/touch-feel.js';
import { shiver } from './board-answers.js';
import { isStray, plain } from './board-highlight.js';
import { lesson } from './board-slots.js';
import { columnAt, firstFound, isDuel, isHardcore, isLocked, rowAt, view } from './board-state.js';
import { placesByButtonOnly, say } from './board-words.js';
import { askIfSure, dropQuestion } from './hardcore-question.js';

/** Is Pepper napping in this square? Only the lesson may know. */
export const isHomeSquare = i => answerColumn(view.game.s, rowAt(i)) === columnAt(i);

/** Crosses or pencils squares, or clears them. A drag is one step for Undo. */
export function mark(list, v, what) {
  if (isLocked()) return;
  if (lesson.step === 2) {
    list = list.filter(i => rowAt(i) === rowAt(firstFound()) && !view.game.st[i]);
    if (!list.length) return view.hand?.drawn ? undefined : lesson.notThat();
    what = CROSS;
    v = true;
  } else if (lesson.step)
    return list[0] === lesson.aim
      ? say('Once more, a little faster. Or hold it until she shows up.', true)
      : lesson.notThat();
  for (const i of list) (what === MAYBE ? E.maybe : E.cross).call(E, i, v);
}

/** Pepper goes in square i. tapped, meant: see guess() in state/moves.js. */
export function place(i, tapped, meant) {
  if (isLocked() || view.game.st[i] === PEPPER || view.game.bad[i]) return;
  if (lesson.step && i !== lesson.aim && !(lesson.step === 5 && isHomeSquare(i))) return lesson.notThat(); // another right one is fine too
  if (E.teaching && !isHomeSquare(i)) return lesson.whyNot(i);
  if (isHardcore()) {
    dropQuestion();
    return askIfSure(i, tapped);
  }
  plain();
  E.guess(i, tapped, meant);
}

/** The square was crossed off and isn't any more. */
export const sayCleared = () =>
  say(
    view.tool === 'pepper'
      ? 'Cross cleared. Tap again to place her.'
      : placesByButtonOnly()
        ? 'Cross cleared. Choose Pepper below to place her.'
        : 'Cross cleared. Tap twice to place her.',
  );

/** A guess with the Pepper tool or a key. A square that is crossed off is cleared first, so nobody pays for a square they had already ruled out. The words are the same whether she is there or not. */
export function guess(i, meant) {
  if (lesson.step || view.game.st[i] !== CROSS || view.game.bad[i]) return place(i, false, meant);
  if (isLocked()) return;
  plain();
  mark([i], false, CROSS);
  sayCleared();
}

let foundAt = -1e4,
  lastFound = -1;

/** She was just found here. */
export const noteFound = i => {
  foundAt = performance.now();
  lastFound = i;
};

/** A tap where nothing can change: Pepper, or a mistake. Not right after the taps that put it there. */
export function already(i) {
  if (isStray(i) || (view.game.st[i] === PEPPER && i === lastFound && performance.now() - foundAt < 700)) return;
  shiver(view.cells[i]);
  feel('light', 1);
  audio.play('off');
  if (!isDuel()) say(view.game.st[i] === PEPPER ? 'Pepper is already here.' : 'She isn’t here. You tried this one.');
}

/** What a tap on square i means now: true to set, false to clear, null for nothing. */
export const wish = (i, what) => {
  const st = view.game.st[i];
  return st === PEPPER || view.game.bad[i] ? null : st !== what;
};
