// Requests for a leaderboard, or for somebody's page.
import { HEADERS } from '../../../game/config.js';
import { HOUR_MS, MINUTE_MS } from '../../../game/lib/dates.js';
import { signedOut } from '../lib/errors.js';
import { guestId } from '../lib/hash.js';

/** The list a request names, and the day's for anything else. */
const spanOf = q => (['best', 'week', 'all', 'last', 'hard'].includes(q) ? q : 'day');
/**
 * keep: how long, in milliseconds, a list may be shown again to players without an account before it's made anew.
 * session: who is signed in on a request. ring: a player's friends. cardbook: see players/player-page.js. hidden: see friends/hidden-from.js.
 */
export function leaderboardRequests({ now, limit, keep, session, leaderboard, ring, cardbook, hidden }) {
  const kept = new Map();
  /** What the game gets when it asks for a leaderboard or a page. */
  return async req => {
    const q = new URL(req.url).searchParams,
      key = req.headers.get(HEADERS.guestKey),
      v2 = q.get('v') === '2',
      what = /^(last|hard)$/.test(spanOf(q.get('span'))) && !v2 ? 'day' : spanOf(q.get('span')),
      day = q.get('day'),
      book = q.has('book'),
      friends = q.get('of') === 'friends';
    // Without an account nobody is on the week's list or the one of all time, so everybody without one gets the same answer
    const same =
        keep &&
        !book &&
        what !== 'week' &&
        !friends &&
        (what !== 'day' || !key) &&
        !/(?:^|;\s*)pd=/.test(req.headers.get('cookie') || '') &&
        !req.headers.get('authorization') &&
        `${v2 ? 2 : 1} ${what} ${what === 'all' ? '' : day}`,
      mine = key ? guestId(key) : '',
      had = same && kept.get(same);
    if (had && had.at > now() - keep) return leaderboard.seenBy(had.j, mine);
    const list = async (pid, ring) => {
      const answer = await leaderboard.answer(day, what, pid, ring, v2);
      // whoever hides a friend isn't one any more, and a guest can't be hidden
      return leaderboard.seenBy(a && !ring ? await hidden.withoutHiders(answer, pid) : answer, pid);
    };
    const [a] = await Promise.all([
      same ? null : session(req),
      limit(req, 'read', MINUTE_MS, 90).then(() => book && limit(req, 'book', HOUR_MS, 300)),
    ]);
    if (same) {
      const j = await leaderboard.answer(day, what, '', undefined, v2);
      if (kept.size > 50) kept.clear();
      kept.set(same, { at: now(), j });
      return leaderboard.seenBy(j, mine);
    }
    if (book) return cardbook(q.get('book'), a?.pid, q.get('as'));
    if (friends) {
      if (!a) throw signedOut();
      return list(a.pid, await ring(a.pid));
    }
    return list(a ? a.pid : mine, null);
  };
}
