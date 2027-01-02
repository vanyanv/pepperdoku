// A large card that lives: foil that answers to the light, depth, what moves in the painting, and its film. Drawn by the graphics chip (graphics/owned-card.js).
// Its picture lies there until the living card can take over, in the same place. Without a graphics chip the picture stays.
import { DEPTH_FOLDER, LARGE_FOLDER } from '../../art.js';
import { wait } from '../../lib/waiting.js';
import { FINGER_CARDS } from '../../data/finger-cards.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { currentScreen } from '../../ui/current-screen.js';
import { calm } from '../../ui/display-mode.js';
import { addCardButton } from './card-button.js';
import { cardClass, cardFace, rarityName, smallPicture } from './card-face.js';
import { dropOtherFilms, fetchFilm, isMovie, playsFilm, savesData } from './card-films.js';
import { fitTitle } from './card-title.js';
import { swingIn, tiltByFinger } from './card-touch.js';
import { FilmOnCard } from './film-on-card.js';

const LIES_STILL = 560, // ms until a card that comes in lies still: nothing is built before that
  OWN_MOMENT = 20, // ms, so that building doesn't fall together with the end of the movement
  STIRRED_FOR = 1500, // ms a card is drawn after a touch, for who wants less motion
  ANSWERS_FOR = 4000, // the same for a card that answers to the finger: everything on it has to come to rest
  HAND =
    'M8 1.500a1.600 1.600 0 0 1 1.600 1.600V8l5 1.100a2.400 2.400 0 0 1 1.900 2.700l-.7 4.200a3 3 0 0 1-3 2.500H9.300a3 3 0 0 1-2.400-1.200L3 12.100a1.500 1.500 0 0 1 2.300-1.900l1.100 1.100V3.100A1.600 1.600 0 0 1 8 1.500z',
  LEFT_FOR_GOOD = 1000, // ms its screen is away. It is built anew when somebody comes back
  ROOM = 0.8; // how much of its canvas a card takes: the rest is for the corners that lean out, and its shadow
const PRINT = { pics: LARGE_FOLDER, depth: DEPTH_FOLDER, font: 'anybody.woff2', room: ROOM };

/* ---------- the printer: the script for the graphics chip, and what Pepper says about each card ---------- */
let printer = null;
async function loadPrinter() {
  const [graphics, lines] = await Promise.all([
    import('../../graphics/owned-card.js').then(async loaded => {
      await loaded.awake();
      return loaded;
    }),
    fetch('lines.json')
      .then(answer => (answer.ok ? answer.json() : {}))
      .catch(() => ({})),
  ]);
  return { mount: graphics.mountOwned, lines };
}
const getPrinter = () =>
  (printer ||= loadPrinter().catch(error => {
    printer = null;
    throw error;
  }));
/** Gets the chip ready ahead of the first card. */
export const warmPrinter = () => {
  getPrinter().catch(() => {});
};
/** Somebody asked for it already. */
export const isPrinterWarm = () => !!printer;

/** The pack opening is a page in a frame (screens/packs/opening/): it shows the same card, made here. pause: waits for a quiet moment, between two steps of the work */
export function lendCardToOpening() {
  window.pdCard ||= async (canvas, id, pause) => {
    const { mount, lines } = await getPrinter();
    return mount(canvas, id, { ...PRINT, lines, pause });
  };
  warmPrinter();
}

/* ---------- one card comes to life ---------- */
const isInFront = element => element.closest('.scr') === currentScreen;

function makeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.className = 'live';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `inset:${(1 - 1 / ROOM) * 50}%;width:${100 / ROOM}%;height:${100 / ROOM}%`;
  return canvas;
}
/** A large card gets by with fewer dots for each point. */
function fitCanvas(element, card) {
  const width = element.clientWidth / ROOM,
    height = element.clientHeight / ROOM,
    affordable = Math.sqrt(12e5 / (width * height));
  card.size(width, height, Math.min(devicePixelRatio || 1, Math.max(2, Math.min(2.5, affordable))));
}

/** Draws the card in every frame while it is seen, and gives everything back once its screen is gone. Returns stir(ms): something moves, for so long. */
function keepDrawing(element, { card, canvas, film }) {
  let isSeen = true,
    drawnUntil = 0,
    last = 0,
    leftAt = 0;
  const eye = new IntersectionObserver(([entry]) => {
      isSeen = entry.isIntersecting;
    }),
    size = new ResizeObserver(() => fitCanvas(element, card));
  eye.observe(element);
  size.observe(element);

  function free() {
    eye.disconnect();
    size.disconnect();
    card.dispose();
    canvas.remove();
    element.classList.remove('on');
    film?.free();
  }
  function draw(now) {
    const isFront = isInFront(element);
    leftAt = isFront ? 0 : leftAt || now;
    if (!element.isConnected || (leftAt && now - leftAt > LEFT_FOR_GOOD)) {
      free();
      return;
    }
    requestAnimationFrame(draw);
    const isShown = isSeen && isFront;
    film?.playOrPause(isShown);
    if (isShown && !(calm.matches && now > drawnUntil)) {
      film?.fade(now - last);
      if (!film?.hidesCard) card.render(now);
    }
    last = now;
  }
  return {
    draw,
    stir: (ms = STIRRED_FOR) => {
      drawnUntil = performance.now() + ms;
    },
  };
}

/** The living card on its canvas, or null: it can't be made here, or nobody looks any more. */
async function mountWhenStill(element, piece, liesStill) {
  const isWanted = () => element.isConnected && isInFront(element),
    { mount, lines } = await getPrinter();
  await liesStill;
  await wait(OWN_MOMENT);
  if (!isWanted()) return null;
  const canvas = makeCanvas(),
    card = mount(canvas, piece.id, { ...PRINT, lines });
  if ((await card.ready) && isWanted()) return { canvas, card };
  card.dispose();
  return null;
}

/** byHand: it is the one card on its screen, and a finger can hold it. onFlick: see card-touch.js */
async function wakeCard(element, piece, { byHand, onFlick }) {
  dropOtherFilms(piece.id);
  const hasFilm = playsFilm(piece),
    onlyOnRequest = byHand && isMovie(piece),
    blob = hasFilm ? fetchFilm(piece.id, onlyOnRequest ? 'low' : 'high').catch(() => {}) : null,
    liesStill = wait(LIES_STILL);
  try {
    const made = await mountWhenStill(element, piece, liesStill);
    if (!made) return;
    const { card, canvas } = made,
      film = hasFilm ? new FilmOnCard({ element, card, piece, film: blob, byHand, onlyOnRequest }) : null;
    fitCanvas(element, card);
    element.card = card; // tests look at it
    const { draw, stir } = keepDrawing(element, { card, canvas, film });
    card.render(performance.now());
    element.append(canvas);
    requestAnimationFrame(() => element.classList.add('on'));
    stir();
    if (byHand) {
      const answers = FINGER_CARDS[piece.id]; // a finger plays on it, so a flick doesn't bring the next one
      tiltByFinger(element, card, {
        room: ROOM,
        onMove: () => stir(answers && ANSWERS_FOR),
        onFlick: answers ? null : onFlick,
      });
      if (!calm.matches) swingIn(element, card, !answers);
      if (answers?.act) addCardButton(element, { icon: HAND, words: answers.act }, () => stir(card.act() * 1000));
    }
    requestAnimationFrame(draw);
    await film?.start(canvas);
  } catch {} // its picture stays
}

/** The rarest card of a pack comes to life while the five lie there. */
export function wakeInPlace(element, piece) {
  if (!calm.matches && !savesData()) wakeCard(element, piece, { byHand: false });
}

/** A large card that tilts, and moves if it can: an element for a .deal box. onFlick(1 or -1): a flick asks for the next one or the one before */
export function largeCard(id, { onFlick } = {}) {
  const piece = pieceById(id),
    element = document.createElement('div');
  element.className = `kard print big ${cardClass(piece)}`;
  element.innerHTML = cardFace(piece);
  element.of = id; // screen-changes.js and album-motion.js read it
  const picture = element.querySelector('.face');
  picture.style.backgroundImage = `url(${smallPicture(piece)})`; // the small one, until the large one is there
  picture.onload = () => {
    picture.style.backgroundImage = '';
  };
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', `${piece.name}, ${rarityName(piece)}`);
  requestAnimationFrame(() => {
    if (!element.isConnected) return;
    const screen = element.closest('#one,#shared');
    if (screen) fitTitle(screen);
    wakeCard(element, piece, { byHand: true, onFlick });
  });
  return element;
}
