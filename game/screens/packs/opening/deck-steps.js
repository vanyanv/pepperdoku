// The cards are one real stack, face up. Push the top one away and see the next one under it. The last one stays in the hand.
import { getTune, endRecording, playTune, playFilmSound } from '../../../sound/recorded-sounds.js';
import { cardSmall } from '../../../art.js';
import { glColorOf } from '../../../lib/colors.js';
import { mix } from '../../../lib/math.js';
import { cinema } from '../../../motion/card-film.js';
import { handSounds } from '../../../sound/opening-sounds.js';
import { goDark, nameForReaders, newsOf } from './great-card.js';
import { cardsOnTable, startFilm, wakeCard } from './opening-cards.js';
import { leave } from './opening-end.js';
import { ease, random } from './opening-movement.js';
import { glowOf, HOME, rarityOf, roomOf, TRUMPET } from './opening-packs.js';
import { buzz, elements, page } from './opening-page.js';
import { insets, opening, view } from './opening-state.js';
import { burst, flash, say, setButtons, showHint, tintLights } from './opening-words.js';

/** The lamp over a card that is nothing special */
export const DIM_LAMP = 0.16;
const TOSS_SPEED = 1150; // pixels a second, unless the hand was faster

/** The tune is fetched while the card before it is on top. */
function prepareTune(item, next) {
  if (next && item.card.id !== TRUMPET && next.card.id === TRUMPET) getTune('a/tune.mp3');
  if (item.card.id === TRUMPET) setTimeout(playTune, 300);
}

function welcome({ card }, place) {
  const rarity = rarityOf(card),
    count = most => (page.isCalm ? 0 : most);
  if (!rarity) {
    handSounds.land(place);
    buzz(8);
    opening.lamp = DIM_LAMP;
    opening.rays = 0;
    return;
  }
  handSounds.rare(rarity);
  buzz(rarity > 1 ? [20, 30, 40] : 18);
  opening.lamp = 0.55 + rarity * 0.05;
  opening.rays = rarity > 1 ? 0.5 : 0;
  if (rarity > 1) flash(0.45);
  if (rarity === 3) {
    elements.room.src = roomOf(card);
    elements.room.className = 'go';
  }
  burst(count(16 + rarity * 7), 360 + rarity * 40);
  burst(count(10 + rarity * 3), 300, { k: 'spark', add: 1, sz: 34, g: 0, d: 1.4, col: glColorOf(glowOf(card)) });
}

/** The card at this place is on top now. */
export function showCard(place) {
  if (!page.isOpen) return;
  const { deck } = opening,
    item = deck[place],
    { card } = item,
    isLast = place === deck.length - 1;
  Object.assign(opening, { at: place, phase: 'deck', time: 0, idle: 0, pointer: null });
  opening.hum.set(0);
  item.x = item.y = item.r = item.vx = item.vy = item.vr = 0;
  if (item.isFaceDown) return goDark(item);
  if (page.isCalm) for (const other of deck) other.element.style.display = other === item ? '' : 'none';
  item.foil.tilt(null);
  wakeCard(item);
  startFilm(item);
  tintLights(glowOf(card));
  say(...newsOf(item), `${card.name}, ${card.kind}`, rarityOf(card) ? card : null);
  nameForReaders(item);
  prepareTune(item, deck[place + 1]);
  welcome(item, place);
  if (isLast) {
    setButtons(['See them all', leave, true]);
    opening.phase = 'shown';
  } else setButtons(['Next card', () => toss(random() < 0.5 ? -1 : 1), true], ['Show all', leave]);
}

/** The top card leaves, with the speed the hand gave it. side: -1 left, 1 right */
export function toss(side, speedX = 0, speedY = 0) {
  const item = cardsOnTable()[opening.at];
  if (opening.phase !== 'deck' || !item) return;
  elements.room.className = '';
  endRecording();
  handSounds.slide();
  buzz(10);
  opening.hum.set(0);
  item.gone = 1;
  item.vx = Math.abs(speedX) > 500 ? speedX : side * TOSS_SPEED;
  item.vy = speedY || -140;
  item.vr = (item.vr || 0) + side * 2.2;
  item.element.style.zIndex = 40;
  item.video?.pause();
  if (page.isCalm) item.element.style.display = 'none';
  showCard(opening.at + 1);
}

/** A film card: once it lies there, its film grows out of it, fills the screen, and settles back. While it does, the card under it needs no drawing. */
export function showFilmOnScreen(item) {
  const { video, card } = item;
  item.wasOnScreen = true;
  if (video.currentTime > 2.4) {
    video.currentTime = 0;
    if (item.song) playFilmSound(item.song, () => video.currentTime);
  }
  item.foil.tilt(null);
  opening.hint = null;
  buzz([14, 40, 24]);
  const film = cinema(video, {
    id: card.id,
    at: () => ({ x: view.centerX, y: view.centerY, w: view.cardWidth }),
    pic: HOME + cardSmall(card.id),
    inset: insets.bottom,
    big: insets.text,
    done: wasSkipped => {
      setTimeout(() => {
        opening.filmOnScreen = null;
      }, 240);
      if (wasSkipped) endRecording();
      buzz(12);
      if (opening.phase === 'deck') opening.time = 0;
    },
  });
  requestAnimationFrame(() => {
    if (!film.gone()) opening.filmOnScreen = film;
  });
  opening.cinema = film;
}

const HINT = { every: 1.9, seenFor: 1.2, moveFor: 0.95 };

export function deckFrame(seconds) {
  opening.idle = opening.pointer ? 0 : opening.idle + seconds;
  opening.hint = null;
  if (opening.at === 0 && opening.idle > 1.6 && !page.isCalm)
    showHint(opening.idle - 1.6, HINT, way => {
      const gone = ease(way);
      return [
        view.centerX + mix(-0.1, 0.55, gone) * view.cardWidth,
        view.centerY + view.cardHeight * 0.22 - Math.sin(gone * 2) * 20,
      ];
    });
  if (!opening.pointer) opening.hum.set(0);
}

export function shownFrame() {
  opening.hint = null;
  opening.darkness = 0.95;
  if (opening.isTurned && opening.time > 0.1) {
    opening.rays = Math.min(opening.rays, 0.42);
    opening.lamp = Math.min(opening.lamp, 0.7);
  }
}
