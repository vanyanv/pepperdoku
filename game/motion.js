// Everything that moves in the everyday game. main.js fetches this once the first screen stands, so it costs the start nothing.
// The screens know it only through ui.moves: while `on` is false, before this file is here or for somebody who asked for less motion, they do without.
//   alive.js   Pepper breathes, blinks, looks where you touch, dozes off          arrive.js  from screen to screen, swipes, tabs
//   sewn.js    the board: quilt, crosses, Pepper found, a slip, all found          prize.js   the poster after a board, outfits, sheets
//   moves.js   springs, and the canvas for what flies                              motion.css what moves by itself
import { E } from './engine.js';
import * as ui from './ui.js';
import { awake, mine, rig } from './alive.js';
import { enter, home, settle } from './arrive.js';
import { hop, land, sew } from './sewn.js';
import { dress, ended, sheet } from './prize.js';
import { $$, fx, later } from './moves.js';
const { calm, moves } = ui;

Object.assign(moves, { enter, land, hop, ended, dress, sheet, set });
/** On, or off with nothing left behind. */
function set(on = !calm.matches) {
  moves.on = on; document.documentElement.classList.toggle('mx', on);
  if (on) { home(); rig.mount(mine()); awake(); } else { settle(); rig.stop(); fx.clear(); $$('#pager .fit,#pager .slab>*').forEach(e => { e.style.translate = ''; }); }
}
E.on('start', () => { if (moves.on && ui.cur.id === 'play') queueMicrotask(() => rig.mount(mine())); });
E.on('rushclear', () => later(sew, 0));
calm.addEventListener?.('change', () => set());
set();
