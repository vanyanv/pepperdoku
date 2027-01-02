// What a card looks like while it lies still: its picture, the marks that say how rare it is, and the words for that.
import { cardMedium, cardSmall, outfitCardMedium, outfitCardSmall } from '../../art.js';
import { RUNGS } from '../../rules/packs/rarity.js';
import { PACK_LOOKS, isFamily } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { inkColor } from '../../ui/app-element.js';
import { PAW } from '../../ui/icons.js';

/** The ground a card stands on, by how rare it looks (`r` of a piece). */
export const INK_BY_LOOK = [
  'leaf',
  'cobalt',
  'tomato',
  'leaf',
  'marigold',
  'marigold',
  'pink',
  'paper',
  'violet',
  'marigold',
];
/** The color of each rung of RUNGS. */
export const INK_BY_RUNG = ['paper', 'cobalt', 'tomato', 'leaf', 'marigold', 'violet', 'sky', 'pink', 'gold'];

const sign = (path, width = 20) =>
  `<svg viewBox="0 0 ${width} 20" aria-hidden="true"><path fill="#0f0d0e" d="${path}"/></svg>`;
const STAR = sign('M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z'),
  CROWN = sign('M1 4l6 5 5-8 5 8 6-5-2 14H3z', 24),
  HANGER = sign('M12 1a4 4 0 0 1 2 7.500l9 6V18H1v-3.500l9-6V7l2-1-1-2-3 1a4 4 0 0 1 4-4zM12 10.500L6 15h12z', 24);
/** By rung: one to four paws, one to three stars, a crown for the family, a hanger for an outfit. */
const MARKS = [PAW, PAW.repeat(2), PAW.repeat(3), STAR, PAW.repeat(4), STAR.repeat(2), STAR.repeat(3), CROWN, HANGER];

/** The marks of a rung, in its color. They stand beside a card and never on it. */
export const rarityMarks = rung =>
  `<span class="paws" style="--ri:${inkColor(INK_BY_RUNG[rung])}" aria-hidden="true">${MARKS[rung]}</span>`;
/** "Rare", "Movie", "Outfit": how rare a thing is. */
export const rarityName = piece => RUNGS[piece.rung];
/** Where a thing is found: "Nine Lives", or for the family "in every pack". */
export function whereFound(piece) {
  if (piece.pack < 0) return 'won by playing';
  return isFamily(piece) ? 'in every pack' : PACK_LOOKS[piece.pack].name;
}

/** The classes that say how rare a card's element looks. An outfit is as rare as a card with the same marks. */
export const cardClass = piece => `r${piece.r}${piece.outfit ? ' suit' : ''}`;
/** A printed card is one picture, with its shape, its name and how rare it is in it (tools/print.cjs). In the album it is a small one. */
export const smallPicture = piece => (piece.outfit ? outfitCardSmall : cardSmall)(piece.id);
/** The same for the size of a palm. */
export const palmPicture = piece => (piece.outfit ? outfitCardMedium : cardMedium)(piece.id);

/** Behind the two rarest looks stands a sun. */
const sunBehind = piece => (piece.r > 7 ? '<i class="rays"></i>' : '');
/** A card or an outfit as in a pack, for the size of a palm. */
export const cardFace = piece =>
  `${sunBehind(piece)}<img class="face" decoding="async" width="480" height="672" src="${palmPicture(piece)}" alt="">`;

/** The tick on a card that the player has. label: what it says to who can't see it */
export const ownedTick = label => `<u role="img" aria-label="${label}"></u>`;
const newTag = piece => (cards.fresh.has(piece.id) ? '<strong>New</strong>' : '');

/**
 * A small card in a grid, as a button.
 *   count   how many there are to say, from two on    tag   what lies on its corner: "New", or a tick
 *   isGray  nobody found it yet                       before  words in front of its name, for who can't see it
 */
export function cardTile(card, { count = cards.own(card.id), tag = newTag(card), isGray = false, before = '' } = {}) {
  const several = count > 1;
  return `<button class="kard ${isGray ? 'gray ' : ''}print sm r${card.kind}" data-id="${card.id}" aria-label="${before}${card.name}, ${rarityName(card)}${several ? `, you have ${count}` : ''}"><img class="face" decoding="async" width="300" height="420" src="${cardSmall(card.id)}" alt="">${tag}${several ? `<em>x${count}</em>` : ''}</button>`;
}

const placeInside = (card, words) => `<b>${card.n || '?'}</b><span>${words}</span>${rarityMarks(card.rung)}`;
const placeColor = card => `--ri:${inkColor(INK_BY_RUNG[card.rung])}`;
/** The place of a card that isn't there: no picture and no frame, so it can't be taken for one. The color and the marks are how rare it is. */
export const emptyPlace = card =>
  `<button class="place" style="${placeColor(card)}" data-id="${card.id}" aria-label="${card.name}, ${rarityName(card)}, not found yet">${placeInside(card, card.name)}</button>`;
/** The same, large and alone. */
export const largeEmptyPlace = card =>
  `<div class="place big" style="${placeColor(card)}" role="img" aria-label="An empty place">${placeInside(card, 'Empty place')}</div>`;
