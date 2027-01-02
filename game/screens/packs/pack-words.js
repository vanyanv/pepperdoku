// What the shop says about a pack: whether it can be opened, what it costs, and how much of it was found.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { PACK_PRICE } from '../../rules/packs/prices.js';
import { LIST, PACK_LOOKS, SHELF } from '../../rules/piece-catalog.js';
import { FISH } from '../../ui/screens.js';

const isOffline = () => navigator.onLine === false;
/** On a button or in a heading, while the next packs are not here. They come from the server, 20 or more at a time. */
const waitingLabel = () => (isOffline() ? 'Go online for more' : 'Fetching packs…');
/** The same in full, for a toast. */
export function waitingWords() {
  if (!isOffline()) return 'Pepper is fetching your next packs. Give her a few seconds, then tap again.';
  return people.on()
    ? 'Opening a pack needs a connection, so what’s inside is safe on your account. Your treats are waiting.'
    : 'You’ve opened every pack on this phone. Go online for a moment and Pepper fetches the next ones. Your treats are safe.';
}

/** What the big button says for a pack: [html, class]. */
export function offerFor(pack) {
  switch (cards.why(pack)) {
    case 'free':
      return ['Open one free', 'go'];
    case 'yes':
      return [
        `<span class="vh">Open for ${PACK_PRICE} treats</span><span aria-hidden="true">Open for ${PACK_PRICE}</span>${FISH}`,
        'go',
      ];
    case 'wait':
      return [waitingLabel(), 'off'];
    default:
      return ['Get treats', 'go'];
  }
}

/** "3 of 41 found" */
export function foundIn(pack) {
  const { have, all } = cards.set(pack);
  return have === all ? `All ${all} found` : `${have} of ${all} found`;
}

const outfitsIn = pack => LIST.filter(piece => piece.outfit && piece.pack === pack).length;
/** The line under the name of a pack up close. */
export function noteFor(pack) {
  const outfits = outfitsIn(pack),
    first =
      cards.why(pack) === 'empty'
        ? `${counted(PACK_PRICE - cards.treats, 'more treat', 'more treats')} needed`
        : PACK_LOOKS[pack].when;
  return `${first}. ${cards.set(pack).all} cards to find${outfits ? `, and ${outfits} outfits` : ''}. Five in each pack.`;
}

/** How many packs the player can pay with treats. */
export const packsForTreats = () => Math.floor(cards.treats / PACK_PRICE);
/** What the price means for this player right now. Every pack costs the same. */
export function enoughWords() {
  const { free, treats } = cards,
    packs = formatNumber(packsForTreats()),
    canPay = treats >= PACK_PRICE;
  if (SHELF.some(pack => cards.why(pack) === 'wait')) return waitingLabel();
  if (free) return `${free} free${canPay ? `, then ${packs}` : ''}`;
  return canPay ? `Enough for ${packs}` : `${PACK_PRICE - treats} more needed`;
}

/** The button to the next level: [words, fn]. */
export const nextLevel = () => [`Play level ${formatNumber(E.S.lvl + 1)}`, () => E.play()];
