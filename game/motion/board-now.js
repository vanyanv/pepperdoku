// What the files about the board know together: where its squares are, whether it is still the same board, and which mark is just landing on it.
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { onResize } from '../ui/window-size.js';
import { app } from './places.js';

/** Is this game still the one on the screen? Asked again after every wait. */
export const isPlaying = game => moves.on && E.G === game && currentScreen.id === 'play';

/* ---------- where the squares are ---------- */
let place = null; // read once a board, and never in the middle of a move
/** It is somewhere else now, or another one. */
export const forgetPlace = () => {
  place = null;
};
onResize(forgetPlace);

/** From the layout, so a board that is just shaking doesn't change it. */
function measure() {
  const board = $('#board');
  let x = board.clientLeft,
    y = board.clientTop;
  for (let e = board; e && e !== app; e = e.offsetParent) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y, width: board.clientWidth };
}
/** The middle of a square, seen from the corner of the app. */
export function middleOf(square) {
  place ||= measure();
  const n = E.G?.n || 8,
    size = place.width / n;
  return { x: place.x + ((square % n) + 0.5) * size, y: place.y + (Math.floor(square / n) + 0.5) * size };
}

/* ---------- the mark that is landing ----------
   It is a spare square that moves over the board. The real one is there already, and waits under it unseen when it is Pepper. */
let landing = null;
/** { square, mark } of the one that is landing now, or null. mark: what it was when it started, 1 a cross, 2 Pepper. */
export const landingNow = () => landing;
/** animations: the one of the spare square first, and the one that hides the real square. */
export function startLanding(square, mark, animations) {
  const mine = { square, mark, animations };
  landing = mine;
  animations[0].onfinish = () => {
    if (landing === mine) landing = null;
  };
}
/** The real square is what counts again. */
export function endLanding() {
  const ended = landing;
  landing = null;
  ended?.animations.forEach(animation => animation?.cancel());
}
