// Everything that moves in the everyday game. main.js fetches this once the first screen stands, so it costs the start nothing.
// The screens know it only through ui.moves: while `on` is false, before this file is here or for somebody who asked for less motion, they do without.
//   alive.js   Pepper breathes, blinks, looks where you touch, dozes off          arrive.js  from screen to screen, swipes, tabs
//   sewn.js    the board: quilt, crosses, Pepper found, a slip, all found          prize.js   the poster after a board, outfits, sheets
//   moment.js  the win: the last Pepper's square opens into the poster, and treats fill their row (moment.css)
//   moves.js   springs, and the canvas for what flies                              motion.css what moves by itself
//   feel.js    the album, one card, the wardrobe: what you own is a treat to go through
import { E } from './engine.js';
import * as ui from './ui.js';
import { awake, mine, rig } from './alive.js';
import { enter, home, settle } from './arrive.js';
import { hop, land } from './sewn.js';
import { MAKE, opening } from './moment.js';
import { dress, ended, sheet } from './prize.js';
import { $$, fx } from './moves.js';
import { toss } from './feel.js';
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
