// Puts the engine's board on the screen, and takes it away.
import { $ } from '../../lib/dom.js';
import { CROSS } from '../../rules/board-logic.js';
import { E } from '../../state/game.js';
import { CLOSE } from '../../ui/icons.js';
import { currentScreen } from '../../ui/current-screen.js';
import { closeSheet } from '../../ui/sheet.js';
import { inkColor, app } from '../../ui/app-element.js';
import { headAddress } from '../../parts/pepper-pictures.js';
import { setBack } from '../../ui/open-screen.js';
import { wipeAway, showScreen } from '../../ui/show-screen.js';
import { afterPaint } from '../../ui/after-paint.js';
import { putClothOn, roomColor } from '../../board/board-cloth.js';
import { dropLight } from '../../board/board-highlight.js';
import { dropHint, showHintBar } from '../../board/hint-on-board.js';
import { patchesOf } from '../../board/board-prints.js';
import { boardEl, foundEl, playScreen, timeEl, toolButtons } from '../../board/board-markup.js';
import { dressPepper, loadEarly, winnerPicture } from '../../board/board-pepper.js';
import { unstick } from '../../board/board-slips.js';
import { duel } from '../../board/board-slots.js';
import { makeSquares, measure, paint } from '../../board/board-squares.js';
import { isDuel, isHardcore, isRush, view } from '../../board/board-state.js';
import {
  hideWhatComesLater,
  noClock,
  setTool,
  showFound,
  showLives,
  showTime,
  showTitle,
  showTools,
} from '../../board/board-status.js';
import { letGo } from '../../board/board-touch.js';
import { greet, isBigLevel, isHardLevel, silenceAside } from '../../board/board-words.js';
import { dropQuestion } from '../../board/hardcore-question.js';
import { isLaidOut } from '../../board/layout-ahead.js';
import { stopEnd } from './board-ending.js';
import { alone, coach, stopLesson } from './first-lesson.js';
import { pause } from './pause-sheet.js';
import { useWholeWindow } from './play-window.js';

/** The button in the corner: Pause, or in a race the way out. */
function showCornerButton() {
  const b = $('#pause');
  if (isDuel() === b.leaves) return;
  b.dataset.was ??= b.innerHTML;
  b.leaves = isDuel();
  b.innerHTML = isDuel() ? CLOSE : b.dataset.was;
  b.setAttribute('aria-label', isDuel() ? 'Leave the race' : 'Pause');
}

/** Draws every square as the engine has it. */
function paintAll() {
  for (let i = 0; i < view.size * view.size; i++) {
    paint(i);
    if (view.cells[i].tabIndex === 0) view.cells[i].tabIndex = -1;
  }
  view.cells[0].tabIndex = 0;
}

/** What the board is, for ears and for the style sheets. */
function nameBoard() {
  boardEl.setAttribute('aria-label', `Board, ${view.size} by ${view.size}${isHardLevel() ? ', hard' : ''}`);
  boardEl.setAttribute('aria-rowcount', view.size);
  boardEl.setAttribute('aria-colcount', view.size);
  foundEl.classList.toggle('hard', isHardLevel() || isBigLevel());
  foundEl.classList.toggle('big', isBigLevel());
}

/** Pepper's first words, or the lesson. */
function sayHello() {
  if (E.teaching) {
    const { found, st } = view.game;
    setTool('cross');
    if (!found) coach(1);
    else if (found === 1 && st.filter(v => v === CROSS).length < 5) coach(2);
    else alone();
  } else if (isDuel()) duel.word();
  else greet();
}

/** The engine has started g: shows it. A game on the screen already is one that began again, or the next board of a rush. */
export function openBoard(g = E.G) {
  if (!g) return;
  const again = currentScreen === playScreen,
    ready = !again && isLaidOut(g),
    inkWas = playScreen.style.getPropertyValue('--ink');
  stopEnd();
  letGo();
  view.game = g;
  view.size = g.n;
  unstick();
  dropQuestion();
  dropHint(); // a board that begins again may still have one open
  playScreen.classList.toggle('hc', isHardcore());
  hideWhatComesLater();
  playScreen.classList.toggle('duel', isDuel());
  showCornerButton();
  view.patches = patchesOf(g.r);
  view.slipped = false;
  stopLesson();
  dropLight();
  view.cursor = 0;
  view.readyAt = isRush() && E.R.n ? performance.now() + 160 : 0; // the next board of a rush comes by itself
  useWholeWindow(true);
  closeSheet();
  const ink = inkColor(roomColor());
  if (inkWas !== ink)
    // only then: everything on the board hears of it, even when it is the same
    playScreen.style.setProperty('--ink', ink);
  makeSquares();
  putClothOn();
  paintAll();
  dressPepper();
  loadEarly(headAddress());
  setTimeout(() => loadEarly(winnerPicture()), 900);
  nameBoard();
  showTitle();
  timeEl.hidden = noClock();
  timeEl.classList.remove('hurry');
  showHintBar(false);
  setTool(toolButtons.some(b => b.dataset.m === view.game.tool) ? view.game.tool : 'cross');
  silenceAside();
  showLives();
  showFound();
  showTools();
  showTime(true);
  setBack('play', pause);
  if (again) {
    if (isRush()) wipeAway(inkWas || inkColor('marigold'), () => {});
  } else showScreen('play');
  if (ready && !app.classList.contains('field'))
    afterPaint(() => {
      if (view.game === g) measure();
    });
  else measure(); // laid out ahead of time: where it is was read then, and is only read again once the first picture is there
  sayHello();
}

/** The board goes, with an open hint and the marks of a wrong guess, or the next board would think they are still there. */
export const closeBoard = () => {
  stopLesson();
  letGo();
  dropQuestion();
  unstick();
  stopEnd();
  dropLight();
  dropHint();
  view.game = null;
};
