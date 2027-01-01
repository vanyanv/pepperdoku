// Everything that moves in the everyday game. main.js fetches this once the first screen stands, so it costs the start nothing.
// The screens know it only through ui.moves: while `on` is false, before this file is here or for somebody who asked for less motion, they do without.
//   living-pepper.js   Pepper breathes, blinks, looks where you touch, dozes off          screen-changes.js  from screen to screen, swipes, tabs
//   board-motion.js    the board: quilt, crosses, Pepper found, a slip, all found          poster-motion.js   the poster after a board, outfits, sheets
//   win-moment.js  the win: the last Pepper's square opens into the poster, and treats fill their row (moment.css)
//   springs.js   springs, and the canvas for what flies                              motion.css what moves by itself
//   collection-motion.js    the album, one card, the wardrobe: what you own is a treat to go through
import { $$ } from '../lib/dom.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { awake, mine, rig } from './living-pepper.js';
import { enter, home, settle } from './screen-changes.js';
import { hop, land } from './board-motion.js';
import { MAKE, opening } from './win-moment.js';
import { dress, ended, sheet } from './poster-motion.js';
import { fx } from './springs.js';
import { toss } from './collection-motion.js';
const { calm, moves } = ui;

Object.assign(moves, {
  enter,
  land,
  hop,
  win: MAKE,
  opening,
  ended,
  dress,
  sheet,
  set,
  toss,
  rest: rig.stop,
  wake: () => rig.mount(mine()),
});
/** On, or off with nothing left behind. */
function set(on = !calm.matches) {
  moves.on = on;
  document.documentElement.classList.toggle('mx', on);
  if (on) {
    home();
    rig.mount(mine());
    awake();
  } else {
    settle();
    rig.stop();
    fx.clear();
    $$('#pager .fit,#pager .slab>*').forEach(e => {
      e.style.translate = '';
    });
  }
}
E.on('start', () => {
  if (moves.on && ui.cur.id === 'play') queueMicrotask(() => rig.mount(mine()));
});
calm.addEventListener?.('change', () => set());
set();
