// The play screen: hears what the engine says and tells the board. The rules are in state/game.js, the board is in board/.
//
// All of it is heard here and nowhere else, because the order counts: motion/ hears the same events after this file, and finds the board already drawn.
import { $ } from '../../lib/dom.js';
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import { night, onNight } from '../../ui/night-mode.js';
import { currentScreen } from '../../ui/current-screen.js';
import { toast } from '../../ui/toast.js';
import { feel } from '../../ui/touch-feel.js';
import { onResize } from '../../ui/window-size.js';
import { putClothOn } from '../../board/board-cloth.js';
import { explains, isLit, plain, read } from '../../board/board-highlight.js';
import { isHinting, showHint } from '../../board/hint-on-board.js';
import { dim } from '../../board/board-inks.js';
import { livesEl, playScreen } from '../../board/board-markup.js';
import '../../board/board-keys.js'; // these three work by themselves: nobody asks them for anything
import '../../board/board-strip.js';
import '../../board/board-tools.js';
import { noteFound } from '../../board/board-moves.js';
import { loadEarly, movePepper, winnerPicture } from '../../board/board-pepper.js';
import { showSlip } from '../../board/board-slips.js';
import { lesson, risk } from '../../board/board-slots.js';
import { land, measure, paint } from '../../board/board-squares.js';
import { isDuel, isOver, squareName, view } from '../../board/board-state.js';
import {
  livesInWords,
  showFound,
  showLives,
  showTime,
  showTitle,
  showTools,
  stopClockAtZero,
} from '../../board/board-status.js';
import { letGo } from '../../board/board-touch.js';
import { aside, say, saySoon } from '../../board/board-words.js';
import { how } from '../../board/how-to-play-sheet.js';
import { forgetLayout, planLayout } from '../../board/layout-ahead.js';
import { afterMoment, hop, opensIn } from './board-ending.js';
import { alone, coach, followStroke } from './first-lesson.js';
import { showLost } from './lost-poster.js';
import { closeBoard, openBoard } from './open-board-screen.js';
import { showRushOver } from './rush-poster.js';
import { showWon } from './won-poster.js';

// What Settings, the menu and the lesson ask this module for, once it has loaded.
export { how } from '../../board/how-to-play-sheet.js';
export { styles } from '../../board/style-sheet.js';

/* By night the same board is in darker cloth. */
dim(night());

onNight(on => {
  dim(on);
  if (view.game) putClothOn();
  else {
    forgetLayout();
    if (currentScreen.id === 'home') planLayout(50);
  }
});

let coached = false; // the first lesson has its own words, and the engine's come right after them

E.on('start', g => openBoard(g || E.G));

E.on('cells', ({ list, why }) => {
  if (!view.game || view.game !== E.G) return;
  if (why === 'slip' || why === 'found') {
    if (why === 'found') plain();
    paint(list[0]);
    if (why === 'found') land(list[0]);
    return;
  }
  if (explains()) read();
  else if (isLit() && !lesson.step) plain();
  const one = list.length === 1 && why !== 'undo';
  for (const i of list) paint(i);
  if (one && view.game.st[list[0]]) land(list[0]);
  if (why === 'fill') return void setTimeout(() => audio.play('ripple'), 60);
  if (why === 'undo') return showFound();
  view.slipped = false;
  feel('selection');
  audio.play(list.length > 3 && !view.hand ? 'ripple' : why === 'clear' ? 'untap' : 'tap', {
    step: view.hand?.drawn ? (view.hand.k = Math.min(20, (view.hand.k || 0) + 1)) : 0,
  });
  if (lesson.step === 2) followStroke();
});

E.on('found', i => {
  if (!view.game || view.game !== E.G) return;
  view.slipped = false;
  showFound();
  movePepper('hop');
  feel('success');
  audio.play('place', { step: view.game.found - 1, of: view.size });
  aside(`${squareName(i)}.`);
  noteFound(i);
  if (E.teaching) {
    view.game.found === 1 && lesson.step ? coach(2) : alone(true);
    coached = true;
    queueMicrotask(() => {
      coached = false;
    });
  }
  if (view.size - view.game.found === 2) loadEarly(winnerPicture());
});

E.on('slip', showSlip);

E.on('hint', showHint);

E.on('tools', () => {
  if (view.game && view.game === E.G) {
    if (isHinting()) setTimeout(showTools, 60);
    else showTools();
    showFound();
    showLives();
  }
}); // a hint covers the tools: their new numbers get a frame of their own

E.on('say', t => {
  if (view.game && !isDuel() && currentScreen === playScreen && !coached)
    saySoon(t, true, explains() && t === view.game.said ? 'wrong' : /^(Found her|That’s all)/.test(t) ? 'good' : '');
});

E.on('second', () => {
  if (currentScreen === playScreen && !isOver()) showTime();
});

$('#ask').onclick = () => {
  if (!isOver()) {
    letGo();
    how();
  }
};

// an open hint and the first lesson keep their own words over the board
livesEl.onclick = () => {
  if (isOver()) return;
  (isHinting() || lesson.step ? toast : say)(livesInWords());
};

E.on('quit', closeBoard);

E.on('adopt', closeBoard);

E.on('rushclear', () => {
  letGo();
  showTitle();
  showTime(true);
  hop();
  audio.play('star', { step: 2 });
});

/** What every solved board does first, whatever comes after it. */
function celebrate() {
  letGo();
  plain();
  showFound();
  hop();
  showTime(true);
}

E.on('win', d => {
  if (!view.game) return;
  celebrate();
  say(d.perfect && (d.mode !== 'j' || d.id) ? 'Perfect paws! No mistakes, no hints.' : 'That’s all of them.', true);
  feel('success');
  setTimeout(() => (d.perfect ? audio.finish() : audio.play('win')), 140);
  afterMoment(opensIn(d.perfect ? 1250 : 850), () => showWon(d));
});

/** A round of a race is done. What comes next is up to both, so duel.js says it. */
E.on('raced', () => {
  if (!view.game) return;
  celebrate();
  feel('success');
  setTimeout(() => audio.play('win'), 140);
});

/** Hardcore: the board is cleared, or the one life is gone. */
E.on('safe', () => {
  if (!view.game) return;
  celebrate();
  say('That’s all of them.', true);
  feel('success');
  setTimeout(() => audio.play('win'), 140);
  afterMoment(opensIn(850), () => risk.safe());
});

E.on('fallen', () => {
  if (!view.game) return;
  letGo();
  afterMoment(500, () => risk.fallen());
});

E.on('lose', () => {
  if (!view.game) return;
  letGo();
  afterMoment(0, showLost);
});

E.on('rushend', d => {
  letGo();
  if (view.game) {
    if (d.why === 'time') stopClockAtZero();
  }
  afterMoment(0, () => showRushOver(d));
});

onResize(() => {
  if (!view.game) return;
  letGo();
  measure();
});

if (E.G) openBoard(E.G); // a board was started before this file arrived
