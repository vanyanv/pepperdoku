// Puts the engine's board on the screen, and takes it away.
import { $ } from '../../lib/dom.js';
import { CROSS } from '../../rules/board-logic.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { putClothOn, roomColor } from '../../board/board-cloth.js';
import { dropLight } from '../../board/board-highlight.js';
import { dropHint, showHintBar } from '../../board/hint-on-board.js';
import { patchesOf } from '../../board/board-look.js';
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

export function openBoard(g = E.G) {
  if (!g) return;
  const again = ui.cur === playScreen,
    ready = !again && isLaidOut(g),
    inkWas = playScreen.style.getPropertyValue('--ink');
  stopEnd();
  letGo();
  view.game = g;
  view.size = g.n;
  unstick();
  dropQuestion();
  playScreen.classList.toggle('hc', isHardcore());
  hideWhatComesLater();
  playScreen.classList.toggle('duel', isDuel());
  if (isDuel() !== $('#pause').leaves) {
    const b = $('#pause');
    b.dataset.was ??= b.innerHTML;
    b.leaves = isDuel();
    b.innerHTML = isDuel() ? ui.CLOSE : b.dataset.was;
    b.setAttribute('aria-label', isDuel() ? 'Leave the race' : 'Pause');
  }
  view.patches = patchesOf(g.r);
  view.slipped = false;
  stopLesson();
  dropLight();
  view.cursor = 0;
  view.readyAt = isRush() && E.R.n ? performance.now() + 160 : 0; // the next board of a rush comes by itself
  useWholeWindow(true);
  ui.closeSheet();
  const ink = ui.INK(roomColor());
  if (inkWas !== ink) playScreen.style.setProperty('--ink', ink);
  /* everything on the board hears of it, even when it is the same */ makeSquares();
  putClothOn();
  for (let i = 0; i < view.size * view.size; i++) {
    paint(i);
    if (view.cells[i].tabIndex === 0) view.cells[i].tabIndex = -1;
  }
  view.cells[0].tabIndex = 0;
  dressPepper();
  loadEarly(ui.headOf());
  setTimeout(() => loadEarly(winnerPicture()), 900);
  boardEl.setAttribute('aria-label', `Board, ${view.size} by ${view.size}${isHardLevel() ? ', hard' : ''}`);
  foundEl.classList.toggle('hard', isHardLevel() || isBigLevel());
  foundEl.classList.toggle('big', isBigLevel());
  boardEl.setAttribute('aria-rowcount', view.size);
  boardEl.setAttribute('aria-colcount', view.size);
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
  ui.setBack('play', pause);
  if (again) {
    if (isRush()) ui.wipe(inkWas || ui.INK('marigold'), () => {});
  } else ui.show('play');
  if (ready && !ui.app.classList.contains('field'))
    ui.after(() => {
      if (view.game === g) measure();
    });
  else measure(); // laid out ahead of time: where it is was read then, and is only read again once the first picture is there
  if (E.teaching) {
    setTool('cross');
    view.game.found
      ? view.game.found === 1 && view.game.st.filter(v => v === CROSS).length < 5
        ? coach(2)
        : alone()
      : coach(1);
  } else if (isDuel()) duel.word();
  else greet();
}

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
