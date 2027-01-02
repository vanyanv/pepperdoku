// The album: the cards are dealt onto the page, light runs over the rare ones, and the card under the finger leans towards it.
import { cardSmall } from '../art.js';
import { pieceById } from '../rules/piece-catalog.js';
import { feel } from '../ui/touch-feel.js';
import { moves } from '../ui/motion-slot.js';
import { $$ } from '../lib/dom.js';
import { randomBetween, randomItem } from '../lib/random.js';
import { handSounds } from '../sound/opening-sounds.js';
import { EASE } from './easings.js';
import { addDecoration, isInFront, LIGHT, rarityOf, removeAfter, withSound } from './rarity-light.js';
import { animate, BOUNCY, growIn, slideIn, SOFT } from './springs.js';

/* ---------- light runs over the rare ones ---------- */
const SWEEP = 620, // ms that it takes for one card
  rarityOfCard = card => rarityOf(pieceById(card.dataset.id)),
  isRare = card => rarityOfCard(card) > 1;

/** wait, all: several of them have one start and one end, and each waits for its turn in between. */
function glint(card, wait = 0, all = SWEEP) {
  if (!card.isConnected) return;
  const mask = `url(${cardSmall(card.dataset.id)}) center/contain no-repeat`,
    layer = addDecoration(card, 'glint', `-webkit-mask:${mask};mask:${mask}`, '<i></i>'),
    before = { transform: 'translateX(-130%) skewX(-18deg)' },
    after = { transform: 'translateX(330%) skewX(-18deg)' },
    sweep = animate(
      layer.firstChild,
      [
        before,
        { ...before, offset: wait / all, easing: 'cubic-bezier(.4,0,.5,1)' },
        { ...after, offset: (wait + SWEEP) / all },
        after,
      ],
      all,
      'linear',
    );
  removeAfter(sweep, layer);
}
let shimmering = 0;
/** Over one of them now and then, as long as somebody looks. */
function shimmer(screen) {
  clearTimeout(shimmering);
  shimmering = setTimeout(
    () => {
      if (!isInFront(screen) || document.hidden) return;
      const rare = $$('.pg-grid .kard', screen).filter(
        card => !card.closest('[inert]') && card.dataset.id && isRare(card),
      );
      if (rare.length) glint(randomItem(rare));
      shimmer(screen);
    },
    randomBetween(2200, 4200),
  );
}

/* ---------- dealing ---------- */
const FIRST_NEW = 460, // ms: then the first new one comes
  NEXT_NEW = 230,
  NEW_FALLS = 270,
  MOST_NEW = 6,
  MOST_GLINTS = 8,
  DROP = 'cubic-bezier(.5,0,.85,.4)',
  met = new Set(); // the new ones that have already come in

/**
 * The cards lie on one pile and fan out to their places. What a pack has just brought comes last, one at a time, from above, and lands with its own light.
 * @param {HTMLElement} screen
 * @param {[HTMLElement, DOMRect][]} placed   what can be seen of the page, and where: from inView()
 */
export function dealCards(screen, placed) {
  const grid = screen.querySelector('.pg-leaf:not([inert]) .pg-grid, .pg>.pg-grid');
  if (!grid || !placed.length) return;
  const outer = grid.getBoundingClientRect(),
    pile = { x: outer.left + outer.width / 2, y: outer.top + outer.height * 0.62 },
    isNew = ([card]) => card.matches('.kard') && card.querySelector('strong') && !met.has(card.dataset.id),
    fresh = placed.filter(isNew).slice(0, MOST_NEW),
    known = placed.filter(entry => !fresh.includes(entry));
  fresh.forEach(([card]) => met.add(card.dataset.id));
  fanOut(known, pile);
  const rare = known.filter(([card]) => card.matches('.kard') && isRare(card)).slice(0, MOST_GLINTS);
  setTimeout(() => {
    if (isInFront(screen)) rare.forEach(([card], i) => glint(card, i * 70, SWEEP + (rare.length - 1) * 70));
  }, 560);
  const all = FIRST_NEW + NEW_FALLS + (fresh.length - 1) * NEXT_NEW;
  fresh.forEach(([card, place], i) => {
    const at = FIRST_NEW + i * NEXT_NEW;
    dropNew(card, (pile.x - place.left - place.width / 2) * 0.25, i, at, all);
    setTimeout(() => {
      if (isInFront(screen) && card.isConnected) newLands(card, place, i, grid, outer, placed);
    }, at + NEW_FALLS);
  });
  shimmer(screen);
  leanToFinger(grid);
}
function fanOut(known, pile) {
  const end = Math.ceil((550 + known.length * 17) / 100) * 100;
  known.forEach(([card, place], i) =>
    animate(
      card,
      [
        {
          translate: `${pile.x - place.left - place.width / 2}px ${pile.y - place.top - place.height / 2}px`,
          rotate: `${randomBetween(-13, 13)}deg`,
          scale: '.82',
        },
        { translate: '0 0', rotate: '0deg', scale: '1' },
      ],
      520,
      SOFT,
      30 + i * 17,
      { end },
    ),
  );
  if (known.length > 1) withSound(() => handSounds.slide());
}
/** x: how far to the side it comes from. at: when it starts to fall. The wait is in the frames, and nothing but transform and opacity: else the page draws every picture of it. */
function dropNew(card, x, index, at, all) {
  const above = `translate(${x}px,-46px) scale(2) rotate(${index % 2 ? 11 : -11}deg)`;
  card.style.zIndex = 9;
  setTimeout(() => {
    card.style.zIndex = '';
  }, all + 60);
  animate(
    card,
    [
      { transform: above, opacity: 0 },
      { transform: above, opacity: 0, offset: at / all, easing: DROP },
      { opacity: 1, offset: (at + 188) / all, easing: DROP },
      { transform: 'scale(1)', opacity: 1, offset: (at + NEW_FALLS) / all },
      { transform: 'scale(1)', opacity: 1 },
    ],
    all,
    'linear',
  );
}
/** It lands with its light, and the ones beside it feel it. */
function newLands(card, place, index, grid, outer, placed) {
  const rarity = rarityOfCard(card),
    light = addDecoration(
      grid,
      'thud',
      `left:${place.left - outer.left}px;top:${place.top - outer.top}px;width:${place.width}px;height:${place.height}px;--g:${LIGHT[rarity]}`,
    );
  const spreading = animate(
    light,
    [
      { opacity: 1, scale: '.9' },
      { opacity: 0, scale: String(1.3 + rarity * 0.05) },
    ],
    460 + rarity * 40,
    EASE.light,
    0,
    { fill: 'both' },
  );
  removeAfter(spreading, light);
  growIn(card, '1.06 .9', 380, BOUNCY);
  for (const [other, { left, top }] of placed) {
    if (other === card) continue;
    const x = left - place.left,
      y = top - place.top,
      far = Math.hypot(x, y);
    if (far < place.width * 1.7) slideIn(other, `${(x / far) * 5}px ${(y / far) * 5}px`, 340, BOUNCY);
  }
  feel('light');
  withSound(() => {
    handSounds.land(index);
    if (rarity) handSounds.rare(Math.min(rarity, 6));
  });
  if (rarity > 1) glint(card, 60, SWEEP + 60);
}

/* ---------- under the finger ---------- */
const listening = new WeakSet();
/** The card under the finger, or under the mouse, leans towards it. */
function leanToFinger(grid) {
  if (listening.has(grid)) return;
  listening.add(grid);
  let leaning = null;
  const layBack = () => {
    if (leaning) leaning.style.rotate = '';
    leaning = null;
  };
  grid.addEventListener('pointermove', event => {
    const card = event.target.closest?.('.kard,.place');
    if (card !== leaning) layBack();
    if (!card || !moves.on) return;
    leaning = card;
    const outer = grid.getBoundingClientRect(),
      x = ((event.clientX - outer.left - card.offsetLeft) / card.offsetWidth) * 2 - 1,
      y = ((event.clientY - outer.top - card.offsetTop) / card.offsetHeight) * 2 - 1; // both -1 to 1 from its middle
    card.style.rotate = `${-y.toFixed(2)} ${x.toFixed(2)} 0 ${(Math.hypot(x, y) * 13).toFixed(1)}deg`;
  });
  for (const type of ['pointerleave', 'pointercancel', 'pointerup']) grid.addEventListener(type, layBack);
}
