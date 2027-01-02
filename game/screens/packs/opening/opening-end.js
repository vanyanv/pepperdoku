// The end of every opening, also of one that went wrong: pack-shop.js then shows the five cards itself.
import { endRecording } from '../../../sound/recorded-sounds.js';
import { suspendLiveEngine } from '../../../sound/live-engine.js';
import { cardsOnTable, forgetCard, keptKeys } from './opening-cards.js';
import { elements, page, tellShop } from './opening-page.js';
import { opening } from './opening-state.js';

const KEEP_MS = 600; // the last picture stays so long, for the change to pack-shop.js's own cards

function cleanUp() {
  elements.deck.replaceChildren();
  page.effects.bits.length = 0;
  for (const { card } of cardsOnTable()) if (!keptKeys.has(card.key)) forgetCard(card.key);
  for (const card of opening.hand || []) if (!keptKeys.has(card.key)) forgetCard(card.key);
  opening.deck = null;
  suspendLiveEngine();
}

/** Sounds that go on until somebody stops them */
export const LASTING_SOUNDS = ['paper', 'hum', 'purr'];

export function leave() {
  if (page.hasLeft) return;
  page.hasLeft = true;
  opening.cinema?.shut(true);
  opening.cinema = opening.filmOnScreen = null;
  page.isOpen = false;
  const run = ++page.run;
  opening.phase = '';
  clearInterval(opening.heartbeat);
  endRecording();
  for (const name of LASTING_SOUNDS) opening[name]?.stop();
  tellShop('opened');
  setTimeout(() => {
    if (run === page.run && !page.isOpen) cleanUp();
  }, KEEP_MS);
}
