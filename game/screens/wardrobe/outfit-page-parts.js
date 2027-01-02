// The pieces on the page of an outfit that are not in the row of heads.
import { outfitCardSmall } from '../../art.js';
import { cards } from '../../state/collection/collection.js';

/** The outfit as a card, in the corner. It opens the card. */
export const cardButton = outfit =>
  outfit.id === 'none' || !cards.own(outfit.id)
    ? ''
    : `<button class="mini kard print" aria-label="${outfit.name} as a card"><img class="face" decoding="async" src="${outfitCardSmall(outfit.id)}" alt=""></button>`;

/** Leads to the grid. */
export const ALL_BUTTON =
  '<button class="zoom" data-all><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M1 1h6v10H1zM9 1h6v10H9zM17 1h6v10h-6zM1 13h6v10H1zM9 13h6v10H9zM17 13h6v10h-6z"/></svg>All outfits</button>';
