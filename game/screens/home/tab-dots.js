// A dot on a button at the bottom: something waits there.
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { onShow } from '../../ui/show-screen.js';
import { tabs } from './poster-elements.js';
import { POSTERS, packsWaiting } from './posters.js';

/* For packs only until the player has been to look, because some like to save their treats up. */
let seenPacks = 0;
onShow(id => {
  if (id === 'packs') seenPacks = packsWaiting();
});
function packIsNew() {
  const packs = packsWaiting();
  if (packs < seenPacks) seenPacks = packs;
  return packs > seenPacks;
}

/** By poster: what a screen reader says about the dot, or nothing. */
const REASONS = {
  daily: () => E.S.lvl > 0 && !E.S.daily[E.dayKey()] && 'today’s puzzle is waiting',
  cards: () => packIsNew() && 'a pack is ready',
  friends: () =>
    people.on() && (people.me().asks > 0 ? 'somebody wants to be friends' : people.run ? 'a race is waiting' : ''),
};
export function updateDots() {
  POSTERS.forEach((poster, i) => {
    const tab = tabs[i],
      reason = REASONS[poster.id]?.() || '';
    if ((tab.dataset.why || '') === reason) return;
    tab.dataset.why = reason;
    tab.classList.toggle('dot', !!reason);
    if (reason) tab.setAttribute('aria-label', `${poster.tab}, ${reason}`);
    else tab.removeAttribute('aria-label');
  });
}
