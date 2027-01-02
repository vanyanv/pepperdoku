// From the poster on home to the board: she stays, everything around her changes.
import { $, $$ } from '../lib/dom.js';
import { wideWindow } from '../ui/display-mode.js';
import { fitScreen } from '../ui/text-fit.js';
import { EASE } from './easings.js';
import { rig } from './living-pepper.js';
import { BOARD_ARRIVES } from './page-slides.js';
import { whenOver } from './passing-changes.js';
import { app, boxOf } from './places.js';
import { sew } from './quilt-motion.js';
import { animate, BOUNCY, growIn, slideIn, SOFT } from './springs.js';

const TOGETHER = { end: BOARD_ARRIVES },
  at = ms => ms / BOARD_ARRIVES;

/** Only the first poster has her and the number of the level; from any other one she comes up behind the board. */
export function carryToBoard(board, home) {
  if (wideWindow.matches) fitScreen(home); // on a computer the board is wider than the posters, and the number has just moved with it
  const poster = $('.p-level.on'),
    from = poster?.querySelector('.pep'),
    to = board.querySelector('#watch .pep'),
    number = poster?.querySelector('.fit'),
    name = $('#name'),
    // all reads first
    fromBox = from && to && boxOf(from),
    toBox = fromBox && boxOf(to),
    numberBox = number && boxOf(number),
    nameBox = number && boxOf(name);
  if (to) rig.mount(to); // it measures, too
  if (fromBox) {
    board.classList.add('coming'); // she comes from outside of her corner
    pepperFlies(from, to, fromBox, toBox);
  } else slideIn(to, '0 60%', 420, BOUNCY, 60, TOGETHER);
  if (number) numberFlies(number, numberBox, nameBox);
  const naming = animate(
    name,
    [
      { scale: '1.35 .8', opacity: 0 },
      { scale: '1.35 .8', opacity: 0, offset: at(90), easing: BOUNCY },
      { opacity: 0, offset: at(130) },
      { opacity: 1, offset: at(190) },
      { scale: '1', opacity: 1, offset: at(510) },
      { scale: '1', opacity: 1 },
    ],
    BOARD_ARRIVES,
    'linear',
  );
  whenOver(naming, () => board.classList.remove('coming'));
  slideIn($('#play .bar'), '0 -140%', 320, SOFT, 40, TOGETHER);
  slideIn($('#play .spot'), '0 105%', 330, EASE.out, 0, TOGETHER);
  $$('#mode button').forEach((button, i) => slideIn(button, '0 260%', 320, SOFT, 40 + i * 24, TOGETHER));
  growIn($('#play .talk'), '0', 360, SOFT, 200, TOGETHER);
  slideIn($('#play .under'), '0 120%', 320, SOFT, 50, TOGETHER);
  sew(90, false, BOARD_ARRIVES);
}
/** She goes from the poster to her corner, as the same Pepper. */
function pepperFlies(from, to, fromBox, toBox) {
  from.style.visibility = 'hidden';
  to.style.transformOrigin = '0 0';
  const asBefore = `translate(${fromBox.x - toBox.x}px,${fromBox.y - toBox.y}px) scale(${fromBox.w / toBox.w})`,
    flying = animate(to, [{ transform: asBefore }, { transform: 'none' }], 430, SOFT, 0, TOGETHER);
  whenOver(flying, () => {
    from.style.visibility = '';
    to.style.transformOrigin = '';
    flying.cancel();
  });
}
/** The large number shrinks into the name of the board. */
function numberFlies(number, from, to) {
  const copy = number.cloneNode(true);
  copy.className = 'fit flown';
  copy.style.cssText = `left:${from.x}px;top:${from.y}px;width:${from.w}px;height:${from.h}px;right:auto;bottom:auto`;
  app.append(copy);
  number.style.visibility = 'hidden';
  const flying = copy.animate(
    [
      { transform: 'none', opacity: 1, easing: EASE.out },
      { opacity: 1, offset: at(100) },
      {
        transform: `translate(${to.x + 14 - from.x}px,${to.y - from.y}px) scale(${to.h / from.h})`,
        opacity: 0,
        offset: at(300),
      },
      { transform: 'none', opacity: 0 },
    ],
    BOARD_ARRIVES,
  );
  whenOver(flying, () => {
    copy.remove();
    number.style.visibility = '';
  });
}
