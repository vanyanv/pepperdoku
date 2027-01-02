// The player on this device, in the same form as everybody else (playerFromServer() in parts/open-player.js).
import { TITLES, longest, titleOf } from '../../rules/ranks.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';

/** With an account the server's count of first solves, without one the stars kept on this device. */
export function ownPlayer() {
  const save = E.S,
    hasAccount = people.on(),
    account = people.me(),
    countHere = stars => Object.values(save.stars).filter(value => value === stars).length,
    counted = [account.how.perfect || 0, account.how.one || 0, account.how.more || 0],
    how = hasAccount && counted.some(Boolean) ? counted : [3, 2, 1].map(countHere),
    now = E.streak(),
    perfect = Math.max(how[0], hasAccount ? account.perfect : 0); // perfect: levels and dailies, how: levels only
  return {
    me: true,
    near: true,
    on: hasAccount,
    name: save.me.name || 'You',
    how,
    perfect,
    title: TITLES.indexOf(titleOf(perfect)),
    levels: save.lvl, // levels played offline, or before the account, may not be in `how`
    now,
    streak: Math.max(longest(Object.keys(save.daily)), now),
    naps: save.naps,
    rush: save.rush.best,
    cards: cards.found,
    wear: cards.wear,
    favs: cards.fav(),
  };
}
