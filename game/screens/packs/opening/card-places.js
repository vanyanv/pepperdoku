// Where every card on the table is, in every frame: the top one follows the finger, the others lie under it, rise out of the bag or fly away.
import { clamp, mix } from '../../../lib/math.js';
import { playFilmSound } from '../../../sound/recorded-sounds.js';
import { DIM_LAMP, showFilmOnScreen } from './deck-steps.js';
import { fitCard } from './opening-cards.js';
import { between, ease, part, spring } from './opening-movement.js';
import { glowOf, rarityOf } from './opening-packs.js';
import { opening, pace, view } from './opening-state.js';
import { tintLights } from './opening-words.js';

const LAYER = 0.024; // so much lower and smaller is each card than the one above it
const spot = { x: 0, y: 0, turn: 0, size: 1, light: 1 }; // the same one for every card and frame: nothing to clean up after

function pushTopCard(top, pointer, seconds) {
  if (pointer?.kind !== 'push') {
    for (const key of ['x', 'y', 'r']) spring(top, key, 0, 210, 17, seconds);
    return;
  }
  const way = 1 - Math.exp(-seconds * 34);
  top.x += (pointer.x - pointer.startX - top.x) * way;
  top.y += (pointer.y - pointer.startY - top.y) * way;
  top.r += ((top.x / view.cardWidth) * 0.42 * pointer.grip - top.r) * way;
}

/** While the top card is pushed aside, the light already tells that the next one is good. */
function warnOfNext(top, next, lift, pointer) {
  if (next && lift > 0.04 && pointer && (rarityOf(next.card) || next.isFaceDown)) {
    opening.hum.set(lift, 100 + lift * 190);
    opening.lamp = DIM_LAMP + lift * 0.8;
    if (opening.isWarned) return;
    opening.isWarned = true;
    tintLights(glowOf(next.card));
  } else if (opening.isWarned && !pointer) {
    opening.isWarned = false;
    tintLights(glowOf(top.card));
    opening.lamp = DIM_LAMP;
  }
}

/** The one in the hand gives way a little, and comes closer. */
function holdTopCard(top, pointer, seconds) {
  const give = (now, start) => (pointer ? clamp((now - start) * 0.12, -24, 24) : 0);
  spring(top, 'x', give(pointer?.x, pointer?.startX), 180, 15, seconds);
  spring(top, 'y', give(pointer?.y, pointer?.startY), 180, 15, seconds);
  spring(top, 'r', 0, 180, 15, seconds);
  spring(top, 's', pointer ? 1.035 : 1, 180, 14, seconds);
}

/** True once it is off the screen. */
function flyAway(item, seconds) {
  item.vy += 700 * seconds;
  spot.x = item.x += item.vx * seconds;
  spot.y = item.y += item.vy * seconds;
  spot.turn = item.r += item.vr * seconds;
  if (Math.abs(item.x) <= view.width * 0.5 + view.cardWidth && item.y <= view.height) return false;
  item.gone = 2;
  item.element.remove();
  return true;
}

function riseFromBag(item, place) {
  const { bag, rising } = opening,
    out = ease(between(rising, 0.02, 0.42)),
    settled = ease(between(rising, 0.3, 0.6)),
    small = (bag.w * 0.84) / view.cardWidth, // as large as it fits into the bag
    seam = (bag.startY ??= bag.y) - bag.h * 0.41 - view.centerY,
    inside = seam + view.cardHeight * small * 0.52,
    above = seam - view.cardHeight * small * 0.3;
  spot.size = mix(small, 1 - place * LAYER, settled);
  spot.y = mix(mix(inside, above, out), 0, settled) + place * view.cardHeight * LAYER * settled;
  spot.turn = (place - 2) * 0.012 * out * (1 - settled);
  item.element.style.visibility = rising < 0.01 ? 'hidden' : '';
}

function lieUnder(place, lift) {
  const depth = Math.max(0, place - opening.at - lift);
  spot.y = depth * view.cardHeight * LAYER;
  spot.size = 1 - depth * LAYER;
  spot.turn = Math.sin(place * 2.3) * 0.008 * Math.min(1, depth);
  spot.light = 1 - Math.min(0.5, depth * 0.34);
}

/** Writes the spot to the page, and the light and the rim only when they changed. */
function writeSpot(item, rim) {
  const { element } = item,
    { x, y, turn, size, light } = spot;
  element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${turn.toFixed(4)}rad) scale(${size.toFixed(4)})`;
  if (Math.abs(item.light - light) > 0.004) {
    item.light = light;
    item.canvas.style.filter = light > 0.995 ? '' : `brightness(${light.toFixed(3)})`;
  }
  if (item.rim !== rim) {
    item.rim = rim;
    element.style.setProperty('--rim', rim.toFixed(2));
  }
}

function playOnCard(item, seconds) {
  const { video } = item;
  if (item.sound) {
    item.song = item.sound;
    item.sound = null;
    playFilmSound(item.song, () => video.currentTime);
  }
  item.film = Math.min(1, item.film + seconds * 1.5);
  item.foil.film(video, item.film);
  const isReady = !item.wasOnScreen && item.film === 1 && !opening.pointer && opening.time > 0.8;
  if (isReady && opening.phase !== 'dark') showFilmOnScreen(item);
}

/** Only the top card is drawn anew: the others keep the picture they have. */
function drawTopCard(item, seconds, now) {
  const canPlay = item.film != null && item.video?.readyState > 1;
  if (canPlay && (opening.phase !== 'dark' || opening.isTurned)) playOnCard(item, seconds);
  if (opening.filmOnScreen) return;
  fitCard(item);
  item.foil.render(now);
  pace.frame(now, 'card');
}

function moveCard(item, place, lift, seconds, now) {
  const { at, phase } = opening,
    isBelow = place > at;
  let isTop = place === at;
  if (item.gone === 2) return;
  spot.x = item.x;
  spot.y = item.y;
  spot.turn = item.r;
  spot.size = item.s;
  spot.light = 1;
  if (item.gone) {
    if (flyAway(item, seconds)) return;
    isTop = false;
  } else if (opening.rising != null) {
    riseFromBag(item, place);
    isTop = false;
  } else if (phase === 'out') {
    item.element.style.visibility = 'hidden';
    return;
  } else if (isBelow) lieUnder(place, lift);
  if (phase === 'dark' && place !== at) {
    item.element.style.display = 'none';
    return;
  }
  const isGoodNext = place === at + 1 && !item.gone && (rarityOf(item.card) || item.isFaceDown);
  writeSpot(item, isGoodNext ? part(lift * 1.2) : 0);
  if (isTop) drawTopCard(item, seconds, now);
}

export function moveCards(seconds, now) {
  const { deck, at, phase, pointer } = opening,
    top = deck[at];
  let lift = 0; // how far the top card is pushed aside, 0 to 1
  if (phase === 'deck' && !top.gone) {
    pushTopCard(top, pointer, seconds);
    lift = part(Math.hypot(top.x, top.y) / (view.cardWidth * 0.75));
    warnOfNext(top, deck[at + 1], lift, pointer);
  }
  if (phase === 'shown') holdTopCard(top, pointer, seconds);
  for (let place = 0; place < deck.length; place++) moveCard(deck[place], place, lift, seconds, now);
}
