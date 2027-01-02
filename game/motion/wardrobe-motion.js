// The wardrobe: the lights go on and everything drops in on its hanger, and when she has something new on she shows it off.
import { pieceById } from '../rules/piece-catalog.js';
import { tone } from '../sound/live-engine.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { afterPaint } from '../ui/after-paint.js';
import { feel } from '../ui/touch-feel.js';
import { $, $$ } from '../lib/dom.js';
import { randomBetween } from '../lib/random.js';
import { handSounds } from '../sound/opening-sounds.js';
import { EASE } from './easings.js';
import { burst, clearSky, STAR } from './flying-bits.js';
import { rig } from './living-pepper.js';
import { flickEars, squeezeEyes } from './pepper-mood.js';
import { boxOf } from './places.js';
import { addDecoration, LIGHT, rarityOf, withSound } from './rarity-light.js';
import { animate, BOUNCY, growIn, SOFT } from './springs.js';

/* ---------- the page comes ---------- */
/** The lights go on, and everything of hers drops in on its hanger and swings out. */
export function lightsGoOn(screen) {
  const rail = screen.querySelector('.suits');
  if (!rail) return;
  const seen = $$('.own img', rail).filter(e => e.parentNode.offsetTop - rail.scrollTop < rail.clientHeight);
  seen.slice(0, 18).forEach((outfit, i) => {
    outfit.style.transformOrigin = '50% 0';
    animate(
      outfit,
      [{ transform: `translateY(-104%) rotate(${i % 2 ? 9 : -9}deg)` }, { transform: 'none' }],
      640,
      BOUNCY,
      40 + i * 26,
    );
  });
  const dark = addDecoration(screen, 'lights', '');
  animate(dark, [{ opacity: 1 }, { opacity: 0 }], 520, 'ease-out', 60, { fill: 'both' }).onfinish = () => dark.remove();
  withSound(() => {
    handSounds.slide();
    for (let i = 0; i < 4; i++)
      setTimeout(() => tone(520 + i * 130 + randomBetween(0, 40), 0.12, 0.03, { type: 'triangle' }), 170 + i * 60);
  });
}

/* ---------- something new on ---------- */
const TAPS_THROUGH = 750, // ms: who taps faster than that sees only outfits
  COMES_ALIVE = 620,
  TRY_AGAIN = 300,
  TRIES = 30;
let timer = 0,
  dressedAt = -1e4,
  count = 0;
/**
 * A new outfit: her plain picture is on in the same frame, with nothing measured or drawn for it. Then she shows it off. Somebody who taps through them
 * fast sees only outfits; the one they stop at gets the rest. ui.moves.dress.
 * @param {HTMLElement} pep
 * @param {string} [id]   of the outfit
 */
export function showOutfit(pep, id) {
  if (!moves.on) return;
  const mine = ++count,
    now = performance.now(),
    isFast = now - dressedAt < TAPS_THROUGH,
    isStillOn = () => mine === count && moves.on && pep.isConnected && currentScreen.contains(pep);
  dressedAt = now;
  clearTimeout(timer);
  rig.stop();
  clearSky();
  animate(
    pep,
    [
      { scale: '1.1 .84', translate: '0 3%' },
      { scale: '.95 1.07', translate: '0 -3%', offset: 0.35 },
      { scale: '1.02 .98', translate: '0 .5%', offset: 0.7 },
      { scale: '1 1', translate: '0 0' },
    ],
    isFast ? 260 : 420,
    'ease-out',
  );
  growIn($('#wardrobe .fit'), '1.12 .7', 380, BOUNCY);
  const comeAlive = tries => {
    if (!isStillOn()) return;
    if ('sharp' in pep.dataset) {
      rig.mount(pep);
      flickEars(0.18);
      squeezeEyes(170);
    } else if (tries) timer = setTimeout(comeAlive, TRY_AGAIN, tries - 1); // never from the small picture that is there first
  };
  timer = setTimeout(comeAlive, COMES_ALIVE, TRIES);
  if (isFast) return; // unpacking a picture for the graphics chip takes a slow phone a frame or two: never between two swipes
  afterPaint(() => {
    if (!isStillOn()) return;
    if (id) celebrate(pep, id);
    else
      starsAround(boxOf(pep), {
        count: 10,
        colors: ['#fff', '#ffbe14', '#ff8cbe', '#8fc7ff'],
        size: 19,
        far: 0.4,
        ms: 560,
      });
  });
}
/** far: as a part of her width. */
const starsAround = (box, { far, ...options }) =>
  burst(box.x + box.w * 0.5, box.y + box.h * 0.44, { path: STAR, far: box.w * far, ...options });

/** A ring of light from where she stands, and the rarer it is, the more of it. */
function celebrate(pep, id) {
  const piece = pieceById(id),
    screen = currentScreen;
  if (!piece || id === 'none' || screen.id !== 'wardrobe') return;
  const rarity = rarityOf(piece);
  withSound(() => {
    handSounds.slide();
    if (rarity) handSounds.rare(Math.min(rarity, 6));
  });
  if (rarity > 1) feel('success');
  if (screen.matches('.alive')) return; // outfit-stage.js lights her
  const box = boxOf(pep);
  lightAround(screen, box, rarity);
  starsAround(box, {
    count: 10 + rarity * 3,
    colors: ['#fff', LIGHT[rarity], '#ffbe14'],
    size: 17 + rarity,
    far: 0.4 + rarity * 0.025,
    ms: 560 + rarity * 40,
  });
}
function lightAround(screen, box, rarity) {
  const reach = Math.min(box.w, box.h) * 0.9,
    isTop = rarity > 3,
    rings = isTop ? 3 : rarity > 1 ? 2 : 1,
    light = Object.assign(document.createElement('div'), { className: 'spot2', inert: true });
  screen.querySelector('.spot2')?.remove();
  light.style.cssText = `left:${box.cx - reach}px;top:${box.y + box.h * 0.46 - reach}px;width:${reach * 2}px;height:${reach * 2}px;--g:${LIGHT[rarity]};--o:${0.25 + rarity * 0.08}`;
  light.innerHTML = '<i></i>'.repeat(rings) + (isTop ? '<b></b>' : '');
  screen.querySelector('.fit').before(light);
  $$('i', light).forEach((ring, i) =>
    animate(
      ring,
      [
        { transform: 'scale(.25)', opacity: 1 },
        { transform: `scale(${1 + rarity * 0.04})`, opacity: 0 },
      ],
      620 + rarity * 30,
      EASE.light,
      i * 130,
      { fill: 'both' },
    ),
  );
  animate(
    light.querySelector('b'),
    [
      { opacity: 0, transform: 'scale(.4)' },
      { opacity: 1, transform: 'none' },
    ],
    700,
    SOFT,
  );
  if (!isTop) setTimeout(() => light.remove(), 1100);
}
