// Everything that moves in the everyday game. main.js fetches this once the first screen stands, so it costs the start nothing.
// The screens know it only through ui.moves: while `on` is false, before this file is here or for somebody who asked for less motion, they do without.
//   Tools      springs.js, easings.js, places.js, flying-bits.js, sky-canvas.js
//   Pepper     living-pepper.js: breathes, blinks, looks where you touch. pepper-sleep.js: dozes off
//   Screens    screen-changes.js: how one becomes the next
//   The board  board-motion.js: quilt, crosses, Pepper found, a slip, all found. message-strip-motion.js: the line over it
//   The win    win-moment.js: the last Pepper's square opens into the poster. poster-motion.js: every other poster after a board. treats-motion.js: the row of treats
//   One screen home-motion.js, album-motion.js, card-motion.js, wardrobe-motion.js, sheet-motion.js
//   card-film.js, a film that fills the screen, is loaded by the screens that show one
//   motion.css, effects.css: what moves by itself, and how the things made here look
import { E } from '../state/game.js';
import { calm } from '../ui/display-mode.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import './board-motion.js';
import { tossCard } from './card-motion.js';
import { clearSky } from './flying-bits.js';
import { hop } from './heads-motion.js';
import { clearDepth, rememberLevel } from './home-motion.js';
import { land } from './landing.js';
import { rig } from './living-pepper.js';
import './message-strip-motion.js';
import { settle } from './passing-changes.js';
import { awake } from './pepper-sleep.js';
import { posterArrives } from './poster-motion.js';
import { enter } from './screen-changes.js';
import { sheetRises } from './sheet-motion.js';
import { showOutfit } from './wardrobe-motion.js';
import { opening, POSTER_MADE } from './win-moment.js';

// Short names: the screens call them through ui.moves.
Object.assign(moves, {
  enter,
  land,
  hop,
  win: POSTER_MADE,
  opening,
  ended: posterArrives,
  dress: showOutfit,
  sheet: sheetRises,
  set: setMotion,
  toss: tossCard,
  rest: rig.stop,
  wake: rig.mountFront,
});

/** On, or off with nothing left behind. */
function setMotion(isOn = !calm.matches) {
  moves.on = isOn;
  document.documentElement.classList.toggle('mx', isOn);
  if (isOn) {
    rememberLevel();
    rig.mountFront();
    awake();
  } else {
    settle();
    rig.stop();
    clearSky();
    clearDepth();
  }
}
E.on('start', () => {
  if (moves.on && currentScreen.id === 'play') queueMicrotask(rig.mountFront);
});
calm.addEventListener?.('change', () => setMotion());
setMotion();
