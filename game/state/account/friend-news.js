// What is new among friends: who asks, and who has said yes. It is kept in the saved game until the player has heard of it, so nothing is said twice.
// Comes with the screens about friends, so the start of the game doesn't wait for it.
// In E.S.acct, everything by the server's word for a player: met, who asked when the list last came. knew, who was a friend then. untold, whose
// request nobody has told yet. fresh, who has said yes and wasn't seen in the list of friends since; those with a + haven't been told either.
import { E } from '../game.js';
import { people } from './account.js';

/** The server is asked at most once in so many milliseconds whether there is something new. */
const LOOK_EVERY = 60000;
const UNTOLD = '+';
const bare = entry => entry.replace(UNTOLD, '');

let heardAt = 0,
  isOldServer = false; // one that can't count
const idOf = name => people.idOf(name) || name,
  freshIds = () => E.S.acct.fresh.map(bare),
  mayAsk = () => people.on() && E.S.me.name && !E.G && !E.R;

/** The list has just come. */
function takeList() {
  const known = people.known(),
    { acct } = E.S;
  if (!known) return;
  const pals = known.friends.map(friend => idOf(friend.name)),
    asking = known.requests.map(idOf),
    before = JSON.stringify([acct.met, acct.knew, acct.knows]);
  if (acct.knows)
    for (const friend of known.friends) {
      const id = idOf(friend.name);
      // mine: this player had asked. Their own yes is no news to them
      if (friend.mine && !acct.knew.includes(id)) acct.fresh.push(UNTOLD + id);
    }
  acct.untold = [...acct.untold, ...asking.filter(id => !acct.met.includes(id))].filter(id => asking.includes(id));
  acct.fresh = acct.fresh.filter(entry => pals.includes(bare(entry)));
  Object.assign(acct, { met: asking, knew: pals, knows: true });
  if (before !== JSON.stringify([acct.met, acct.knew, acct.knows])) E.save();
}
/** The list is fetched when these numbers are other ones than it had. */
async function compare(asks, pals) {
  const { acct } = E.S;
  if (!asks && !pals && !acct.knows) {
    acct.knows = true; // nobody yet: whoever comes from now on is new
    E.save();
  }
  if (acct.knows && asks === acct.met.length && pals === acct.knew.length) return;
  await people.loadPals();
  takeList();
}

E.on('people', takeList);
takeList();

export const news = {
  /** The server said how many ask and how many friends there are. asks: undefined from an older server */
  async hear({ asks = E.S.acct.met.length, pals }) {
    if (!mayAsk()) return;
    heardAt = Date.now();
    await compare(asks, pals);
  },
  /** What the player hasn't heard yet, as nicknames: { asks, yes }. */
  untold() {
    const known = people.known(),
      { untold, fresh } = E.S.acct;
    return {
      asks: (known?.asks || []).filter(name => untold.includes(idOf(name))),
      yes: (known?.friends || []).map(({ name }) => name).filter(name => fresh.includes(UNTOLD + idOf(name))),
    };
  },
  /** The player has heard it. what: 'asks' or 'yes' */
  told(what) {
    if (what === 'asks') E.S.acct.untold = [];
    else E.S.acct.fresh = freshIds();
    E.save();
  },
  /** Has this friend said yes since the player last saw the list? */
  isFresh: name => freshIds().includes(idOf(name)),
  /** The player has seen these friends in the list. */
  seen(names) {
    const ids = names.map(idOf),
      left = E.S.acct.fresh.filter(entry => !ids.includes(bare(entry)));
    if (left.length === E.S.acct.fresh.length) return;
    E.S.acct.fresh = left;
    E.save();
  },
  /** Asks whether there is something new, unless the server has just said so anyway. */
  async look() {
    if (!mayAsk() || Date.now() - heardAt < LOOK_EVERY) return;
    heardAt = Date.now();
    try {
      // an older server only says it with everything else about the account
      const { asks, pals } = isOldServer ? { ...people.me(), asks: undefined } : await people.countPals();
      await news.hear({ asks, pals });
    } catch (error) {
      if (error.status === 400) isOldServer = true;
    }
  },
};
