// On a developer's own computer a screen opens by its address (localhost/#table), and the tests get at the game. Nowhere else.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { cards } from '../state/collection/collection.js';
import { native } from '../platform/iphone.js';
import { isScreen } from '../ui/screen-loader.js';

const isHere = !native.app && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

/** Gives tests and the console `window.pd`. */
export async function openToTests() {
  if (!isHere) return;
  const ui = await import('./test-names.js'); // nobody else needs that list, so no player loads it
  window.pd = { E, ui, cards, people };
}

/** The screen that the address asks for, or null. Look before readLink() empties the address. */
export function screenInAddress() {
  const name = isHere && /^#([a-z]+)$/.exec(location.hash)?.[1];
  return name && isScreen(name) ? name : null;
}
