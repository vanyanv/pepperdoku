// The heads on the board aren't stickers: now and then one of them moves, and when all are found they hop.
import { $, $$ } from '../lib/dom.js';
import { randomItem } from '../lib/random.js';
import { E } from '../state/game.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { endLanding, landingNow } from './board-now.js';
import { EASE } from './easings.js';
import { mood } from './pepper-mood.js';
import { moveHerBody } from './pepper-on-board.js';
import { animate, timeline } from './springs.js';
import { SQUARE_OPENS } from './win-moment.js';

let moving = []; // on the squares themselves, which are used again for the next board
function stopHeads() {
  moving.forEach(animation => animation?.cancel());
  moving = [];
}
E.on('start', stopHeads);

setInterval(() => {
  if (
    !moves.on ||
    currentScreen.id !== 'play' ||
    document.hidden ||
    !E.G ||
    E.over ||
    landingNow() ||
    !$('#sheet').hidden
  )
    return;
  const heads = $$('#cells .c.p');
  if (!heads.length) return;
  moving = [
    animate(
      randomItem(heads),
      [
        { transform: 'none' },
        { transform: 'translateY(-7%) rotate(-7deg)' },
        { transform: 'translateY(-7%) rotate(7deg)' },
        { transform: 'none' },
      ],
      620,
      'ease-in-out',
    ),
  ];
}, 1700);

/**
 * All found. The others hop once, from top to bottom, as if they were counted, and the last one is the last: she stays in the air for the moment in which
 * her square opens. If nothing opens (a race goes on, or the next board of a rush is waited for) she comes down again. ui.moves.hop, called by the files in board/.
 * @param {HTMLElement[]} cells   every square of the board
 */
export function hop(cells) {
  const game = E.G;
  if (!game) return;
  const isRush = !!E.R,
    landing = landingNow(),
    last = landing?.mark === 2 ? landing.square : -1,
    others = [...cells.keys()].filter(square => game.st[square] === 2 && square !== last),
    step = isRush ? 16 : Math.min(50, 300 / Math.max(1, others.length)),
    sheJumps = SQUARE_OPENS - 130,
    all = isRush ? 60 + others.length * step + 230 : sheJumps + 430; // they start now and end together
  stopHeads();
  moving = others.map((square, i) => {
    const at = 40 + i * step;
    return timeline(cells[square], all, [
      { transform: 'none', at, easing: EASE.out },
      { transform: 'translateY(-34%) scale(1.08)', at: at + 104, easing: EASE.fall },
      { transform: 'none', at: at + 230 },
    ]);
  });
  if (last >= 0 && !isRush) {
    setTimeout(() => {
      if (landingNow() === landing) endLanding(); // from here on it is her own square that moves
    }, sheJumps);
    const inTheAir = { transform: 'translateY(-30%) scale(1.25)' };
    moving.push(
      timeline(cells[last], all, [
        { transform: 'none', at: sheJumps, easing: EASE.out },
        { ...inTheAir, at: SQUARE_OPENS },
        { ...inTheAir, at: SQUARE_OPENS + 160, easing: EASE.fall },
        { transform: 'none', at: all },
      ]),
    );
  }
  moving.forEach(animation => animation.play());
  mood.isHappy = true;
  setTimeout(() => {
    mood.isHappy = false;
  }, 900);
  moveHerBody(
    [
      { translate: '0 0' },
      { translate: '0 -5.5%', scale: '.97 1.05' },
      { translate: '0 0' },
      { translate: '0 -3.5%' },
      { translate: '0 0' },
    ],
    700,
  );
}
