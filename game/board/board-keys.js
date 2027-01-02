// The keyboard: arrows move, X crosses off, Enter guesses, Z takes back, H hints, F finds, C and P pick the tool.
import { $ } from '../lib/dom.js';
import { clamp } from '../lib/math.js';
import { CROSS, MAYBE } from '../rules/board-logic.js';
import { E } from '../state/game.js';
import { currentScreen } from '../ui/current-screen.js';
import { isHinting } from './hint-on-board.js';
import { cellsEl, playScreen } from './board-markup.js';
import { already, guess, mark, wish } from './board-moves.js';
import { lesson } from './board-slots.js';
import { focusSquare } from './board-squares.js';
import { columnAt, isOver, rowAt, view } from './board-state.js';
import { keepTool, setTool } from './board-status.js';
import { find, hint, undo } from './board-tools.js';
import { howManyLeft, say } from './board-words.js';
import { dropQuestion, isAsking } from './hardcore-question.js';

cellsEl.addEventListener('focusin', e => {
  const i = view.cells.indexOf(e.target);
  if (i >= 0 && i !== view.cursor) {
    view.cells[view.cursor].tabIndex = -1;
    view.cursor = i;
    view.cells[i].tabIndex = 0;
  }
});

addEventListener('keydown', e => {
  if (
    currentScreen !== playScreen ||
    !$('#sheet').hidden ||
    !view.game ||
    isOver() ||
    e.metaKey ||
    e.altKey ||
    (e.ctrlKey && e.key !== 'z')
  )
    return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key,
    on = cellsEl.contains(document.activeElement),
    a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  const clampd = v => clamp(v, 0, view.size - 1);
  if (a) {
    e.preventDefault();
    return focusSquare(
      on ? clampd(rowAt(view.cursor) + a[1]) * view.size + clampd(columnAt(view.cursor) + a[0]) : view.cursor,
    );
  }
  if (on && (k === 'Home' || k === 'End')) {
    e.preventDefault();
    return focusSquare(
      e.ctrlKey
        ? k === 'Home'
          ? 0
          : view.size * view.size - 1
        : rowAt(view.cursor) * view.size + (k === 'Home' ? 0 : view.size - 1),
    );
  }
  if (e.repeat || (isAsking() && !on)) return;
  if (isAsking()) {
    dropQuestion();
    if (k !== 'Enter') say(howManyLeft());
  }
  if (k === 'z') {
    e.preventDefault();
    return undo();
  }
  if (k === 'h') return hint();
  if (k === 'f') return find();
  if (k === 'c' || k === 'p') {
    setTool(k === 'c' || view.tool === 'maybe' ? 'cross' : 'maybe');
    return keepTool();
  }
  if (!on) return;
  if ((k === 'x' || k === ' ' || k === 'Enter') && !lesson.step && wish(view.cursor, CROSS) === null) {
    e.preventDefault();
    if (isHinting()) E.closeHint();
    return already(view.cursor);
  }
  if (k === 'x' || k === ' ') {
    e.preventDefault();
    if (isHinting()) E.closeHint();
    view.tool === 'pepper' && k === ' '
      ? guess(view.cursor)
      : mark(
          [view.cursor],
          wish(view.cursor, view.tool === 'maybe' && !lesson.step ? MAYBE : CROSS),
          view.tool === 'maybe' && !lesson.step ? MAYBE : CROSS,
        );
  } else if (k === 'Enter') {
    e.preventDefault();
    if (isHinting()) E.closeHint();
    guess(view.cursor);
  }
});
