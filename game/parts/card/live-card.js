// A large card that lives: foil that answers to the light, depth, what moves in the painting, and its film. Drawn by the graphics chip (graphics/owned-card.js).
// Its picture lies there until the living card can take over, in the same place. Without a graphics chip the picture stays.
import { DEPTH_FOLDER, LARGE_FOLDER } from '../../art.js';
import { wait } from '../../lib/waiting.js';
import { PACK_LOOKS, pieceById } from '../../rules/piece-catalog.js';
import { currentScreen } from '../../ui/current-screen.js';
import { calm } from '../../ui/display-mode.js';
import { cardClass, cardFace, rarityName, smallPicture } from './card-face.js';
import { dropOtherFilms, fetchFilm, playsFilm, savesData } from './card-films.js';
import { fitTitle } from './card-title.js';
import { swingIn, tiltByFinger } from './card-touch.js';
import { FilmOnCard } from './film-on-card.js';

/** The number of the first pack whose cards were printed ahead. The films of these packs fill the whole card. */
export const FIRST_PRINTED_AHEAD = PACK_LOOKS.findIndex(pack => pack.id === 'nine');

const LIES_STILL = 560, // ms until a card that comes in lies still: nothing is built before that
  OWN_MOMENT = 20, // ms, so that building doesn't fall together with the end of the movement
  STIRRED_FOR = 1500, // ms a card is drawn after a touch, for who wants less motion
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

/** Draws the card in every frame while it is seen, and gives everything back once its screen is gone. Returns stir(): something moves. */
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
    stir: () => {
      drawnUntil = performance.now() + STIRRED_FOR;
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
    onlyOnRequest = byHand && piece.first >= FIRST_PRINTED_AHEAD,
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
      tiltByFinger(element, card, { room: ROOM, onMove: stir, onFlick });
      if (!calm.matches) swingIn(element, card);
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
  element.of = id; // screen-changes.js and collection-motion.js read it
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
