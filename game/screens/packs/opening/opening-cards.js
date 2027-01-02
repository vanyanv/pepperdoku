// The cards and the bag of the next opening, made ahead. The page around this one prints the cards (parent.pdCard), so there is one chip and one set of pictures for both.
import { cardSmall } from '../../../art.js';
import { loadPicture } from '../../../lib/pictures.js';
import { getFilmSound } from '../../../sound/recorded-sounds.js';
import { page } from './opening-page.js';
import { HOME } from './opening-packs.js';
import { opening, pace, view } from './opening-state.js';
import { rest } from './quiet-work.js';

/** How much of its canvas a card fills: the rest is for when it leans. */
export const CARD_PART = 0.8;

/**
 * By key. Each is a promise for a card on the table:
 * card, canvas, foil         what pack-shop.js said about it, and what draws it (graphics/foil-card.js). isPicture: see pictureCard
 * element, x y r s, vx …     its place from the middle, turn and size, and how fast they change
 * isFaceDown, sleeps, gone   sleeps: nobody has seen it yet, see wakeCard. gone: 0 it lies there, 1 it flies off, 2 it is off the screen
 * video, film, sound, song   film: how much of it is seen on the card, 0 to 1, missing until it plays. sound turns into song once it is heard
 */
const cards = new Map();
/** The keys of the cards that the next opening needs: those are kept. */
export const keptKeys = new Set();

/** A pack can hold the same card twice, so each place in the hand has a key of its own. */
export function withKeys(hand) {
  const seen = {};
  return hand.map(card => ({ ...card, key: card.id + (seen[card.id] = (seen[card.id] || 0) + 1) }));
}

/** Gives the card the right size, when it has another one. */
export function fitCard(item) {
  const dots = pace.dots('card', 1.2);
  if (item.width === view.cardWidth && item.dots === dots) return;
  item.width = view.cardWidth;
  item.dots = dots;
  item.foil.size(view.cardWidth / CARD_PART, (view.cardWidth * 1.4) / CARD_PART, dots);
}

async function printCard(card) {
  const canvas = document.createElement('canvas'),
    foil = await parent.pdCard(canvas, card.id.replace(/^f_/, ''), rest);
  if (!(await foil.ready)) throw Error('no chip');
  await rest();
  const item = { card, canvas, foil };
  fitCard(item);
  foil.render(performance.now());
  return item;
}

/* ---------- a card whose print is still on its way ----------
   Its print is up to eight sheets for the graphics chip, and a slow phone needs seconds for five of those. Nobody waits for them: its picture lies there until then. */
const BACK = new URL(HOME + cardSmall('back'), location.href).href;

/** Takes every order a living card takes, and does nothing. */
const stillFoil = () =>
  Object.fromEntries(
    ['set', 'size', 'render', 'draw', 'tilt', 'press', 'film', 'turn', 'flip'].map(name => [name, () => {}]),
  );

/** A card on the table, as in `cards`, made of its picture. Same picture as among the five cards afterwards, so it is only fetched once. */
export async function pictureCard(card, isFaceDown) {
  const canvas = new Image();
  canvas.src = isFaceDown ? BACK : card.face;
  await canvas.decode();
  return { card, canvas, foil: stillFoil(), isPicture: true };
}

/** The print takes the place of the picture, wherever the card is by now. */
export function takePrint(item, { canvas, foil }) {
  canvas.style.filter = item.canvas.style.filter;
  item.canvas.replaceWith(canvas);
  Object.assign(item, { canvas, foil, isPicture: false, width: 0 });
  fitCard(item);
  if (item.sleeps) foil.sleep?.();
  foil.set(0, 0, item.isFaceDown ? 1 : 0);
  foil.render(performance.now());
  foil.draw();
}

/** Now it is seen for the first time. A layered card makes an entrance (graphics/layered-entrance.js), all others lie there as before. */
export function wakeCard(item) {
  item.sleeps = false;
  item.foil.wakeUp?.();
}

const AT_ONCE = 3; // prints made at the same time. All five together, and the first one is done as late as the last

/**
 * Makes the prints of a hand in the order they are needed: the first card, the best one, the others. isWanted: asked before each.
 * Gives a promise for each card of the hand.
 */
export function printHand(hand, isWanted) {
  const order = [...new Set([0, hand.length - 1, ...hand.keys()])],
    prints = [];
  order.forEach((place, turn) => {
    const before = prints[order[turn - AT_ONCE]] ?? Promise.resolve(),
      print = () => (isWanted() ? loadCard(hand[place]) : Promise.reject(Error('nobody waits for it')));
    prints[place] = before.then(print, print);
    prints[place].catch(() => {}); // whoever needs it hears it
  });
  return prints;
}

/** One that failed is forgotten, so the next ask tries again. */
export function loadCard(card) {
  const known = cards.get(card.key);
  if (known) return known;
  const coming = printCard(card);
  cards.set(card.key, coming);
  coming.catch(() => {
    if (cards.get(card.key) === coming) cards.delete(card.key);
  });
  return coming;
}

export function forgetCard(key) {
  const coming = cards.get(key);
  cards.delete(key);
  coming
    ?.then(item => {
      item.video?.pause();
      if (item.videoAddress) URL.revokeObjectURL(item.videoAddress);
      item.foil.dispose();
    })
    .catch(() => {});
}

export const knownKeys = () => [...cards.keys()];

/** Starts a film card's film. It is seen once it plays. */
export function startFilm(item) {
  const { card } = item;
  if (!card.film || page.isCalm || item.video) return;
  if (card.heard) item.sound = getFilmSound(card.heard);
  item.video = document.createElement('video');
  fetch(card.film)
    .then(answer => {
      if (!answer.ok) throw 0;
      return answer.blob();
    })
    .then(blob => {
      if (!cards.has(card.key)) return;
      item.videoAddress = URL.createObjectURL(blob);
      Object.assign(item.video, { muted: true, loop: true, playsInline: true, src: item.videoAddress });
      item.video.play().catch(() => {});
      item.film = 0;
    })
    .catch(() => {});
}

/** The bag's front, width for height */
export const bagShape = { ratio: 0.59 };
let wornPack = null,
  wearing = null;

/** Puts a pack's pictures on the bag. The same pack again costs nothing. */
export function wearPack(pack) {
  if (wornPack === pack) return wearing;
  wornPack = pack;
  wearing = (async () => {
    const [front, back] = await Promise.all([
      loadPicture(`a/w${pack.file}.webp`),
      loadPicture(`a/r${pack.place}.webp`),
    ]);
    await rest();
    bagShape.ratio = await page.effects.dress(front, back, () => (page.isOpen ? 0 : rest()));
    front.close?.();
    back.close?.();
    if (pack.opens === 'strike') page.effects.cut();
    if (pack.opens === 'launch') page.effects.fuel();
  })().catch(error => {
    wornPack = null;
    throw error;
  });
  return wearing;
}

/** The cards on the table, [] before there are any */
export const cardsOnTable = () => opening.deck || [];
