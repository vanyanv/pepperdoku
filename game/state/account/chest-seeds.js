// Seeds for the old chests of three cards, see rules/old-chests.js. The server decides what was in the chests, so what a player found in them can only be
// worked out with its seeds. It hands out the next ones ahead of time, too, though no chest can be opened any more.
import { E } from '../game.js';
import { SEED, hasServerSeeds } from '../../rules/dice.js';
import { PRICE, bookOf, earned } from '../../rules/old-chests.js';
import { oneAtATime } from './one-at-a-time.js';

/** Treats enough for a chest? */
function canAffordChest() {
  const book = bookOf(E.S.cards);
  return earned(E.S) + book.back - book.spent >= PRICE;
}

export function createChestSeeds(account) {
  const { session, calls } = account;
  let isWorthIt = canAffordChest,
    askedFor = ''; // the player and the length of their log
  const now = () => E.S.acct.email + E.S.cards.log.length;

  const ask = oneAtATime(
    async () => {
      if (!session.isThere) return;
      if (session.hasLapsed() && hasServerSeeds(E.S.cards)) return; // a guest's seeds would change what was in the account's chests
      const book = E.S.cards,
        who = E.S.acct.email;
      const answer = await calls.board({ do: 'chest', seed: book.seed, log: book.log, own: !hasServerSeeds(book) });
      const isSame = E.S.cards === book && E.S.acct.email === who,
        isUsable =
          typeof answer.seed === 'string' &&
          SEED.test(answer.seed) &&
          hasServerSeeds(answer) &&
          Array.isArray(answer.keys);
      if (!isSame || !isUsable) return;
      if (answer.log.startsWith(book.log)) book.log = answer.log;
      Object.assign(book, { seed: answer.seed, from: answer.from, keys: answer.keys.join(' ') });
      askedFor = who + book.log.length;
      E.saveNow();
      E.emit('people');
      account.saveSync.progressChanged();
    },
    { quiet: true },
  );

  return {
    ask,
    /** Only for players who have a chest, or treats enough for one. */
    askIfNeeded() {
      if (!session.isThere || !navigator.onLine || askedFor === now()) return;
      if (E.S.cards.log || (!hasServerSeeds(E.S.cards) && isWorthIt())) ask();
    },
    /** Somebody else plays now. */
    askAnew() {
      askedFor = '';
      ask();
    },
    /** isEnough: answers whether it is worth fetching seeds. */
    decideBy(isEnough) {
      isWorthIt = isEnough;
    },
  };
}
