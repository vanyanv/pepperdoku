// What the cards that are little stages are made of (graphics/layered-card.js), kind by kind. Small, so that whoever only fetches pictures ahead needs nothing else.

import { FINGER_CARDS } from '../data/finger-cards.js';

/** The layers of each kind, besides its words and its back. A special card has its heights in mid. */
export const LAYERS = {
  regular: ['sky', 'frame'],
  rare: ['sky', 'frame'],
  superRare: ['sky', 'her', 'frame'],
  fullArt: ['sky', 'mid', 'her'],
  legendary: ['sky', 'her', 'frame'],
  special: ['sky', 'mid'],
  movie: ['sky', 'her', 'frame'],
  outfit: ['sky', 'her'],
};

/** By rung, see RUNGS in rarity.js. The family has cards of its own. */
const KIND_OF_RUNG = ['regular', 'rare', 'superRare', 'fullArt', 'legendary', 'special', 'movie', '', 'outfit'],
  SHARE_A_FRAME = new Set(['regular', 'rare']);

/** The layers that only this card has: [sky, her, …]. All regular cards of a pack share one frame, and all rare ones.
 *  A card that answers to a finger has a list of its own. */
export function ownLayers({ id, rung }) {
  const finger = FINGER_CARDS[id];
  if (finger) return finger.parts;
  const kind = KIND_OF_RUNG[rung];
  return LAYERS[kind].filter(part => part !== 'frame' || !SHARE_A_FRAME.has(kind));
}
