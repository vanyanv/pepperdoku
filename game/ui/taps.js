// No tap is lost. While a screen slides in, a tap waits until it lies still and then presses what is there. Only two kinds are left out:
// the second tap of a double tap, and a tap in the first moment of a screen that came by itself, which was meant for the one before.
import { $ } from '../lib/dom.js';
import { app } from './app-element.js';
import { currentScreen } from './current-screen.js';
import { showPressed } from './pressed-look.js';

const DOUBLE_TAP = 260, // ms between two taps that are one double tap
  DOUBLE_TAP_NEAR = 30, // px
  SURPRISE = 200, // ms: nobody has aimed at something sooner than that
  BY_A_TAP = 900, // ms after a tap in which a new screen is no surprise
  LATE = 400, // ms after which a tap that waited takes what it finds
  FRAME = 16;
const BUTTON = 'button,a';

const now = () => performance.now();
let stillAt = 0, // when what is in front lies still
  changedAt = -1e9, // when something else came to the front
  surpriseUntil = 0,
  lastTap = { t: -1e9, x: 0, y: 0 },
  waiting = 0;
/** What to do with the finger that is down: 'no' nothing, 'later' wait for the screen, '' let it through. */
let verdict = null;

/** Something else is in front from now on, and it takes `ms` to arrive. */
export const holdTaps = (ms = 0) => {
  changedAt = now();
  stillAt = Math.max(stillAt, changedAt + ms);
  if (changedAt - lastTap.t > BY_A_TAP) surpriseUntil = changedAt + SURPRISE;
};
/** How many ms until what is in front lies still. */
export const untilStill = () => Math.max(0, stillAt - now());
/** A tap that itself brings up the next screen, before the click of it: that screen is no surprise. */
export const noteTap = event => {
  lastTap = { t: now(), x: event.clientX, y: event.clientY };
};
/** Is this tap so close to `before` ({ t, x, y }) in time and place that the two are one double tap? */
export const isDoubleTap = (event, before) =>
  now() - before.t < DOUBLE_TAP && Math.hypot(event.clientX - before.x, event.clientY - before.y) < DOUBLE_TAP_NEAR;

/** The screen or the sheet in front is still on its way: what is under a finger now isn't what will be there. */
const isSliding = () =>
  [currentScreen, $('#panel')].some(element =>
    element
      .getAnimations()
      .some(({ playState, effect }) => playState === 'running' && effect.getTiming().iterations !== Infinity),
  );
const stop = event => {
  event.stopPropagation();
  event.preventDefault();
};

function judge(event) {
  const time = now(),
    isOnBoard = event.target.closest('#board'); // the board sorts out its own taps
  if (changedAt >= lastTap.t && isDoubleTap(event, lastTap)) return 'no';
  if (isOnBoard) return '';
  if (time < surpriseUntil) return 'no';
  return time < stillAt ? 'later' : '';
}

/** Presses what is at this place once the screen in front lies still. */
function pressLater(x, y) {
  clearTimeout(waiting);
  const screen = currentScreen;
  const press = () => {
    if (currentScreen !== screen) return;
    const isLate = now() > stillAt + LATE;
    if (!isLate && isSliding()) {
      waiting = setTimeout(press, FRAME);
      return;
    }
    const button = document.elementFromPoint(x, y)?.closest(BUTTON);
    if (button) button.click();
    else if (!isLate) waiting = setTimeout(press, FRAME);
  };
  waiting = setTimeout(press, untilStill());
}

app.addEventListener(
  'pointerdown',
  event => {
    if (!event.isTrusted || event.button || !event.isPrimary) return;
    verdict = judge(event);
    if (verdict) stop(event);
    if (verdict !== 'no') showPressed(event.target.closest(BUTTON));
  },
  true,
);
app.addEventListener(
  'click',
  event => {
    if (!event.isTrusted || !event.detail) return; // from the keyboard, or from a script
    const was = verdict;
    verdict = '';
    if (was) stop(event);
    if (was === 'no') return;
    noteTap(event);
    if (was) pressLater(event.clientX, event.clientY);
  },
  true,
);
