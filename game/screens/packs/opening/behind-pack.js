// What a pack was hiding when it doesn't simply give its cards: somebody was asleep behind it. She wakes up, and brings the cards.
import { handSounds } from '../../../sound/opening-sounds.js';
import { layCards } from './cards-out.js';
import { showCard } from './deck-steps.js';
import { elements, page } from './opening-page.js';
import { opening } from './opening-state.js';
import { animate, setButtons } from './opening-words.js';
import { showAwake, skipWaking, wakeWorld } from './woken-world.js';

const RISES = [
  { translate: '0 90vh', scale: 0.7 },
  { translate: '0 0', scale: 1 },
];

/** The five cards rise from below, in front of her. */
async function dealFromHer() {
  setButtons();
  opening.darkness = 0.84;
  if (!(await layCards())) return;
  showCard(0);
  animate(elements.deck, RISES, { duration: 640, easing: 'cubic-bezier(.2,.9,.25,1)' });
  handSounds.thud();
}

/** The pack is gone: the film, then the cards. */
export async function wakeHer() {
  const { run } = page;
  Object.assign(opening, { phase: 'wake', time: 0, bag: null, lamp: 0, darkness: 0 });
  setButtons(['Skip', skipWaking]);
  await wakeWorld(opening.pack);
  if (run !== page.run) return;
  showAwake(opening.pack);
  await dealFromHer();
}
/** She has the stage to herself. */
export function wakeFrame() {
  opening.hint = null;
}

/** With less motion the pack is simply open. */
export async function openCalmly() {
  Object.assign(opening, { phase: 'burst', time: 0, bag: null, pointer: null });
  setButtons();
  handSounds.open(0);
  showAwake(opening.pack);
  await dealFromHer();
}
