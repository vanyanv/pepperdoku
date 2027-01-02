// What a log comes to: everything somebody found, and the counts the next pack needs. It runs on from the old packs into today's.
import { OLD_PACKS } from './old-pack-list.js';

/**
 * An empty book. had: the ids of cards from the old chests, which count as found.
 *   own      id -> how many
 *   spent, back   treats paid, and treats repeats gave back
 *   stars    stars left.   free: free packs used.   packs: packs opened.   steps: steps of the log that were done
 *   bare     packs since the last one with an outfit.   dull: since the last one with a legendary
 *   dry      for each old pack, how many of it since a legendary. Only old packs count it
 */
export const emptyBook = (had = []) => ({
  own: Object.fromEntries([...had].map(id => [id, 1])),
  spent: 0,
  back: 0,
  stars: 0,
  free: 0,
  packs: 0,
  steps: 0,
  bare: 0,
  dull: 0,
  dry: OLD_PACKS.map(() => 0),
});
/** A copy to try a step on. */
export const copyOfBook = book => ({ ...book, own: { ...book.own }, dry: [...book.dry] });

/**
 * Puts what was in a pack into the book and tells for each thing { item, fresh, back }.
 * worth: the treats a repeat gives back. most: what all of them together give at most, or a script could live off them. isBlank: nothing comes of it.
 */
export function putInBook(book, pieces, { worth, most, isBlank }) {
  let left = most;
  return pieces.map(piece => {
    if (isBlank) return { item: piece, fresh: false, back: 0 };
    const fresh = !book.own[piece.id],
      back = fresh ? 0 : Math.min(worth(piece), left);
    left -= back;
    book.own[piece.id] = (book.own[piece.id] || 0) + 1;
    book.back += back;
    return { item: piece, fresh, back };
  });
}
