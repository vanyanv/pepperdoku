// Everything there is to find, ready to use: the rows of data/piece-list.js and data/pack-list.js turned into cards, outfits and packs.
import { MOVED_PIECES, PACK_LIST, SHELF_ORDER } from '../data/pack-list.js';
import { PIECES, PRIZES as PRIZE_ROWS } from '../data/piece-list.js';
import { FAMILY_PACK, packNumber } from './packs/prices.js';
import { FIRST_OUTFIT_KIND, RUNG, isOutfitKind, rungOf } from './packs/rarity.js';

/** For each old pack, the number of the one its things are in today. */
const PACK_TODAY = PACK_LIST.map(({ id, joined }) => packNumber(joined || id));
/** An outfit's `r` by its kind, from the regular ones up: the same scale as for cards, where r is the kind. */
const OUTFIT_R = [0, 1, 2, 4, 8, 9];

function packToday(id, first, rung) {
  if (first < 0) return first;
  if (rung === RUNG.FAMILY) return FAMILY_PACK;
  return Object.hasOwn(MOVED_PIECES, id) ? packNumber(MOVED_PIECES[id]) : PACK_TODAY[first];
}
/**
 * One row as the game uses it.
 *   first, kind  the pack it came out in and what it was made as: the old rules go by these.   pack, rung: where it is and how rare it is today. pack -1: won by playing
 *   r       how rare it looks, 0 to 9.   outfit: an outfit, not a card.   n: a card's number in its pack
 *   art     of a card: 'd', 'f' or 'v', see piece-list.js.   ink: of an outfit
 *   fx      the moving light.   by: how a prize is won.   world, glow: the painted place and its light.   place: does it stand in any place, painted or moving?
 */
function toPiece([id, name, first, kind, fx, artOrInk, by, world = 0, glow]) {
  const outfit = isOutfitKind(kind),
    rung = rungOf(kind, artOrInk);
  return {
    id,
    name,
    first,
    pack: packToday(id, first, rung),
    kind,
    rung,
    fx,
    by: by || undefined,
    world,
    glow,
    place: !!world || (outfit && !!PACK_LIST[first]?.livingPlaces),
    outfit,
    ...(outfit ? { ink: artOrInk, r: OUTFIT_R[kind - FIRST_OUTFIT_KIND] } : { art: artOrInk, r: kind }),
  };
}
function numberCards(pieces) {
  const last = {};
  for (const piece of pieces) if (!piece.outfit) piece.n = last[piece.pack] = (last[piece.pack] || 0) + 1;
  return pieces;
}

/** Everything that hides in a pack, in the order the logs count on. */
export const LIST = numberCards(PIECES.map(toPiece));
/** Won by playing: never in a pack, never for treats or stars. */
export const PRIZES = PRIZE_ROWS.map(toPiece);
/** True once playing brings the prizes. Until then they have no page to share: run site/og.mjs after changing it. */
export const PRIZES_CAN_BE_WON = false;
/** Pepper as she is. Always there. */
export const JUST_PEPPER = { id: 'none', name: 'Just Pepper', pack: -1, kind: -1, r: 0, outfit: true, ink: 'tomato' };

const byId = new Map([JUST_PEPPER, ...LIST, ...PRIZES].map(piece => [piece.id, piece]));
/** A card or an outfit, or undefined. */
export const pieceById = id => byId.get(id);
/** Lizzy, Jack and the Baby Peppers: they are in every pack. A shared link says that somebody found one, and not which. */
export const isFamily = piece => piece.rung === RUNG.FAMILY;

/** How a pack looks, by its number. Prices are in packs/prices.js, odds in packs/todays-packs.js. */
export const PACK_LOOKS = PACK_LIST;
const saysPack = name => / pack$/i.test(name);
/** A pack by its full name: "Classic pack", but "The Sin Pack", which says it already. */
export const packTitle = ({ name }) => (saysPack(name) ? name : `${name} pack`);
/** The same in the middle of a sentence: "the Classic pack", "The Sin Pack". */
export const packInWords = pack => (saysPack(pack.name) ? pack.name : `the ${packTitle(pack)}`);
/** All of a kind, after "in": "Classic packs", "The Sin Pack". */
export const packsInWords = pack => (saysPack(pack.name) ? pack.name : `${packTitle(pack)}s`);
/** The numbers of the packs that can be opened, the way they stand on the shelf, and of the pages of the album. */
export const SHELF = SHELF_ORDER.map(packNumber),
  ALBUM_PAGES = [...SHELF, FAMILY_PACK];
