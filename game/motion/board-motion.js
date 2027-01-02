// What the board does when something happens in the game: a new board, marks that change, a slip, the end. Each movement has its own file:
//   quilt-motion.js  the quilt is sewn together   landing.js  one mark lands   mark-effects.js  threads, light, crumbs
//   lost-heart.js    a heart falls down           heads-motion.js  the heads idle, and hop when all are found
import { DAY_INKS } from '../data/inks.js';
import { $, $$ } from '../lib/dom.js';
import { whenIdle } from '../lib/waiting.js';
import { E } from '../state/game.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { afterPaint } from '../ui/after-paint.js';
import { endLanding, forgetPlace, isPlaying, landingNow, middleOf } from './board-now.js';
import { clearSpares } from './board-spares.js';
import { clearSky } from './flying-bits.js';
import { heartHalves, tearHeart } from './lost-heart.js';
import { loosenThreads, prepareMarkEffects } from './mark-effects.js';
import { flickEars, squeezeEyes } from './pepper-mood.js';
import { lookAtSquare, moveHerBody } from './pepper-on-board.js';
import { boxOf } from './places.js';
import { finishSewing, isSewing, sew } from './quilt-motion.js';
import { restart } from './springs.js';

const CROSS = 1; // what a square has in E.G.st

/** Nothing of the last board stays on the next one. */
function sweep() {
  endLanding();
  clearSpares();
}

let preparing = 0;
E.on('start', () => {
  forgetPlace();
  sweep();
  clearTimeout(preparing);
  preparing = setTimeout(() => whenIdle(prepare, 2000, 200), 1000);
  if (!moves.on || !E.R?.n || currentScreen.id !== 'play') return;
  // The next board of a rush. In this picture the last color still covers the board.
  clearSky();
  const game = E.G;
  afterPaint(() => isPlaying(game) && sew(0, true));
});
/** What lies on the board unseen is made while it is quiet. */
function prepare() {
  if (!isPlaying(E.G) || landingNow() || isSewing()) return;
  prepareMarkEffects();
  heartHalves();
  middleOf(0);
}
E.on('quit', () => {
  finishSewing();
  sweep();
});

E.on('cells', ({ list, why }) => {
  // Taken back, or something more important: nothing may hang over the board that isn't there.
  const landing = landingNow();
  if (landing && (why === 'slip' || E.G?.st[landing.square] !== landing.mark)) endLanding();
  if (!moves.on || currentScreen.id !== 'play' || !list.length) return;
  lookAtSquare(list.at(-1));
  if (list.length < 2 || why === 'undo' || why === 'fill') return; // around a found Pepper ('fill') the rings say it
  const crosses = list.filter(square => E.G.st[square] === CROSS);
  if (crosses.length) loosenThreads(crosses);
});

E.on('slip', () => {
  const game = E.G;
  if (!isPlaying(game)) return;
  restart(
    $('#play .spot'),
    [0, -9, 8, -6, 4, -2, 0].map(x => ({ translate: `${x}px 0` })),
    300,
    'linear',
  );
  squeezeEyes(420);
  flickEars(-0.2);
  moveHerBody(
    [
      { rotate: '0deg' },
      { rotate: '-3deg', translate: '-2% 4%' },
      { rotate: '2.4deg', translate: '2% 4%' },
      { rotate: '-1.4deg', translate: '0 3%' },
      { rotate: '0deg', translate: '0 0' },
    ],
    520,
    '50% 70%',
  );
  setTimeout(() => {
    const heart = isPlaying(game) && $$('#lives svg')[Math.max(0, game.treats)];
    if (!heart) return;
    const isOnTomato = /tomato|ff5a36/.test($('#play').style.getPropertyValue('--ink'));
    tearHeart(boxOf(heart), isOnTomato ? '#fff' : DAY_INKS.tomato);
  }, 20);
});
