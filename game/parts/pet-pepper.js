// Petting Pepper on the home screen: hold her, or stroke up and down. Sideways still swipes to the next poster.
import { randomBetween } from '../lib/random.js';
import { audio } from '../sound/game-sounds.js';
import { $ } from '../lib/dom.js';
import { app } from '../ui/app-element.js';
import { calm, landscape } from '../ui/display-mode.js';
import { feel } from '../ui/touch-feel.js';

const HEART =
  '<svg viewBox="0 0 28 28"><path fill="#ff5a36" stroke="#0f0d0e" stroke-width="3" d="M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>';
const HOLD_MS = 320, // until a finger that lies still is petting
  STROKE = 14, // pixels up or down
  BEAT_MS = 380, // from heart to heart
  MEOW_AFTER_MS = 5000,
  CLICK_MS = 350, // the finger that petted also makes a click, which must not open the poster
  MOST_HEARTS = 6;
/** The posters on which a finger pets her. */
const PETTABLE = '.p-level,.p-daily,.p-outfits';

let pager = null,
  posterInFront = null, // () => element
  finger = null, // { id, x, y, startY, left, top, isPetting }
  holdTimer = 0,
  beatTimer = 0,
  endedAt = -1e9,
  pettedMs = 0,
  hasMeowed = false,
  hearts = 0;

/** She moves a little. steps: CSS translate values. */
function lean(steps) {
  if (calm.matches) return;
  posterInFront()
    .querySelector('.pep,.cat')
    ?.animate(
      steps.map(translate => ({ translate })),
      { duration: 420, easing: 'ease-in-out' },
    );
}
/** A heart that rises from a place on the home screen. */
function riseHeart(x, y) {
  if (calm.matches || hearts >= MOST_HEARTS) return;
  hearts++;
  const heart = document.createElement('i'),
    drift = randomBetween(-25, 25),
    at = (part, size) => `translate(${x - 17 + drift * part}px,${y - 40 - 110 * part}px) scale(${size})`;
  heart.innerHTML = HEART;
  heart.style.cssText = 'position:absolute;left:0;top:0;width:34px;height:34px;z-index:5;pointer-events:none';
  $('#home').append(heart);
  heart.animate(
    [
      { transform: at(0, 0.3) },
      { transform: at(0.2, 1.15), offset: 0.2 },
      { transform: at(0.8, 1), opacity: 1, offset: 0.8 },
      { transform: at(1, 0.9), opacity: 0 },
    ],
    { duration: 1200 },
  ).onfinish = () => {
    hearts--;
    heart.remove();
  };
}

function begin() {
  clearTimeout(holdTimer);
  if (!finger || finger.isPetting) return;
  finger.isPetting = true;
  pettedMs = 0;
  hasMeowed = false;
  audio.purr(1);
  lean(['0 0', '0 1.2%', '0 0']);
  beatTimer = setInterval(beat, BEAT_MS);
  beat();
  posterInFront().classList.add('petted');
}
function beat() {
  if (document.hidden || !finger?.isPetting) return stopPetting();
  pettedMs += BEAT_MS;
  riseHeart(finger.x, finger.y);
  feel('selection');
  if (pettedMs > MEOW_AFTER_MS && !hasMeowed) {
    hasMeowed = true;
    audio.play('meow');
    lean(['0 0', '0 -3%', '0 -3%', '0 0']);
  }
}
/** Also for whatever takes the home screen away. */
export function stopPetting() {
  clearTimeout(holdTimer);
  clearInterval(beatTimer);
  if (finger?.isPetting) {
    endedAt = performance.now();
    audio.purr(0);
    for (const poster of pager.children) poster.classList.remove('petted');
  }
  finger = null;
}
/** True for the click that comes right after petting. */
export const hasJustPetted = () => performance.now() - endedAt < CLICK_MS;

/** One pat, for a button: the same purr without a finger on her. */
export function petPepper() {
  const { width, height } = app.getBoundingClientRect();
  audio.play(Math.random() < 0.5 ? 'meow' : 'purr');
  feel('success');
  lean(['0 0', '0 1.5%', '0 -4%', '0 0']);
  for (const part of [0.35, 0.5, 0.65]) riseHeart(width * part * (landscape.matches ? 0.6 : 1), height * 0.5);
}

function fingerDown(e) {
  stopPetting();
  const poster = e.target.closest('.poster');
  if (e.button || !poster?.matches(PETTABLE) || e.target.closest('.twin,.treats')) return;
  const frame = app.getBoundingClientRect(),
    wordsEnd = poster.querySelector('.fit').getBoundingClientRect().bottom,
    slab = poster.querySelector('.slab').getBoundingClientRect();
  if (e.clientY < wordsEnd || (landscape.matches ? e.clientX > slab.left : e.clientY > slab.top)) return;
  finger = {
    id: e.pointerId,
    x: e.clientX - frame.left,
    y: e.clientY - frame.top,
    startY: e.clientY,
    left: frame.left,
    top: frame.top,
    isPetting: false,
  };
  holdTimer = setTimeout(begin, HOLD_MS);
}
function fingerMoves(e) {
  if (!finger || e.pointerId !== finger.id) return;
  finger.x = e.clientX - finger.left;
  finger.y = e.clientY - finger.top;
  if (!finger.isPetting && Math.abs(e.clientY - finger.startY) > STROKE) begin();
}
/** Called once by the home screen. posters: the element they lie in. inFront: gives the poster that is in front. */
export function letPet(posters, inFront) {
  pager = posters;
  posterInFront = inFront;
  pager.addEventListener('pointerdown', fingerDown);
  pager.addEventListener('pointermove', fingerMoves, { passive: true });
  for (const name of ['pointerup', 'pointercancel', 'pointerleave'])
    pager.addEventListener(name, e => {
      if (e.pointerId === finger?.id) stopPetting();
    });
  pager.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', stopPetting);
  pager.addEventListener('scroll', stopPetting, { passive: true });
}
