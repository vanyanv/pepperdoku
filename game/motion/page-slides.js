// How a whole page comes and goes: up from below over the one before, or down and away.
import { clamp } from '../lib/math.js';
import { currentScreen } from '../ui/current-screen.js';
import { afterPaint } from '../ui/after-paint.js';
import { EASE } from './easings.js';
import { untilSettled, whenOver } from './passing-changes.js';
import { animate } from './springs.js';

/** What a board needs to arrive ends in one moment, so many ms after the tap. */
export const BOARD_ARRIVES = 700;
/** And the page that was left is put away after that: each of these costs the page a few frames, and nothing may cost any while the quilt comes together. */
export const BOARD_IS_IN = BOARD_ARRIVES + 60;
const STEPPED_BACK = 'translateY(-16%) scale(.95)';

/* ---------- the one that is on its way ---------- */
let onItsWay = { screen: null, below: () => 0 };
const follow = (screen, below) => {
  onItsWay = { screen, below };
};
/** How much of the height this screen is still below its place, 0 to 1, so that leaving or coming back early goes on from there. usual: when it isn't moving. */
export const howFarBelow = (screen, usual) => (onItsWay.screen === screen ? clamp(onItsWay.below(), 0, 1) : usual);
const progressOf = animation => animation.effect.getComputedTiming().progress ?? 1;

/* ---------- coming ---------- */
/** Every page comes up from below, over the one before. from: how far below it is now. */
export function slideUp(next, before, from) {
  animate(before, [{ transform: 'none' }, { transform: STEPPED_BACK }], 240, EASE.out, 0, { fill: 'none' });
  const coming = next.animate([{ transform: `translateY(${from * 100}%)` }, { transform: 'none' }], {
    duration: 220,
    easing: EASE.out,
  });
  follow(next, () => from * (1 - progressOf(coming)));
  return whenOver(coming, () => coming.cancel());
}
/** A board that doesn't come from home slides in like any page, but all of it ends with the quilt. */
export function slideBoardUp(board, before, from) {
  const leaving = before.animate(
    [
      { transform: 'none', easing: EASE.out },
      { transform: STEPPED_BACK, offset: 240 / BOARD_IS_IN },
      { transform: STEPPED_BACK },
    ],
    BOARD_IS_IN,
  );
  whenOver(leaving, () => leaving.cancel());
  const coming = board.animate(
    [
      { transform: `translateY(${from * 100}%)`, easing: EASE.out },
      { transform: 'none', offset: 220 / BOARD_IS_IN },
      { transform: 'none' },
    ],
    BOARD_IS_IN,
  );
  follow(board, () => from * (1 - (progressOf(coming) * BOARD_IS_IN) / 220));
  return whenOver(coming, () => coming.cancel());
}

/** The next color rises from below; what stands on it is moved by somebody else. Gives the color, and its animation. */
function raiseColor(screen, duration, all, put) {
  const color = Object.assign(document.createElement('div'), { className: 'inkin' });
  screen.style.background = 'transparent';
  put(color);
  const rising = color.animate(
    [
      { transform: 'translateY(100%)', easing: EASE.out },
      { transform: 'none', offset: duration / all },
      { transform: 'none' },
    ],
    all,
  );
  follow(screen, () => (color.isConnected ? 1 - (progressOf(rising) * all) / duration : 0));
  const takeAway = () => {
    screen.style.background = '';
    color.remove();
  };
  return { rising, takeAway };
}
/** Under the things on the screen. */
export function raiseColorIn(screen, duration) {
  const { rising, takeAway } = raiseColor(screen, duration, duration, color => screen.prepend(color));
  setTimeout(untilSettled(takeAway), 640); // that lays the page out, so it waits until the card on it lies still, too
  return rising;
}
/** Behind the screen and not in it, for one whose own things aren't shown yet. It stays for `all` ms. */
export function raiseColorBehind(screen, duration, all) {
  const { rising, takeAway } = raiseColor(screen, duration, all, color => {
    color.style.cssText = `z-index:5;--ink:${screen.style.getPropertyValue('--ink')}`;
    screen.before(color);
  });
  return whenOver(rising, takeAway);
}

/* ---------- going ---------- */
/** The page that goes lies over the one that comes. */
export function layOver(before, next) {
  before.style.zIndex = 6;
  next.style.zIndex = 1;
}
/** It has gone, and lies under everything again. */
export function layUnder(before) {
  if (currentScreen !== before) before.style.zIndex = 0;
}
/** When ui/show-screen.js has put the page away, however long that takes: until then it has to stay down. */
export const whenPutAway = (animation, work) =>
  animation.addEventListener('finish', () => afterPaint(() => afterPaint(work)));

/** The page falls away. from: how far below its place it is now. */
export function fallAway(before, next, from) {
  layOver(before, next);
  const falling = before.animate([{ transform: `translateY(${from * 100}%)` }, { transform: 'translateY(100%)' }], {
    duration: 210 - 110 * from,
    easing: EASE.leave,
    fill: 'forwards',
  });
  follow(before, () => from + (1 - from) * progressOf(falling));
  whenPutAway(
    falling,
    untilSettled(() => {
      falling.cancel();
      layUnder(before);
    }),
  );
  return falling;
}
