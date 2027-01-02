// The cards and outfits, sorted the way the screens ask for them.
import { LIST, PACK_LOOKS, PRIZES } from '../../rules/piece-catalog.js';

/** Every card that hides in a pack. */
export const CARDS = LIST.filter(piece => !piece.outfit);
/** The same by the number of their pack. */
export const CARDS_BY_PACK = PACK_LOOKS.map((_, pack) => CARDS.filter(card => card.pack === pack));
/** The cards that are won by playing. */
export const PRIZE_CARDS = PRIZES.filter(piece => !piece.outfit);
/** Every outfit, also the ones that are won by playing. */
export const OUTFITS = [...LIST, ...PRIZES].filter(piece => piece.outfit);

/** The rarest first. Among the same the order stays. */
export const rarestFirst = pieces => [...pieces].sort((a, b) => b.rung - a.rung);
