// Everything the game asks of the server, except for the account itself (account/account-api.js): GET is a leaderboard or a player's page,
// POST is an action: { do: its name, key: a guest's key, ... }. Each subject has its actions in its own folder, and here they come together.
import { DAY_MS, MINUTE_MS } from '../../game/lib/dates.js';
import { chests } from './collection/chests.js';
import { books } from './collection/books.js';
import { collectionActions } from './collection/collection-actions.js';
import { duels } from './duel/duels.js';
import { friends } from './friends/friends.js';
import { hiddenFrom } from './friends/hidden-from.js';
import { hardcore } from './hardcore/hardcore.js';
import { leaderboardAnswers } from './leaderboards/answers.js';
import { leaderboardRequests } from './leaderboards/leaderboard-requests.js';
import { lists } from './leaderboards/lists.js';
import { createContext } from './lib/context.js';
import { guestId } from './lib/hash.js';
import { pickAction, handler, joinActions, options, readBody } from './lib/http.js';
import { daily } from './play/daily.js';
import { oddity } from './play/judge.js';
import { levelActions } from './play/levels.js';
import { createGuests } from './players/guests.js';
import { playerPages } from './players/player-page.js';
import { reports } from './players/reports.js';
import { review } from './review/review.js';

/** The longest request, in characters. */
const MAX_BODY = 90000;
/** Requests a minute from one address. A guess is a request of its own, and during a 1v1 both phones ask about once a second. */
const limitOf = name =>
  name === 'move' ? ['move', 200] : name === 'race' || name === 'rivals' ? ['race', 400] : ['write', 40];

/**
 * sql: asks the database. session(req): who is signed in, or null. salt, now, list: see lib/context.js. tops: the leaderboards, when they are shared with others.
 * keep: how long, in milliseconds, a leaderboard may be shown again to players without an account before it's made anew. min: the oldest app that may still call.
 * duels: is 1v1 switched on? depths: how deep each level's hardest step is, for the review page.
 * days, since: see play/daily.js. levels, before, watched: see play/levels.js.
 */
export function gameApi({
  sql,
  days,
  levels = async () => [],
  before = new Map(),
  salt,
  now,
  session = async () => null,
  since = '9999-12-31',
  watched = '9999-12-31',
  depths = [],
  list,
  keep = 0,
  min,
  duels: hasDuels,
  tops,
}) {
  const base = createContext({ sql, salt, now, list });
  tops ??= lists(base);
  const box = chests(base),
    own = books({ ...base, box }),
    hidden = hiddenFrom(base),
    { cardbook, favourites } = playerPages({ ...base, tops, box, hasDuels, hidden }),
    guests = createGuests(base),
    leaderboard = leaderboardAnswers({ ...base, tops, favourites }),
    circle = friends({ ...base, favourites, hidden }),
    reviews = review({ ...base, levels, depths }),
    monday = () => tops.monday(Math.floor(base.now() / DAY_MS));
  const actions = joinActions(
    daily({ ...base, since, days, guests, leaderboard, hidden }),
    levelActions({ ...base, levels, before, watched, guests, tops, onSolved: reviews.check }),
    collectionActions({ box, own, guests }),
    reports({ ...base, guests }),
    circle.actions,
    hasDuels ? duels({ ...base, favourites }) : {},
    hardcore({ ...base, monday, oddity }),
    reviews.actions,
    guests.actions,
  );
  return {
    GET: handler(
      leaderboardRequests({ ...base, keep, session, leaderboard, ring: circle.ring, cardbook, hidden }),
      min,
    ),
    POST: handler(async req => {
      const body = await readBody(req, MAX_BODY),
        act = pickAction(actions, body.do),
        [what, most] = limitOf(body.do);
      const [, account] = await Promise.all([
        base.limit(req, what, MINUTE_MS, most),
        body.do === 'leave' ? null : session(req), // leaving only ever touches the device's own key, never an account
      ]);
      // what the server knows comes last: no request can say who it is from
      return act({ ...body, account, pid: account ? account.pid : guestId(body.key) }, req);
    }, min),
    OPTIONS: options,
  };
}
