// Fingers and the mouse: tap, double tap, hold, slide, two thumbs, a pinch. What shows under the finger is in board-finger.js.
//
// view.hand is the finger that counts right now, from landing to lifting:
//   id, x, y        which pointer, and where it was last seen
//   x0, y0, t       where and when it landed
//   first, at       the square it landed on, the one it is on now (-1: off the board)
//   mode            the tool it works with: 'cross', 'maybe' or 'pepper'
//   what, v         the mark it makes, and whether it makes it (true), wipes it (false) or can't do either (null)
//   kind            the class of the light under it
//   drawn           it slides and has marked squares on its way
//   held            it stayed long enough to place Pepper when it lifts
//   slow            it is the second tap of a double tap that took too long
//   touch           a finger, not the mouse
//   h               how long the list of moves was when it landed
//   timer, peek     what waits for a hold, and for the magnifier
import { CROSS, EMPTY, MAYBE, PEPPER } from '../rules/board-logic.js';
import { E } from '../state/game.js';
import { calm } from '../ui/display-mode.js';
import { feel } from '../ui/touch-feel.js';
import { hideFinger, hideLens, needsLens, showFinger, showLens } from './board-finger.js';
import { isLit, isStray, plain } from './board-highlight.js';
import { isHinting } from './hint-on-board.js';
import { boardEl, cellsEl, pepperEl } from './board-markup.js';
import { already, guess, mark, place, sayCleared, wish } from './board-moves.js';
import { lesson } from './board-slots.js';
import { squareAt } from './board-squares.js';
import { columnAt, isHardcore, isLocked, isOver, view } from './board-state.js';
import { howManyLeft, placesByButtonOnly, say } from './board-words.js';
import { dropQuestion, isAsking, isPicked } from './hardcore-question.js';

/** Milliseconds. A finger that stays this long places Pepper. */
const HOLD = 380;
/** Two taps on one square within this are a double tap. */
const TWICE = 340;
/** A second tap after TWICE but before this was meant to be one. */
const TWICE_TOO_SLOW = 700;
/** A second finger this soon after the first belongs to a pinch, even when the first has drawn already. */
const PINCH = 200;
/** A quick tap needs no magnifier. */
const LENS_AFTER = 110;
/** A click this soon after a touch is the browser's own echo of it. */
const ECHO = 900;
/** A finger moves when it is this many pixels from where it landed, or this part of a square. */
const MOVES_PX = 10,
  MOVES_SQUARES = 0.35;

/** The light under a finger that makes a mark, wipes one, or places Pepper. */
const PLACES = 'gp',
  lightFor = (what, v) => (v ? (what === MAYBE ? 'gm' : 'gx') : 'go');

/** off: the square was crossed off before that tap */
let lastTap = { i: -1, t: 0, off: false };
/** The first of two fingers, still down: its tap counts when it lifts */
let owed = null;
let pinched = false;
/** Where each finger landed: pointer id -> [x, y] */
const down = new Map();

const squareWidth = () => view.place.w / view.size;
const distance = (x, y, x0, y0) => Math.hypot(x - x0, y - y0);

/** Forgets the finger on the board, as if it had never landed. more: the first of two thumbs still counts. */
export function letGo(more) {
  if (!more) owed = null;
  if (!view.hand) return;
  clearTimeout(view.hand.timer);
  clearTimeout(view.hand.peek);
  view.hand = null;
  hideFinger();
}

/** The finger lifts, or the next one lands before it does: what it was about to do happens now. */
function finish(h = view.hand) {
  if (h === view.hand) letGo(true);
  if (!h || h.at < 0 || isOver()) return;
  if (!h.drawn && !lesson.step && wish(h.at, CROSS) === null) return already(h.at);
  if (h.held || h.mode === 'pepper') guess(h.at, h.held);
  else if (!h.drawn && h.v !== null) {
    mark([h.at], h.v, h.what);
    if (h.slow && !h.v && view.game.st[h.at] === EMPTY && !lesson.step)
      say('To place Pepper, tap twice faster, or hold.');
  }
}

/** The finger slides across square i. */
function draw(i) {
  const st = view.game.st[i];
  if (st === PEPPER || view.game.bad[i]) return;
  if (view.hand.v ? (view.hand.what === CROSS ? st === CROSS : st !== EMPTY) : st !== view.hand.what) return;
  mark([i], view.hand.v, view.hand.what);
}

/** Keeps hearing of this finger when it leaves the board. */
function follow(pointerId) {
  try {
    boardEl.setPointerCapture(pointerId);
  } catch {}
}

/** The other mouse button leaves a paw print, whatever tool is picked. It never guesses. */
function pressOtherButton(i) {
  if (view.hand || lesson.step) return;
  const v = wish(i, MAYBE);
  if (isHinting()) E.closeHint();
  else plain();
  if (v !== null) mark([i], v, MAYBE);
}

/** A finger lands while another one is down. True when this one doesn't count. */
function landsSecond() {
  const { hand } = view;
  // the first finger of a pinch was quicker than the second
  if (hand.drawn && performance.now() - hand.t < PINCH) {
    pinched = true;
    const hasMoved = view.game.hist.length > hand.h;
    letGo();
    if (hasMoved) E.undo();
    return true;
  }
  if (hand.drawn || hand.held) return true;
  // two thumbs tapping fast: neither tap is lost. The first one counts when it lifts, for two fingers that move are a pinch
  owed = hand;
  letGo(true);
  return false;
}

/** Is this the second tap on square i? off: it was crossed off before the first. */
function countTaps(i) {
  const now = performance.now(),
    isSame = lastTap.i === i,
    isDouble = isSame && now - lastTap.t < TWICE,
    isSlowDouble = !isDouble && isSame && !lastTap.off && now - lastTap.t < TWICE_TOO_SLOW,
    off = isDouble ? lastTap.off : view.game.st[i] === CROSS;
  lastTap = { i: isDouble ? -1 : i, t: now, off };
  return { isDouble, isSlowDouble, off };
}

/** Pepper leans to the side the finger is on. */
function lean(i) {
  if (calm.matches) return;
  const side = (columnAt(i) / (view.size - 1) - 0.5) * 2;
  pepperEl.style.transform = `translateX(${(side * 7).toFixed(1)}px) rotate(${(side * 2.2).toFixed(2)}deg)`;
}

/** The finger has stayed: it places her when it lifts. */
function hold() {
  const h = view.hand;
  if (!h || h.drawn || h.at !== h.first) return;
  h.held = true;
  lastTap.i = -1;
  showFinger(h.at, PLACES);
  hideLens();
  feel('light');
  say(isHardcore() ? 'Lift to pick this square. Slide away to cancel.' : 'Lift to place her. Slide away to cancel.');
}

/** The finger e is on square i, and nothing has happened yet. */
function startHand(e, i, isSlowDouble) {
  const what = view.tool === 'maybe' && !lesson.step ? MAYBE : CROSS,
    v = lesson.step ? true : wish(i, what),
    crossTaps = view.tool === 'cross' && !placesByButtonOnly();
  view.hand = {
    id: e.pointerId,
    at: i,
    first: i,
    x: e.clientX,
    y: e.clientY,
    x0: e.clientX,
    y0: e.clientY,
    mode: view.tool,
    what,
    v,
    drawn: false,
    held: false,
    touch: e.pointerType !== 'mouse',
    timer: 0,
    t: performance.now(),
    h: view.game.hist.length,
    slow: isSlowDouble && crossTaps,
    kind: view.tool === 'pepper' ? PLACES : v === null ? '' : lightFor(what, v),
  };
  if (v !== null) showFinger(i, view.hand.kind);
  if (crossTaps && v) view.hand.timer = setTimeout(hold, HOLD);
  if (needsLens() && view.hand.touch)
    view.hand.peek = setTimeout(() => {
      const h = view.hand;
      if (h && h.at === i && !h.held) showLens(i, h.x, h.y, h.kind);
    }, LENS_AFTER);
}

boardEl.addEventListener('pointerdown', e => {
  const isOtherButton = e.button === 2;
  if (isLocked() || (e.button && !isOtherButton) || performance.now() < view.readyAt) return;
  const i = squareAt(e.clientX, e.clientY);
  if (i < 0) return;
  view.touchedAt = performance.now();
  if (isAsking()) {
    if (isPicked(i)) return;
    dropQuestion();
    say(howManyLeft());
  }
  if (isOtherButton) return pressOtherButton(i);
  if (e.isPrimary) {
    down.clear();
    pinched = false;
  }
  down.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinched || (view.hand && landsSecond())) return;

  const { isDouble, isSlowDouble, off } = countTaps(i);
  // a double tap places her, and takes back what its first tap did. On a square that was crossed off, it only clears it
  if (isDouble && ((view.tool === 'cross' && !placesByButtonOnly()) || (view.tool === 'pepper' && off))) {
    follow(e.pointerId);
    return off ? sayCleared() : place(i, true, true);
  }
  if (isHinting()) E.closeHint();
  else if (isLit() && !lesson.step && !isStray(i)) plain();
  follow(e.pointerId);
  startHand(e, i, isSlowDouble);
  lean(i);
});

/** A finger that rolls over an edge is not sliding. */
const isStill = (h, x, y) => distance(x, y, h.x0, h.y0) < Math.min(MOVES_PX, squareWidth() * MOVES_SQUARES);

/** Two fingers that move want a closer look, not crosses. True when that is what e does. */
function startsPinch(e) {
  const isTapSoFar = owed || (view.hand && !view.hand.drawn && !view.hand.held);
  if (down.size < 2 || pinched || !isTapSoFar) return false;
  const [x, y] = down.get(e.pointerId) || [e.clientX, e.clientY];
  if (distance(e.clientX, e.clientY, x, y) <= Math.max(MOVES_PX, squareWidth() * MOVES_SQUARES)) return false;
  pinched = true;
  letGo();
  lastTap.i = -1;
  plain();
  return true;
}

/** The finger has come to square i, another one than before, or to -1, off the board. */
function enter(h, i) {
  if (h.held) {
    letGo();
    say(lesson.step ? 'Tap the bright square twice.' : howManyLeft());
    return;
  }
  // only the second step of the lesson is about sliding
  if (lesson.step && lesson.step !== 2) {
    h.at = i;
    clearTimeout(h.timer);
    return;
  }
  if (i < 0) {
    if (h.drawn) return;
    h.at = -1;
    clearTimeout(h.timer);
    return;
  }
  clearTimeout(h.timer);
  if (!h.drawn) {
    h.drawn = true;
    h.mode = 'cross';
    h.v ??= true;
    h.kind = lightFor(h.what, h.v);
    lastTap.i = -1;
    draw(h.first);
  }
  h.at = i;
  draw(i);
}

/** The finger has moved to x, y. A fast one skips squares: this walks the line between. */
function slideTo(h, x, y) {
  const fromX = h.x,
    fromY = h.y,
    steps = Math.max(1, Math.ceil(distance(x, y, fromX, fromY) / (squareWidth() / 2.5)));
  h.x = x;
  h.y = y;
  if (squareAt(x, y) === h.at) return;
  for (let k = 1; k <= steps && view.hand; k++) {
    const stepX = fromX + ((x - fromX) * k) / steps,
      stepY = fromY + ((y - fromY) * k) / steps,
      i = squareAt(stepX, stepY);
    if (i !== h.at && (h.drawn || !isStill(h, stepX, stepY))) enter(h, i);
  }
}

boardEl.addEventListener('pointermove', e => {
  if (startsPinch(e)) return;
  const h = view.hand;
  if (!h || e.pointerId !== h.id) return;
  const between = e.getCoalescedEvents?.(), // where it was since the last event
    was = h.at;
  if (!h.held && !isStill(h, e.clientX, e.clientY)) clearTimeout(h.timer); // on the way to a slide, not a guess
  const slide = () => {
    for (const p of between?.length ? between : [e]) {
      if (!view.hand) return;
      slideTo(h, p.clientX, p.clientY);
    }
  };
  if (squareAt(e.clientX, e.clientY) !== was || between?.length > 1) {
    if (h.held || lesson.step) slide();
    else E.stroke(slide, h.drawn);
  }
  if (!view.hand || h.at === was) return;
  showFinger(h.at, h.kind);
  if (needsLens() && h.touch && h.at >= 0) showLens(h.at, e.clientX, e.clientY, h.drawn ? '' : h.kind);
  else hideLens();
});

/** One finger less. */
const lifted = e => {
  down.delete(e.pointerId);
  if (!down.size) pinched = false;
};

boardEl.addEventListener('pointerup', e => {
  lifted(e);
  if (owed?.id === e.pointerId) {
    const h = owed;
    owed = null;
    view.touchedAt = performance.now();
    finish(h);
  } else if (view.hand?.id === e.pointerId) {
    view.touchedAt = performance.now();
    finish();
  }
});

boardEl.addEventListener('pointercancel', e => {
  lifted(e);
  if (owed?.id === e.pointerId) owed = null;
  else if (view.hand?.id === e.pointerId) letGo(true);
});

boardEl.addEventListener('contextmenu', e => e.preventDefault());

// no made-up mouse events and no focus after every tap: a third less work
boardEl.addEventListener(
  'touchstart',
  e => {
    if (e.cancelable) e.preventDefault();
  },
  { passive: false },
);

// otherwise a fast drag can swallow the next tap
boardEl.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

/** The same as a tap, for a press without a finger. */
function pressByClick(i) {
  if (!lesson.step && wish(i, CROSS) === null) return already(i);
  if (view.tool === 'pepper') return guess(i);
  if (lesson.step && i === lesson.aim) return place(i, false, true);
  const what = view.tool === 'maybe' && !lesson.step ? MAYBE : CROSS,
    v = wish(i, what);
  if (v !== null) mark([i], v, what);
}

/** VoiceOver, Switch Control and the like press a square without touching it. */
cellsEl.addEventListener('click', e => {
  const i = view.cells.indexOf(e.target.closest('.c'));
  if (i < 0 || isOver() || performance.now() - view.touchedAt < ECHO) return;
  if (isHinting()) E.closeHint();
  dropQuestion();
  pressByClick(i);
});
