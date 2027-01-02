// Sharing a card, an outfit or a whole pack: the picture, the words and the link that go together.
import { PACK_LOOKS, isFamily, pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { postcard } from '../share-picture.js';
import { INK_BY_LOOK, rarityName, whereFound } from './card-face.js';
import { CARDS_BY_PACK, rarestFirst } from './card-lists.js';

/** The link for all of the family: it only says that they are in every pack. */
const FAMILY_LINK = 'secret';

/** A pack in the middle of a sentence: "the Classic pack", but "The Sin Pack", which says it in its name. */
function packInWords(pack) {
  const { name } = PACK_LOOKS[pack];
  return / pack$/i.test(name) ? name : `the ${name} pack`;
}

/** What the Share button needs. ahead(button): the picture is drawn while the finger is down. send(): for the tap */
function prepare(picture, words, link) {
  const card = postcard(picture);
  return { ahead: card.ahead, send: () => card.send(words, link) };
}

const shareFamily = () =>
  prepare(
    { ink: 'pink', big: 'Family!', title: 'A family card', by: 'The rarest there is, in every pack' },
    'I found one of Pepper’s family in PepperDoku.',
    FAMILY_LINK,
  );
function shareOutfit(outfit, by, origin) {
  const isWorn = cards.wear === outfit.id,
    where = isWorn ? 'Pepper’s wearing it in PepperDoku.' : 'It hangs in Pepper’s wardrobe in PepperDoku.';
  return prepare(
    { ink: outfit.ink, big: isWorn ? 'Ta-da!' : 'Look!', title: outfit.name, by, wear: outfit.id },
    `${outfit.name}! ${origin} ${where}`,
    outfit.id,
  );
}

/** One card or outfit that the player has. isNew: it just came out of a pack */
export function shareCard(id, isNew) {
  const piece = pieceById(id);
  if (isFamily(piece)) return shareFamily();
  const by = `${rarityName(piece)}, ${whereFound(piece)}`,
    source = piece.pack < 0 ? 'won by playing' : `from ${packInWords(piece.pack)}`,
    origin = `${rarityName(piece)}${piece.outfit ? '' : ' card'}, ${source}.`;
  if (piece.outfit) return shareOutfit(piece, by, origin);
  return prepare(
    { ink: INK_BY_LOOK[piece.kind], big: isNew ? 'Found her' : 'Mine!', title: piece.name, by, card: id },
    `${isNew ? 'I just found' : 'She’s in my album:'} “${piece.name}” in PepperDoku. ${origin}`,
    id,
  );
}

/** A whole pack, with its rarest card in front. */
export function sharePack(pack) {
  const all = CARDS_BY_PACK[pack],
    best = rarestFirst(all)[0],
    isAllFamily = isFamily(all[0]);
  return prepare(
    {
      ink: PACK_LOOKS[pack].ink,
      big: `All ${all.length}!`,
      title: PACK_LOOKS[pack].name,
      by: 'Every one of them is mine',
      card: best.id,
    },
    `All ${all.length} cards of ${isAllFamily ? 'Pepper’s family' : packInWords(pack)} are mine in PepperDoku.`,
    isAllFamily ? FAMILY_LINK : best.id,
  );
}
