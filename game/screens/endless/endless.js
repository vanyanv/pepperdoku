// Endless: a new board of the size and kind you like.
import { formatNumber } from '../../lib/numbers.js';
import { formatClock } from '../../lib/dates.js';
import { pageHead } from '../../parts/page-head.js';
import { E } from '../../state/game.js';
import { VIEW, goHome } from '../../ui/open-screen.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { pepperOnTop } from '../../parts/pepper-pictures.js';
import { currentScreen } from '../../ui/current-screen.js';

/** [value in the save, words] */
const TIERS = [
  [2, 'Easy'],
  [3, 'Medium'],
  [4, 'Hard'],
];
/** The next board is made ahead, but not before the page lies still, and not at every step of somebody who tries all sizes. */
const MAKE_AFTER_OPENING = 700,
  MAKE_AFTER_PICK = 400;

/** field: of the saved endless settings. options: [value, words, words to read aloud] */
const strip = (field, options, name) =>
  `<div class="seg" role="radiogroup" aria-label="${name}">${options.map(([value, title, aloud]) => `<button role="radio" data-e="${field}" data-v="${value}" aria-checked="${E.S.endless[field] === value}" ${aloud ? `aria-label="${aloud}"` : ''}>${title}</button>`).join('')}</div>`;

function note() {
  const { n } = E.S.endless,
    best = E.S.fast[n];
  return best ? `Your quickest ${n} by ${n} took ${formatClock(best)}.` : `A new ${n} by ${n}, just for you.`;
}
function wire(screen) {
  let timer = setTimeout(E.bakeEndless, MAKE_AFTER_OPENING);
  onEach(screen, '[data-e]', button => {
    const { e: field, v: value } = button.dataset;
    E.S.endless[field] = +value;
    E.save();
    feel('selection', 1);
    screen.querySelectorAll(`[data-e=${field}]`).forEach(e => e.setAttribute('aria-checked', e === button));
    screen.querySelector('.slab i').textContent = note();
    clearTimeout(timer);
    timer = setTimeout(() => currentScreen === screen && E.bakeEndless(), MAKE_AFTER_PICK);
  });
}

VIEW.endless = () => {
  const waiting = E.S.cur.e?.lv,
    sizes = E.SIZES.map(n => [n, `${n}<small>by ${n}</small>`, `${n} by ${n}`]);
  return {
    ink: 'pink',
    title: 'Endless',
    note: note(),
    start: () => goHome(2),
    body: `<div class="list plain">${pageHead('Endless', pepperOnTop('yarn', 88, -18), 'pink')}<h3 class="cap">How big</h3>${strip('n', sizes, 'How big')}<h3 class="cap">How hard</h3>${strip('tier', TIERS, 'How hard')}<div class="line"><span>Puzzles solved</span><b>${formatNumber(E.S.endless.won)}</b></div></div>`,
    acts: waiting
      ? [
          [`Carry on, ${waiting.n} by ${waiting.n}`, () => E.playEndless(), 'go'],
          ['New board', () => E.playEndless(true)],
        ]
      : [['Play', () => E.playEndless(true), 'go']],
    wire,
  };
};
