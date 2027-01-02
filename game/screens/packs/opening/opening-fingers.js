// Nothing plays by itself while a finger could do it, and everything follows the finger exactly. What it does to the pack, the deck and the best card is in their files.
import { clamp, mix } from '../../../lib/math.js';
import { handSounds } from '../../../sound/opening-sounds.js';
import { toss } from './deck-steps.js';
import { dropGreatCard, pullGreatCard } from './great-card.js';
import { lookAt } from './nine-eyes.js';
import { CARD_PART } from './opening-cards.js';
import { buzz, elements, page } from './opening-page.js';
import { opening, view } from './opening-state.js';
import { skipWaking } from './woken-world.js';

const TAP = 9; // a finger that went less far than this, in pixels, only tapped

const topCard = () => opening.deck[opening.at];

/** The card leans towards the finger, and its light follows. isDown: the foil is pressed there */
function leanCard({ foil }, x, y, isDown = true) {
  const across = (x - view.centerX) / view.cardWidth,
    down = (y - view.centerY) / view.cardHeight;
  foil.tilt(clamp(across * 1.7, -1, 1), clamp(down * 1.7, -1, 1));
  foil.press(0.5 + across * CARD_PART, 0.5 + down * CARD_PART, isDown);
}
function letCardRest({ foil }) {
  foil.tilt(null);
  foil.press(0, 0, false);
}

/** Says what the finger does now. False when there is nothing to take. */
function take(pointer) {
  const { phase } = opening,
    { x, y } = pointer;
  if (phase === 'pack') return opening.way.take(pointer);
  if (phase === 'wake') pointer.kind = 'skip';
  else if (phase === 'deck') {
    const top = topCard();
    pointer.kind = 'push';
    pointer.grip = y > view.centerY + view.cardHeight * 0.1 ? -1 : 1; // held below its middle it turns the other way
    pointer.startX -= top.x;
    pointer.startY -= top.y;
    leanCard(top, x, y);
  } else if (phase === 'dark' && opening.isCardUp && !opening.isTurned && !opening.autoTurn) {
    pointer.kind = 'turn';
    leanCard(opening.best, x, y, false);
    opening.best.foil.tilt(null);
  } else if (phase === 'shown') {
    pointer.kind = 'hold';
    leanCard(topCard(), x, y);
  } else return false;
  return true;
}

elements.touch.addEventListener('pointerdown', event => {
  if (!page.isOpen || opening.pointer || event.target.closest('button') || event.button > 0) return;
  const { clientX: x, clientY: y, pointerId, timeStamp } = event;
  /* startX, startY: where it began. farthest: how far it ever was from there. speedX, speedY: pixels a second */
  const pointer = {
    id: pointerId,
    x,
    y,
    startX: x,
    startY: y,
    time: timeStamp,
    farthest: 0,
    speedX: 0,
    speedY: 0,
    leanX: 0,
    leanY: 0,
  };
  opening.idle = 0;
  if (!take(pointer)) return;
  opening.pointer = pointer;
  try {
    elements.touch.setPointerCapture(pointerId);
  } catch {}
});

/** isLast: the finger went up here. When it stood still before, it has no speed left. */
function follow(pointer, event, isLast) {
  const { clientX: x, clientY: y, timeStamp } = event,
    ms = Math.max(1, timeStamp - pointer.time);
  if (!isLast || x !== pointer.x || y !== pointer.y) {
    const weight = Math.min(1, ms / 40);
    pointer.speedX = mix(pointer.speedX, ((x - pointer.x) / ms) * 1000, weight);
    pointer.speedY = mix(pointer.speedY, ((y - pointer.y) / ms) * 1000, weight);
  } else if (ms > 70) pointer.speedX = pointer.speedY = 0;
  pointer.x = x;
  pointer.y = y;
  pointer.time = timeStamp;
}

function move(event, isLast = false) {
  const { pointer, phase } = opening;
  if (!pointer || event.pointerId !== pointer.id) return;
  follow(pointer, event, isLast);
  const { x, y } = pointer,
    across = x - pointer.startX,
    down = y - pointer.startY;
  pointer.farthest = Math.max(pointer.farthest, Math.hypot(across, down));
  if (phase === 'pack') opening.way.pull(pointer, across);
  else if (phase === 'deck') {
    // the card is under the finger all the time, so it leans after the speed
    const lean = clamp(pointer.speedX / 2600, -0.5, 0.5) * view.cardWidth;
    leanCard(topCard(), view.centerX + lean + (x - view.centerX - across) * 0.6, y - down);
  } else if (phase === 'shown') leanCard(topCard(), x, y);
  else if (phase === 'dark') pullGreatCard(pointer, across);
}

elements.touch.addEventListener('pointermove', event => {
  move(event);
  lookAt(event.clientX, event.clientY);
});

/** Far enough, or fast enough, and the card flies off. Otherwise it comes back. */
function dropTopCard(pointer, isTap) {
  if (isTap) return toss(1);
  const top = topCard(),
    { speedX, speedY } = pointer,
    across = pointer.x - pointer.startX,
    isFar = Math.hypot(across, pointer.y - pointer.startY) > view.cardWidth * 0.34,
    isFast = Math.hypot(speedX, speedY) > 520 && pointer.farthest > 24;
  if (!isFar && !isFast) return letCardRest(top);
  const side = Math.sign(Math.abs(speedX) > 120 ? speedX : across || top.x || 1);
  toss(side, clamp(speedX, -3200, 3200), clamp(speedY, -2600, 1600));
}

function letGo(event) {
  const { pointer, phase } = opening;
  if (!pointer || event.pointerId !== pointer.id) return;
  move(event, true);
  opening.pointer = null;
  const isTap = pointer.farthest < TAP && event.type === 'pointerup';
  if (phase === 'pack') opening.way.drop(pointer, isTap);
  else if (phase === 'wake') isTap && skipWaking();
  else if (phase === 'deck') dropTopCard(pointer, isTap);
  else if (phase === 'dark') dropGreatCard(pointer, isTap);
  else if (phase === 'shown') {
    const top = topCard();
    letCardRest(top);
    if (!isTap) return;
    top.foil.flip();
    handSounds.slide();
    buzz(8);
  }
}
elements.touch.addEventListener('pointerup', letGo);
elements.touch.addEventListener('pointercancel', letGo);
