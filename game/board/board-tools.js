// The buttons under the board. They answer when the finger lands, except the ones that cost something: those wait until it lifts.
import { $ } from '../lib/dom.js';
import { RULES } from '../rules/modes.js';
import { audio } from '../sound/game-sounds.js';
import { E } from '../state/game.js';
import { feel } from '../ui/touch-feel.js';
import { isDoubleTap } from '../ui/taps.js';
import { shiver } from './board-answers.js';
import { tookBack } from './undo-words.js';
import { boardAnswer, plain } from './board-highlight.js';
import { isHinting } from './hint-on-board.js';
import { playScreen, toolButtons } from './board-markup.js';
import { movePepper } from './board-pepper.js';
import { duel, lesson } from './board-slots.js';
import { isDuel, isHardcore, isLocked, isOver, view } from './board-state.js';
import { costsTime, keepTool, setTool, undoButton } from './board-status.js';
import { howToCross, say } from './board-words.js';

/** Where and when a finger last was on one of these. */
let lastPress = { t: -1e4, x: 0, y: 0 };

const notePress = e => {
  lastPress = { t: performance.now(), x: e.clientX, y: e.clientY };
};

/** Calls fn as soon as the finger lands. */
const onLanding = (b, fn) => {
  let last = -1e4;
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    last = performance.now();
    notePress(e);
    fn();
  });
  b.addEventListener('click', () => {
    if (performance.now() - last > 900) fn();
  });
};

/** Help costs something, so it waits until the finger lifts, and sliding off the button calls it off. */
const onLift = (b, fn) => {
  let id = null,
    last = -1e4;
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    id = e.pointerId;
    try {
      b.setPointerCapture(id);
    } catch {}
  });
  b.addEventListener('pointercancel', () => {
    id = null;
  });
  b.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    id = null;
    last = performance.now();
    notePress(e);
    const r = b.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) fn();
  });
  b.addEventListener('click', () => {
    if (performance.now() - last > 900) fn();
  });
};

/** A button that can't do it now says so on the spot, and why above the board. */
const sayNo = b => {
  shiver(b.firstElementChild);
  feel('light', 1);
  audio.play('off');
};

/** The Undo button. */
export const undo = () => {
  if (isLocked()) return;
  plain();
  if (view.slipped) {
    view.slipped = false;
    sayNo(undoButton);
    return say('A wrong guess can’t be undone.');
  }
  if (!E.canUndo) {
    sayNo(undoButton);
    return say('Nothing to undo.');
  }
  const ev = view.game.hist.at(-1).filter(e => !view.game.bad[e[0]]),
    t = tookBack(ev, view.game.st);
  E.undo();
  feel('light');
  audio.play('untap');
  if (!lesson.step) {
    boardAnswer.undone(
      view.size,
      ev.map(e => e[0]),
    );
    say(t);
  }
};

/** The Hint button. Pressed again while a hint is open, it does what the hint says. */
export const hint = () => {
  if (isOver() || lesson.step || !RULES[view.game.mode].help) return;
  if (isHinting()) return doIt();
  plain();
  view.slipped = false;
  E.hint();
  if (!isHinting()) sayNo($('#hint'));
};

/** The Find Pepper button. */
export const find = () => {
  if (isOver() || lesson.step || !RULES[view.game.mode].help) return;
  plain();
  view.slipped = false;
  if (E.find()) {
    audio.play('ball', { yes: true });
    movePepper('hop');
  } else if (!E.left('finds')) sayNo($('#find'));
};

const doIt = () => {
  if (!isHinting()) return;
  E.doHint();
};

toolButtons.forEach(b =>
  onLanding(b, () => {
    if (view.tool === b.dataset.m) return;
    setTool(b.dataset.m);
    keepTool();
    feel('selection', 1);
    if (isOver() || lesson.step || isHinting()) return;
    say(
      {
        cross: howToCross(),
        maybe: 'Tap squares where she might be. Nothing is checked.',
        pepper: isHardcore()
          ? 'Tap a square to pick it. I ask once more before it counts.'
          : `Tap a square to place her. A wrong one costs ${RULES[view.game.mode].cost(costsTime(), E.slips(), view.game.t)}.`,
      }[view.tool],
    );
  }),
);

playScreen.querySelectorAll('[data-say]').forEach(b =>
  onLanding(b, () => {
    if (isDuel()) duel.say(b.dataset.say);
  }),
);

onLanding(undoButton, undo);

onLift($('#hint'), hint);

onLift($('#find'), find);

// They come up where Hint was, so the second tap of a double tap there doesn't count. Any other tap does, however fast.
$('#doit').addEventListener('click', e => {
  if (e.detail && isDoubleTap(e, lastPress)) return;
  doIt();
});

$('#nohint').addEventListener('click', e => {
  if (e.detail && isDoubleTap(e, lastPress)) return;
  E.closeHint();
});
