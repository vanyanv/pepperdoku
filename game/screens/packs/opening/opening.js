// Opening a pack: a page of its own, in a frame. pack-shop.js sends the cards and shows them again afterwards.
// It knows nothing about odds or treats. It hears { do: 'warm' | 'size' | 'hold' | 'open' | 'fit' | 'stop' | 'free' } and says { pack: 'ready' | 'plain' |
// 'playing' | 'opened' }. Whatever goes wrong in here ends with 'opened', and then pack-shop.js shows the five cards itself.
//
// The rule for all of it: nothing plays by itself while a finger could do it, and everything follows the finger exactly.
//   pack    pack-steps.js   lean it, turn it round, pull along the top: the seam opens as far as the finger has gone, and stays there when it stops
//           struck-pack.js, launched-pack.js   or strike it three times, or hold it until it flies, and behind-pack.js: watch who wakes up
//   deck    deck-steps.js   the cards are one real stack, face up. Push the top one away and see the next one under it
//   dark    great-card.js   the best card, if it is a good one, lies face down. Pepper's eyes say how good. The finger turns the card over
//   shown   deck-steps.js   it stays in the hand: lean it, and the light on it follows
// opening-frame.js runs all of them, opening-fingers.js hears the finger, and opening-state.js holds what they share.
import { glColorOf } from '../../../lib/colors.js';
import { prepareLiveSounds, closeLiveEngine, tone, wakeLiveEngine } from '../../../sound/live-engine.js';
import { holdSound } from '../../../sound/held-sounds.js';
import { endRecording } from '../../../sound/recorded-sounds.js';
import { markKeyboard, setSound } from './opening-buttons.js';
import {
  bagShape,
  cardsOnTable,
  fitCard,
  forgetCard,
  keptKeys,
  knownKeys,
  pictureCard,
  printHand,
  wearPack,
  withKeys,
} from './opening-cards.js';
import { leave } from './opening-end.js';
import './opening-fingers.js';
import { startsFaceDown } from './great-card.js';
import { startFrames } from './opening-frame.js';
import { glowOf, PACK_LOOKS } from './opening-packs.js';
import { elements, page, tellShop } from './opening-page.js';
import { bagPlace, insets, opening, pace, place } from './opening-state.js';
import { say, setButtons, tintEyes, tintLights } from './opening-words.js';
import { showNineEyes } from './nine-eyes.js';
import { stage } from './pack-model.js';
import { LAUNCH } from './launched-pack.js';
import { newBag, TEAR } from './pack-steps.js';
import { STRIKE } from './struck-pack.js';
import { fetchWorld, forgetWorlds, showWorld } from './woken-world.js';
import { inTime, noteMove, rest } from './quiet-work.js';

/**
 * How a pack is opened: { hint, itself: the name of the button that does it, darkness: of the room at first, frame(seconds), doItself(),
 * and for the finger take(pointer) which says whether it took it, pull(pointer, across), drop(pointer, isTap).
 * Some have burst(seconds): a frame after it has opened, draw(effects, seconds): flat shapes over the bag, and hangs, see bagPlace }
 */
const WAYS = { strike: STRIKE, launch: LAUNCH },
  wayOf = pack => WAYS[pack.opens] || TEAR;

/* ---------- one opening ---------- */

/** Nothing of the last opening may be left: pack-shop.js can start the next one before it is over. */
function clearTable(hand) {
  document.getElementById('kin')?.remove();
  for (const name of ['paper', 'hum', 'purr']) opening[name]?.stop();
  const before = cardsOnTable();
  elements.deck.replaceChildren();
  page.effects.bits.length = 0;
  place();
  for (const key of Object.keys(opening)) delete opening[key];
  for (const { card } of before) if (!hand.some(({ key }) => key === card.key)) forgetCard(card.key);
}

function setScene(pack) {
  const { root, night, soot, dim, lamp, rays, room, nine } = elements;
  night.className = pack.file === 'sin' ? 'sin' : ''; // in The Sin Pack she has horns
  root.style.setProperty('--ink', pack.ink);
  root.style.setProperty('--deep', pack.deep);
  tintLights('#fff');
  showWorld(pack);
  room.className = '';
  room.removeAttribute('src');
  Object.assign(night.style, { opacity: 0, visibility: 'hidden' });
  soot.style.opacity = '';
  dim.style.opacity = opening.darkness;
  lamp.style.opacity = rays.style.opacity = 0;
  say(pack.name);
  setButtons();
  nine.classList.remove('on');
  tintEyes('#ccff2e');
}

async function startOpening(pack, hand) {
  const run = ++page.run;
  page.isOpen = true;
  page.hasLeft = false;
  wakeLiveEngine();
  endRecording();
  clearTable(hand);
  Object.assign(opening, {
    pack,
    hand,
    way: wayOf(pack),
    phase: '',
    time: 0,
    darkness: wayOf(pack).darkness,
    lamp: 0,
    rays: 0,
    shaking: 0,
    idle: 0,
    pointer: null,
    glow: glColorOf(glowOf(hand.at(-1))),
    paper: holdSound('paper'),
    hum: holdSound('hum'),
    purr: holdSound('purr'),
  });
  setScene(pack);
  await new Promise(done => requestAnimationFrame(done));
  if (run !== page.run) return;
  tellShop('playing');
  opening.pictures = hand.map(card => pictureCard(card, startsFaceDown(card) && card === hand.at(-1)));
  for (const picture of opening.pictures) picture.catch(() => {}); // pack-steps.js asks again, and hears it then
  opening.prints = printHand(hand, () => run === page.run);
  try {
    await inTime(wearPack(pack), 7000);
  } catch {
    return run === page.run && leave();
  }
  if (run !== page.run) return;
  opening.bag = newBag(bagPlace(bagShape.ratio, opening.way.hangs));
  opening.phase = 'pack';
  opening.time = 0;
  showNineEyes(true);
  tone(196, 0.5, 0.08, { to: 294, type: 'triangle' });
  say(pack.name, page.isCalm ? '' : opening.way.hint);
  setButtons([page.isCalm ? 'Open it' : opening.way.itself, openBySelf], ['Skip', leave]);
  startFrames();
}

function openBySelf() {
  if (opening.phase === 'pack') opening.way.doItself();
}

addEventListener('resize', () => {
  if (!page.isOpen) return;
  place();
  for (const item of cardsOnTable()) if (!item.gone) fitCard(item);
  if (opening.bag) Object.assign(opening.bag, bagPlace(bagShape.ratio, opening.way.hangs));
});

/* ---------- what pack-shop.js asks for ---------- */

let warming = 0; // counts up, so that an older one stops

function setInsets({ st: top = 0, sb: bottom = 0, tx: text }) {
  Object.assign(insets, { top: top || 0, bottom: bottom || 0, text: text || insets.text });
  const { style } = elements.root;
  style.setProperty('--sat', insets.top + 'px');
  style.setProperty('--sab', insets.bottom + 'px');
  style.setProperty('--tx', insets.text);
}

/** Makes the next opening ready: the pack's pictures, the first and the best card, then the others. w, h: how large this page will be. */
async function warm(message) {
  const mine = ++warming,
    hand = withKeys(message.cards),
    isWanted = () => mine === warming && !page.isOpen;
  keptKeys.clear();
  for (const { key } of hand) keptKeys.add(key);
  try {
    for (const key of knownKeys()) if (!keptKeys.has(key) && !page.isOpen) forgetCard(key);
    setInsets(message);
    if (message.w && message.h) place(message.w, message.h);
    await rest();
    if (!isWanted()) return;
    await wearPack(PACK_LOOKS[message.p]);
    fetchWorld(PACK_LOOKS[message.p]);
    for (const { face } of hand) new Image().src = face;
    await Promise.allSettled(printHand(hand, isWanted));
    if (isWanted()) for (const file of ['night', 'night-shut', 'night-iris']) new Image().src = `a/${file}.webp`;
  } catch {} // then it is made when it is opened
}

function open(message) {
  warming++;
  keptKeys.clear();
  setInsets(message);
  page.canBuzz = message.buzz;
  setSound(!message.mute);
  markKeyboard(!!message.keys);
  elements.root.classList.toggle('night', !!message.night);
  startOpening(PACK_LOOKS[message.p], withKeys(message.cards)).catch(error => {
    console.warn('opening: ' + error);
    leave();
  });
}

/** Gives all memory back. */
function free() {
  page.isOpen = false;
  warming++;
  page.run++;
  opening.phase = '';
  for (const key of knownKeys()) forgetCard(key);
  forgetWorlds();
  page.effects?.free();
  closeLiveEngine();
}

const ORDERS = {
  warm,
  open,
  free,
  stop: leave,
  hold: noteMove,
  size(message) {
    setInsets(message);
    if (!page.isOpen) place(message.w, message.h);
  },
  fit(message) {
    setInsets(message);
    if (page.isOpen) dispatchEvent(new Event('resize'));
  },
};
addEventListener('message', event => {
  if (event.source === parent && event.origin === location.origin) ORDERS[event.data?.do]?.(event.data);
});

/* ---------- a mistake in here, or a graphics chip that gives up, must not cost anybody their cards ---------- */

const leaveIfOpen = () => {
  if (page.isOpen) leave();
};
addEventListener('error', leaveIfOpen);
addEventListener('unhandledrejection', leaveIfOpen);
elements.effects.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  leaveIfOpen();
  tellShop('plain');
});

async function start() {
  await rest();
  page.effects = await stage(elements.effects, pace, rest);
  await rest();
  tellShop(page.effects && parent.pdCard ? 'ready' : 'plain');
  await prepareLiveSounds(rest);
}
if (parent === window)
  location.replace('../../../'); // somebody opened this page by itself
else
  start().catch(error => {
    console.warn('opening: ' + error);
    tellShop('plain');
  });
