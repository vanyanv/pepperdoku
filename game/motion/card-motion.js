// One card up close: the light behind it, and how it is thrown aside for the next one.
import { pieceById } from '../rules/piece-catalog.js';
import { onShow } from '../ui/show-screen.js';
import { currentScreen } from '../ui/current-screen.js';
import { moves } from '../ui/motion-slot.js';
import { feel } from '../ui/touch-feel.js';
import { handSounds } from '../sound/opening-sounds.js';
import { createThrower, STAR } from './flying-bits.js';
import { app, boxOf } from './places.js';
import { isInFront, LIGHT, rarityOf, withSound } from './rarity-light.js';
import { animate, SOFT } from './springs.js';

/* ---------- the light ---------- */
const STRENGTH = [0.18, 0.4, 0.55, 0.65, 0.8, 0.85, 0.85, 0.5, 0.95, 1], // for each rarity
  THIRDS = 3,
  stars = createThrower(() => app);
onShow(() => {
  if (!/^(one|shared)$/.test(currentScreen.id)) stars.stop();
});
/** The light behind a card that is up close. How much of it there is says how rare it is. wait: ms until the card starts to come. */
export function lightBehind(screen, id, wait = 0) {
  const place = screen.querySelector('.deal'),
    piece = pieceById(id);
  if (!place || !piece) return;
  const rarity = rarityOf(piece),
    light = Object.assign(document.createElement('div'), { inert: true, innerHTML: '<i></i><b></b>' }),
    isStillThere = () => isInFront(screen) && light.isConnected;
  stars.stop();
  screen.querySelector('.aura')?.remove();
  light.className = rarity > 3 ? 'aura top' : 'aura';
  light.style.cssText = `--g:${LIGHT[rarity]};--o:${STRENGTH[rarity]}`;
  place.prepend(light);
  animate(
    light,
    [
      { opacity: 0, scale: '.3' },
      { opacity: 1, scale: '1' },
    ],
    620,
    SOFT,
    wait,
    { fill: 'backwards' },
  );
  // The stars are made while it flies, a third at a time, and only set off when it lands. The card itself is on its way then, its place isn't.
  let hasStars = false;
  for (let third = 0; rarity > 1 && third < THIRDS; third++)
    setTimeout(
      () => {
        if (!isStillThere()) return;
        addStars(boxOf(place), rarity, third);
        hasStars = true;
      },
      wait + 90 + third * 60,
    );
  setTimeout(() => {
    if (!isStillThere()) return;
    withSound(() => {
      handSounds.land(0);
      if (rarity) handSounds.rare(Math.min(rarity, 6));
    });
    if (hasStars) stars.play();
  }, wait + 330);
}
function addStars(box, rarity, third) {
  const ms = 620 + rarity * 30,
    count = 8 + rarity * 2;
  stars.add(box.cx, box.cy, ms * 1.15, {
    count: Math.ceil((count - third) / THIRDS),
    turn: third / THIRDS,
    colors: third % 2 ? [LIGHT[rarity], '#fff'] : ['#fff', LIGHT[rarity]],
    path: STAR,
    size: 15 + rarity,
    far: box.w * 0.72,
    ms,
  });
}

/* ---------- the next card ---------- */
const TOO_SOON = 200; // ms
let tossedAt = 0;
/**
 * The card is thrown off to one side, and the next one comes from the other. ui.moves.toss, called by album.js.
 * @param {HTMLElement} card
 * @param {number} side        -1 to the left, 1 to the right
 * @param {() => void} swap    puts the next one there
 */
export function tossCard(card, side, swap) {
  if (!moves.on || !card?.isConnected) {
    swap();
    return;
  }
  if (performance.now() - tossedAt < TOO_SOON) return;
  tossedAt = performance.now();
  const screen = currentScreen,
    color = getComputedStyle(screen).backgroundColor,
    width = screen.clientWidth;
  withSound(() => handSounds.slide());
  feel('light');
  card.classList.add('came');
  screen.querySelector('.aura')?.remove();
  const away = { transform: `translate(${side * width}px,-5%) rotate(${side * 19}deg)` };
  animate(card, [{ transform: 'none' }, away], 170, 'cubic-bezier(.4,0,.9,.7)', 0, { fill: 'both' }).onfinish = () => {
    if (currentScreen !== screen) return;
    swap();
    fadeColor(screen, color);
    const next = screen.querySelector('.deal .kard');
    if (!next) return;
    next.classList.add('came');
    const from = { transform: `translate(${-side * width * 0.9}px,3%) rotate(${-side * 14}deg)` };
    animate(next, [from, { transform: 'none' }], 460, SOFT);
    if (next.of) lightBehind(screen, next.of, 60);
  };
}
/** The color of the card before fades away over that of the new one. */
function fadeColor(screen, color) {
  const old = Object.assign(document.createElement('i'), { className: 'inkin' });
  old.style.background = color;
  screen.prepend(old);
  animate(old, [{ opacity: 1 }, { opacity: 0 }], 260, 'linear', 0, { fill: 'both' }).onfinish = () => old.remove();
}
