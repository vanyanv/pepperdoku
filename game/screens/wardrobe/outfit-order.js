// Which outfits the wardrobe shows, and in which order.
import { JUST_PEPPER, LIST, PRIZES, pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';

const PRIZE_OUTFITS = PRIZES.filter(piece => piece.outfit),
  OUTFITS = [JUST_PEPPER, ...LIST.filter(piece => piece.outfit)];

/** So many outfits are a long wardrobe: no more than this is kept ready at once. More than a screen shows. */
export const LONG_WARDROBE = 60;

/** Nobody hears of a prize before prizes can be won, or before it is there. */
const shownOutfits = () => [...OUTFITS, ...PRIZE_OUTFITS.filter(piece => cards.prizes || cards.own(piece.id))];

/** What she wears, then what is hers, then what is still to find. */
export function outfitsInOrder() {
  const worn = pieceById(cards.wear),
    others = shownOutfits().filter(outfit => outfit !== worn);
  return [worn, ...others.filter(outfit => cards.own(outfit.id)), ...others.filter(outfit => !cards.own(outfit.id))];
}

/** The page of an outfit has its ink once it's hers. Until then it's gray, so nobody takes a try-on for the real thing. */
export const pageInkOf = outfit => (cards.own(outfit.id) ? outfit.ink : 'ash');
