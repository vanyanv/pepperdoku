// How a card or an outfit is printed: what the graphics need to know to show it. The rows are in data/prints-*.js.
import { CAT_GODS_PRINTS } from '../data/prints-cat-gods.js';
import { FAR_DINNER_PRINTS } from '../data/prints-far-dinner.js';
import { NINE_LIVES_PRINTS } from '../data/prints-nine-lives.js';
import { CARD_PRINTS, OUTFIT_PRINTS, PICTURE_FOILS, PICTURE_PLACES } from '../data/prints-painted.js';
import { SIN_PACK_PRINTS } from '../data/prints-sin-pack.js';
import { FIRST_OUTFIT_KIND } from './packs/rarity.js';
import { LIST, PACK_LOOKS, PRIZES, pieceById } from './piece-catalog.js';

const INKS = {
    cobalt: '#4f7dff',
    tomato: '#ff5a36',
    pink: '#ff8cbe',
    leaf: '#2fbf6b',
    marigold: '#ffbe14',
    sky: '#8fc7ff',
    violet: '#a578ff',
  },
  PRIZE_INK = '#dcec3a';
const mapById = rows => new Map(rows.map(row => [row.id, row]));
/** The cards that were printed ahead, by id. Their pictures are in art/cards/nine-lives/ and art/cards/sin-pack/. */
export const NINE_LIVES = mapById(NINE_LIVES_PRINTS),
  SIN_PACK = mapById(SIN_PACK_PRINTS);
/** The cards that are made of layers, by id. Their pictures are in art/cards/layered/. */
export const LAYERED = mapById([...CAT_GODS_PRINTS, ...FAR_DINNER_PRINTS]);

/** Every id that can be printed. */
export const PRINTED_IDS = [...LIST, ...PRIZES].map(piece => piece.id);

/** How many cards each pack has: the 30 in 4/30 */
const cardsInPack = {};
/** The cards that were printed ahead carry numbers that count their outfits. A card that joined such a pack later has none, or two would have the same. */
const numberedAhead = new Set(
  [...NINE_LIVES.keys(), ...SIN_PACK.keys(), ...LAYERED.keys()].map(id => pieceById(id).first),
);
for (const { pack, n } of LIST) if (n) cardsInPack[pack] = Math.max(cardsInPack[pack] || 0, n);

/** Where the hole for the ribbon is, by how rare the outfit is */
const holeOf = step => (step > 4 ? 0.545 : step > 3 ? 0.505 : 0.622);
const outfitPrint = ([thickness, metal, shape, tune, foil], step) => ({
  print: 'tag',
  body: [thickness, 0.08, 0, metal, step ? 0 : 0.5],
  shape,
  tune,
  foil,
  step,
  hole: holeOf(step),
});
/** By kind */
const PRINTS = [...CARD_PRINTS, ...OUTFIT_PRINTS.map(outfitPrint)];
if (CARD_PRINTS.length !== FIRST_OUTFIT_KIND) throw new Error('prints-painted.js needs one row for each kind of card');

/** 'lathe @.5,.27 *0.7 #ffd87a' -> { foil, at, strength, ink, join } */
function readFoil(text = '') {
  const found = {};
  for (const word of text.split(' ')) {
    if (word[0] === '#') found.ink = word;
    else if (word[0] === '@') found.at = word.slice(1).split(',').map(Number);
    else if (word[0] === '*') found.strength = +word.slice(1);
    else if (word === 'join') found.join = true;
    else if (word) found.foil = word;
  }
  return found;
}
/** The color of the pack it came out in, for good */
const usualInk = piece => {
  if (piece.outfit) return INKS[piece.ink];
  return piece.pack < 0 ? PRIZE_INK : INKS[PACK_LOOKS[piece.first].ink];
};

/** One thing as card-print.js and foil-card.js want it, or null. line: the sentence under its name. */
export function paintedCard(id, line = '') {
  const piece = PRINTED_IDS.includes(id) ? pieceById(id) : null;
  if (!piece) return null;
  const usual = PRINTS[piece.kind],
    own = readFoil(PICTURE_FOILS[id]),
    [strength, brightness, ...rest] = usual.tune;
  return {
    id,
    kind: 'own',
    print: usual.print,
    name: piece.name,
    line,
    pack: piece.pack,
    from: piece.pack < 0 ? 'Won by playing' : PACK_LOOKS[piece.pack].name,
    no: piece.n && !numberedAhead.has(piece.pack) ? `${piece.n}/${cardsInPack[piece.pack]}` : '',
    step: usual.step ?? 0,
    outfit: piece.outfit,
    cut: piece.outfit || piece.art === 'f',
    ink: own.ink || usualInk(piece),
    foil: own.foil || usual.foil || 'etch',
    tune: own.strength ? [strength * own.strength, brightness + 0.1, ...rest] : usual.tune,
    at: own.at || [0.5, 0.4],
    body: usual.body,
    shape: usual.shape || '',
    hole: usual.hole,
    core: usual.core,
    join: own.join,
    place: PICTURE_PLACES[id] || [[0, 0, 1000]],
    eyes: null,
  };
}
