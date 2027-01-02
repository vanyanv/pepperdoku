// A mark lands on the board: a cross is stitched in, Pepper drops from above and everything around her feels it.
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { endLanding, isPlaying, startLanding } from './board-now.js';
import { loosenThreads, PEPPER_TIME, prepareRings, throwCrumbs } from './mark-effects.js';
import { flickEars, squeezeEyes } from './pepper-mood.js';
import { lookAtSquare, moveHerBody } from './pepper-on-board.js';
import { finishSewing } from './quilt-motion.js';
import { BOUNCY, restart, withoutSprings } from './springs.js';

const TOUCHES_DOWN = 125; // ms: Pepper's feet are on the square

/**
 * The mark that just landed. ui.moves.land, called by the files in board/.
 * @param {number} square
 * @param {boolean} isPepper
 * @param {HTMLElement} spare   the spare square that moves
 * @param {string} place        where it lies, as a transform
 * @returns {Animation}
 */
export function land(square, isPepper, spare, place) {
  finishSewing();
  endLanding();
  const mark = E.G.st[square];
  lookAtSquare(square);
  if (!isPepper && mark === 1) loosenThreads([square]);
  const animations = isPepper ? landPepper(square, spare, place) : [landCross(spare, place)];
  startLanding(square, mark, animations);
  return animations[0];
}

const landCross = (spare, place) =>
  spare.animate(
    withoutSprings([
      { transform: `${place} scale(1.7) rotate(-28deg)`, opacity: 1, easing: BOUNCY },
      { transform: `${place} scale(1) rotate(0deg)`, opacity: 1 },
    ]),
    260,
  );

function landPepper(square, spare, place) {
  const game = E.G,
    { n } = game,
    lightRings = prepareRings(square, game);
  setTimeout(() => {
    if (isPlaying(game) && game.st[square] === 2) touchDown(square, game, lightRings);
  }, TOUCHES_DOWN);
  const real = $('#cells').children[Math.floor(square / n)]?.children[square % n],
    hiding = real?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: PEPPER_TIME + 110 });
  const at = (move, rest) => ({ transform: `${place} ${move}`.trim(), opacity: 1, ...rest });
  const falling = spare.animate(
    [
      at('translateY(-150%) scale(1.5,1.7) rotate(-9deg)', { easing: 'cubic-bezier(.5,0,.9,.6)' }),
      at('translateY(8%) scale(1.42,.66)', { offset: 0.206, easing: 'ease-out' }),
      at('translateY(-13%) scale(.9,1.2)', { offset: 0.378, easing: 'ease-in-out' }),
      at('translateY(2%) scale(1.08,.94)', { offset: 0.537 }),
      at('', { offset: 0.688 }),
      at(''),
    ],
    { duration: PEPPER_TIME + TOUCHES_DOWN },
  );
  return [falling, hiding];
}
/** The board gives way under her, light and crumbs, and the big Pepper is glad. */
function touchDown(square, game, lightRings) {
  restart(
    $('#play .spot'),
    [
      { translate: '0 0', easing: 'ease-out' },
      { translate: '0 5px', offset: 0.13, easing: 'ease-out' },
      { translate: '0 -2px', offset: 0.27, easing: 'ease-out' },
      { translate: '0 0', offset: 0.4 },
      { translate: '0 0' },
    ],
    PEPPER_TIME,
    'linear',
  );
  lightRings();
  throwCrumbs(square, game.n);
  if (!game.won) {
    moveHerBody(
      [
        { translate: '0 0', scale: '1 1' },
        { translate: '0 3%', scale: '1.04 .95', offset: 0.18 },
        { translate: '0 -5%', scale: '.97 1.05', offset: 0.5 },
        { translate: '0 1%', scale: '1.02 .98', offset: 0.8 },
        { translate: '0 0', scale: '1 1' },
      ],
      PEPPER_TIME,
    );
    squeezeEyes(300);
    flickEars(0.14);
  }
  restart($('#found'), [{ scale: '1.18 1.14' }, { scale: '1' }], 420, BOUNCY);
}
