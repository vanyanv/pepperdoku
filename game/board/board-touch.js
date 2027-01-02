// Fingers and the mouse: tap, double tap, hold, slide, two thumbs, a pinch, and the magnifier on big boards.
import { clamp } from '../lib/math.js';
import { CROSS, EMPTY, MAYBE, PEPPER } from '../rules/board-logic.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { isLit, isStray, plain } from './board-highlight.js';
import { isHinting } from './hint-on-board.js';
import { boardEl, cellsEl, lensEl, lensPanes, pepperEl, pressEl } from './board-markup.js';
import { already, guess, mark, place, sayCleared, wish } from './board-moves.js';
import { lesson } from './board-slots.js';
import { classOf, squareAt } from './board-squares.js';
import { columnAt, isHardcore, isLocked, isOver, rowAt, view } from './board-state.js';
import { howManyLeft, placesByButtonOnly, say } from './board-words.js';
import { dropQuestion, isAsking, isPicked } from './hardcore-question.js';

const HOLD = 380,
  TWICE = 340;

let lastTap = { i: -1, t: 0, off: false }; // off: the square was crossed off before that tap

let owed = null,
  pinched = false;

const down = new Map(); // owed: the first of two fingers, still down. down: where each finger landed

function showFinger(i, kind) {
  // where the finger is: a white square that follows it, and on big boards a magnifier above it
  if (i < 0 || !view.game || view.game.st[i] === PEPPER) {
    pressEl.style.visibility = 'hidden';
    lensEl.style.visibility = 'hidden';
    return;
  }
  pressEl.className = kind;
  pressEl.style.transform = `translate(${columnAt(i) * 100}%,${rowAt(i) * 100}%)`;
  pressEl.style.visibility = 'visible';
}

const hideLens = () => {
  if (lensEl.style.visibility !== 'hidden') lensEl.style.visibility = 'hidden';
};

function showLens(i, x, y, kind) {
  const r = rowAt(i),
    c = columnAt(i);
  for (let k = 0; k < 9; k++) {
    const yy = r + ((k / 3) | 0) - 1,
      xx = c + (k % 3) - 1,
      off = xx < 0 || yy < 0 || xx >= view.size || yy >= view.size,
      j = yy * view.size + xx,
      k2 = off ? 'c off' : classOf(j) + (k === 4 && kind && view.game.st[j] !== PEPPER ? ' ' + kind : '');
    if (lensPanes[k].className !== k2) lensPanes[k].className = k2;
  }
  const L = 138,
    px = x - view.place.x,
    py = y - view.place.y;
  let lx = px - L / 2,
    ly = py - L - 46;
  if (ly < -view.place.top) {
    ly = Math.max(-view.place.top, py - L / 2);
    lx = px > view.place.w / 2 ? px - L - 56 : px + 56;
  } // no room above the finger: beside it
  lx = clamp(lx, 4 - view.place.left, view.place.room - view.place.left - L - 4);
  lensEl.style.transform = `translate(${lx | 0}px,${ly | 0}px)`;
  lensEl.style.visibility = 'visible';
}

export function letGo(more) {
  if (!more) owed = null;
  if (!view.hand) return;
  clearTimeout(view.hand.timer);
  clearTimeout(view.hand.peek);
  view.hand = null;
  pressEl.style.visibility = 'hidden';
  hideLens();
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

function draw(i) {
  // the finger drags across square i
  const st = view.game.st[i];
  if (st === PEPPER || view.game.bad[i]) return;
  if (view.hand.v ? (view.hand.what === CROSS ? st === CROSS : st !== EMPTY) : st !== view.hand.what) return;
  mark([i], view.hand.v, view.hand.what);
}

boardEl.addEventListener('pointerdown', e => {
  if (isLocked() || (e.button && e.button !== 2) || performance.now() < view.readyAt) return;
  const i = squareAt(e.clientX, e.clientY);
  if (i < 0) return;
  view.touchedAt = performance.now();
  if (isAsking()) {
    if (isPicked(i)) return;
    dropQuestion();
    say(howManyLeft());
  }
  if (e.button === 2) {
    if (!view.hand && !lesson.step) {
      const v = wish(i, MAYBE);
      if (isHinting()) E.closeHint();
      else plain();
      if (v !== null) mark([i], v, MAYBE);
    }
    return;
  } // the other button leaves a paw print, whatever tool is picked. It never guesses
  if (e.isPrimary) {
    down.clear();
    pinched = false;
  }
  down.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinched) return;
  if (view.hand?.drawn && performance.now() - view.hand.t < 200) {
    pinched = true;
    const more = view.game.hist.length > view.hand.h;
    letGo();
    if (more) E.undo();
    return;
  } // the first finger of a pinch was quicker than the second
  if (view.hand) {
    if (view.hand.drawn || view.hand.held) return;
    owed = view.hand;
    letGo(true);
  } // two thumbs tapping fast: neither tap is lost. The first one counts when it lifts, for two fingers that move are a pinch
  const again = lastTap.i === i && performance.now() - lastTap.t < TWICE,
    slow = !again && lastTap.i === i && !lastTap.off && performance.now() - lastTap.t < 700,
    off = again ? lastTap.off : view.game.st[i] === CROSS;
  lastTap = { i: again ? -1 : i, t: performance.now(), off };
  if (again && ((view.tool === 'cross' && !placesByButtonOnly()) || (view.tool === 'pepper' && off))) {
    try {
      boardEl.setPointerCapture(e.pointerId);
    } catch {}
    return off ? sayCleared() : place(i, true, true);
  } // a double tap places her, and takes back what its first tap did. On a square that was crossed off, it only clears it
  if (isHinting()) E.closeHint();
  else if (isLit() && !lesson.step && !isStray(i)) plain();
  try {
    boardEl.setPointerCapture(e.pointerId);
  } catch {}
  const what = lesson.step ? CROSS : view.tool === 'maybe' ? MAYBE : CROSS,
    v = lesson.step ? true : wish(i, what);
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
    slow: slow && view.tool === 'cross' && !placesByButtonOnly(),
  }; // slow: a double tap that took too long
  view.hand.kind = view.tool === 'pepper' ? 'gp' : v === null ? '' : v ? (what === MAYBE ? 'gm' : 'gx') : 'go';
  if (v !== null) showFinger(i, view.hand.kind);
  if (view.tool === 'cross' && v && !placesByButtonOnly())
    view.hand.timer = setTimeout(() => {
      const h = view.hand;
      if (!h || h.drawn || h.at !== h.first) return;
      h.held = true;
      lastTap.i = -1;
      showFinger(h.at, 'gp');
      hideLens();
      ui.feel('light');
      say(
        isHardcore() ? 'Lift to pick this square. Slide away to cancel.' : 'Lift to place her. Slide away to cancel.',
      );
    }, HOLD);
  if (view.size > 8 && view.hand.touch)
    view.hand.peek = setTimeout(() => {
      const h = view.hand;
      if (h && h.at === i && !h.held) showLens(i, h.x, h.y, h.kind);
    }, 110); // a quick tap needs no magnifier
  const lean = (columnAt(i) / (view.size - 1) - 0.5) * 2;
  if (!ui.calm.matches)
    pepperEl.style.transform = `translateX(${(lean * 7).toFixed(1)}px) rotate(${(lean * 2.2).toFixed(2)}deg)`;
});

const isStill = (h, x, y) => Math.hypot(x - h.x0, y - h.y0) < Math.min(10, (view.place.w / view.size) * 0.35); // a finger that rolls over an edge is not dragging

boardEl.addEventListener('pointermove', e => {
  if (down.size > 1 && !pinched && (owed || (view.hand && !view.hand.drawn && !view.hand.held))) {
    const [x, y] = down.get(e.pointerId) || [e.clientX, e.clientY];
    if (Math.hypot(e.clientX - x, e.clientY - y) > Math.max(10, (view.place.w / view.size) * 0.35)) {
      pinched = true;
      letGo();
      lastTap.i = -1;
      plain();
      return;
    }
  } // two fingers that move want a closer look, not crosses
  const h = view.hand;
  if (!h || e.pointerId !== h.id) return;
  const all = e.getCoalescedEvents?.(),
    was = h.at;
  if (!h.held && !isStill(h, e.clientX, e.clientY)) clearTimeout(h.timer); // on the way to a slide, not a guess
  const go = () => {
    for (const p of all?.length ? all : [e]) {
      if (!view.hand) return;
      const steps = Math.max(
          1,
          Math.ceil(Math.hypot(p.clientX - h.x, p.clientY - h.y) / (view.place.w / view.size / 2.5)),
        ),
        ox = h.x,
        oy = h.y;
      h.x = p.clientX;
      h.y = p.clientY;
      if (squareAt(h.x, h.y) === h.at) continue;
      for (let k = 1; k <= steps; k++) {
        // a fast finger skips squares: walk the line between
        const x = ox + ((h.x - ox) * k) / steps,
          y = oy + ((h.y - oy) * k) / steps,
          i = squareAt(x, y);
        if (i === h.at || (!h.drawn && isStill(h, x, y))) continue;
        if (h.held) {
          letGo();
          return say(lesson.step ? 'Tap the bright square twice.' : howManyLeft());
        }
        if (lesson.step && lesson.step !== 2) {
          h.at = i;
          clearTimeout(h.timer);
          continue;
        }
        if (i < 0) {
          if (!h.drawn) {
            h.at = -1;
            clearTimeout(h.timer);
          }
          continue;
        }
        clearTimeout(h.timer);
        if (!h.drawn) {
          h.drawn = true;
          h.mode = 'cross';
          h.v ??= true;
          h.kind = h.v ? (h.what === MAYBE ? 'gm' : 'gx') : 'go';
          lastTap.i = -1;
          draw(h.first);
        }
        h.at = i;
        draw(i);
        if (!view.hand) return;
      }
    }
  };
  if (squareAt(e.clientX, e.clientY) !== was || all?.length > 1) {
    if (h.held || lesson.step) go();
    else E.stroke(go, h.drawn);
  }
  if (!view.hand || h.at === was) return;
  showFinger(h.at, h.kind);
  if (view.size > 8 && h.touch && h.at >= 0) showLens(h.at, e.clientX, e.clientY, h.drawn ? '' : h.kind);
  else hideLens();
});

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

boardEl.addEventListener(
  'touchstart',
  e => {
    if (e.cancelable) e.preventDefault();
  },
  { passive: false },
); // no made-up mouse events and no focus after every tap: a third less work

boardEl.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); // otherwise a fast drag can swallow the next tap

/** VoiceOver, Switch Control and the like press a square without touching it. */
cellsEl.addEventListener('click', e => {
  const i = view.cells.indexOf(e.target.closest('.c'));
  if (i < 0 || isOver() || performance.now() - view.touchedAt < 900) return;
  if (isHinting()) E.closeHint();
  dropQuestion();
  pressByClick(i);
});

const pressByClick = i => {
  if (!lesson.step && wish(i, CROSS) === null) return already(i);
  if (view.tool === 'pepper') return guess(i);
  if (lesson.step && i === lesson.aim) return place(i, false, true);
  const what = view.tool === 'maybe' && !lesson.step ? MAYBE : CROSS,
    v = wish(i, what);
  if (v !== null) mark([i], v, what);
};
