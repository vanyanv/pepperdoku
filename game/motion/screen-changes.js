// From screen to screen. Decides which way the next one comes: each way is in a file of its own.
//   page-slides.js    up from below, or down and away    home-to-board.js  the poster becomes the board    win-moment.js  a square opens into the poster
//   home-motion.js    back home                          card-turn.js      a card of the album opens       page-arrivals.js  what is on the page follows
//   passing-changes.js  what all of them have put on the page for a moment, and how it comes off
import { $ } from '../lib/dom.js';
import { currentScreen } from '../ui/current-screen.js';
import { afterPaint } from '../ui/after-paint.js';
import { backToAlbum, forgetCard, keepAlbum, moveAlbumAside, openCard } from './card-turn.js';
import { EASE } from './easings.js';
import { clearSky } from './flying-bits.js';
import { fallToHome } from './home-motion.js';
import { carryToBoard } from './home-to-board.js';
import { pepperInFront, rig } from './living-pepper.js';
import { piecesArrive } from './page-arrivals.js';
import { BOARD_ARRIVES, BOARD_IS_IN, howFarBelow, raiseColorBehind, slideBoardUp, slideUp } from './page-slides.js';
import { onceOnItsWay, settle, whenOver } from './passing-changes.js';
import { awake } from './pepper-sleep.js';
import { app } from './places.js';
import { sew } from './quilt-motion.js';
import { BOUNCY, slideIn } from './springs.js';
import { finishMoment, isWinMoment, openMoment } from './win-moment.js';

const OPENINGS = ['open', 'haul'];
let pressed = null; // what was tapped last
app.addEventListener(
  'click',
  event => {
    pressed = event.target.closest('.kard,[data-p],button');
  },
  true,
);

/** She doesn't go on breathing on a screen that is away. */
const stopPepperElsewhere = () => {
  if (rig.host && !currentScreen.contains(rig.host)) rig.stop();
};

/**
 * ui.moves.enter, called by ui/show-screen.js with the next screen in its place already.
 * @param {HTMLElement} next
 * @param {HTMLElement} before
 * @param {boolean} isBack   one step back, and not further in
 * @returns {Animation} when it ends, the screen before is put away
 */
export function enter(next, before, isBack) {
  // where both are now, before settle() takes everything off
  const beforeIsBelow = howFarBelow(before, 0),
    nextIsBelow = howFarBelow(next, 1);
  settle();
  clearSky();
  moveAlbumAside(next);
  if (OPENINGS.includes(next.id)) return enterOpening(next, isBack);
  awake();
  if (isWinMoment(next, before)) {
    // the board stays where it is, and the poster comes out of it
    afterPaint(rig.stop);
    return whenOver(openMoment(next), finishMoment);
  }
  if (next.id === 'play' && before.id === 'home') {
    onceOnItsWay(next, [next], () => carryToBoard(next, before));
    return whenOver(raiseColorBehind(next, 190, BOARD_IS_IN), stopPepperElsewhere);
  }
  const [coming, onItsWay] = change(next, before, beforeIsBelow, nextIsBelow, isBack);
  onceOnItsWay(next, unseenAtFirst(next, isBack), () => {
    onItsWay?.();
    if (!isBack) piecesArrive(next);
    const pep = next.id !== 'end' && pepperInFront(); // on that one she comes alive once she has landed: poster-motion.js
    if (pep) rig.mount(pep);
    else rig.stop();
  });
  return whenOver(coming, stopPepperElsewhere);
}
/** An opening moves by itself, and so does what was in it: nothing of ours comes near them. */
function enterOpening(next, isBack) {
  rig.stop();
  return next.animate([{ transform: `translateY(${isBack ? -100 : 100}%)` }, { transform: 'none' }], {
    duration: 220,
    easing: EASE.arrive,
  });
}
function unseenAtFirst(next, isBack) {
  if (isBack || next.id === 'end') return [];
  if (next.id === 'play') return next.children;
  return next.querySelector(':scope>.in')?.children || [];
}
/** The way of the next screen: its animation, and what has to happen once it is on its way. */
function change(next, before, beforeIsBelow, nextIsBelow, isBack) {
  if (next.id === 'play') return [slideBoardUp(next, before, nextIsBelow), boardArrives];
  if (next.id === 'one') {
    forgetCard();
    if (before.id === 'album') keepAlbum();
    if (pressed?.matches('.kard') && before.contains(pressed)) {
      const card = pressed;
      pressed = null;
      return openCard(next, card);
    }
  }
  if (next.id === 'album' && before.id === 'one' && isBack) return [backToAlbum(next, before)];
  if (next.id === 'home') return fallToHome(next, before, beforeIsBelow);
  return [slideUp(next, before, nextIsBelow)];
}
/** A board that doesn't come from home. */
function boardArrives() {
  sew(120, false, BOARD_ARRIVES);
  slideIn($('#watch .pep'), '0 60%', 420, BOUNCY, 90, { end: BOARD_ARRIVES });
}
