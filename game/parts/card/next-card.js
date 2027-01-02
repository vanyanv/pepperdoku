// Fetches what the next card needs while somebody looks at this one, so that it is there when they ask for it.
import {
  cardDepth,
  cardPepper,
  cardScene,
  nineLivesSheet,
  outfitPepper,
  outfitScene,
  sinPackSheet,
} from '../../art.js';
import { wait } from '../../lib/waiting.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { palmPicture } from './card-face.js';
import { fetchFilm, filmSettled, playsFilm, savesData } from './card-films.js';
import { FIRST_PRINTED_AHEAD } from './live-card.js';

const SETTLED = 300, // ms after the pictures of this card are there
  PRINTED_PARTS = ['art', 'bg', 'geo', 'tex', 'ink', 'mask'],
  SLOW_LINE = /[23]g/;

/** The pictures a large card is made of. The ones of the newer packs were printed ahead, see owned-card.js. */
function picturesOf(piece) {
  const { id } = piece;
  if (piece.first >= FIRST_PRINTED_AHEAD) {
    const sheet = piece.first > FIRST_PRINTED_AHEAD ? sinPackSheet : nineLivesSheet,
      parts = piece.art === 'v' ? [...PRINTED_PARTS, 'num'] : PRINTED_PARTS;
    return parts.map(part => sheet(id, part));
  }
  if (piece.outfit) return [cardDepth(id), ...(piece.world ? [outfitScene(id)] : []), outfitPepper(id)];
  return [cardDepth(id), cardScene(id), ...(piece.art === 'f' ? [cardPepper(id)] : [])];
}

const fetched = new Set();
/** The large pictures of a card that is likely to be next. */
export function fetchLargePictures(id) {
  const piece = pieceById(id);
  if (!piece || fetched.has(id) || savesData()) return;
  fetched.add(id);
  for (const address of [palmPicture(piece), ...picturesOf(piece)]) new Image().src = address;
}

/** The card behind "Next", once this one is there. element: this one, from largeCard. id: of the next, or null */
export async function fetchNextCard(element, id) {
  if (!id) return;
  await Promise.allSettled([...element.querySelectorAll('img')].map(image => image.decode()));
  await wait(SETTLED);
  if (!element.isConnected) return;
  fetchLargePictures(id);
  await filmSettled(element.of); // its own film first
  const piece = pieceById(id);
  if (piece && element.isConnected && playsFilm(piece) && !SLOW_LINE.test(navigator.connection?.effectiveType))
    fetchFilm(id, 'low').catch(() => {});
}
