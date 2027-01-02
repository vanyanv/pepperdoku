// Fetches the pictures somebody is likely to ask for next, so that the next outfit is there with the tap.
import { randomItem } from '../../lib/random.js';
import { whenZoomIsOver } from './grid-zoom.js';
import { sharpPicture, smallPicture } from './outfit-pictures.js';

const AT_ONCE = 2, // a tap never queues behind more than that
  SMALL_FIRST = 8, // small ones that come before the sharp ones
  MOST_SMALL = 80; // up to 40 to each side

/** 1, -1, 2, -2 ... one fewer than there are outfits */
const nearestFirst = count => Array.from({ length: count - 1 }, (_, i) => (i % 2 ? -(i + 1) / 2 : i / 2 + 1));

/** open: the page, see outfit-page.js */
export function createReadAhead(open) {
  const { outfits } = open;
  let plan = 0, // counts the plans: only the last one goes on
    way = 1, // 1: somebody goes to the right, -1: to the left
    next = '';

  /** Chosen before the tap, so that one is ready, too. */
  function randomId() {
    while (!next || next === open.id) next = randomItem(outfits).id;
    return next;
  }
  /** The small ones around her, the sharp ones that come next (first the way she is going), then the other small ones. */
  function listWork() {
    const count = outfits.length,
      at = outfits.findIndex(outfit => outfit.id === open.id),
      idAt = steps => outfits[(at + steps + count) % count].id,
      small = nearestFirst(count)
        .slice(0, MOST_SMALL)
        .map(idAt)
        .map(id => () => smallPicture(id).wait),
      sharp = [idAt(way), idAt(-way), randomId(), idAt(2 * way)].map(id => () => sharpPicture(id).wait);
    return [
      () => smallPicture(randomId()).wait,
      ...small.slice(0, SMALL_FIRST),
      ...sharp,
      ...(navigator.connection?.saveData ? [] : small.slice(SMALL_FIRST)),
    ];
  }
  return {
    randomId,
    async start() {
      const mine = ++plan,
        work = listWork(),
        goThrough = async () => {
          while (work.length && mine === plan && open.isInFront()) await work.shift()();
        };
      await whenZoomIsOver();
      await Promise.all(Array.from({ length: AT_ONCE }, goThrough));
    },
    stop() {
      plan++;
    },
    /** Remembers which way somebody goes through the row. Call it before the page changes. */
    noteWay(newId) {
      const from = outfits.findIndex(outfit => outfit.id === open.id),
        to = outfits.findIndex(outfit => outfit.id === newId),
        steps = (to - from + outfits.length) % outfits.length;
      way = steps * 2 > outfits.length ? -1 : 1;
    },
  };
}
