// The leaderboards. What is the same for everybody, the first names and how the points are spread, is asked for once and kept for a
// few seconds. What is about the player who looks is always read fresh, so a level that was just finished counts at once.
import { mondayOf } from '../../../game/rules/calendar.js';
import { withParts } from '../lib/sql-parts.js';
import { dayLists } from './day-lists.js';
import { hardcoreLists } from './hardcore-list.js';
import { oldPointsLists } from './old-points-lists.js';
import { pointsLists } from './points-lists.js';
import { sharedAnswers } from './shared-answers.js';

/** keep: for how many milliseconds the shared part may be shown again. top: how many names a list for everybody has, all: one of friends. each: every so many players there is a mark that says how many are ahead. */
export function lists({ sql: ask, now = () => Date.now(), keep = 0, top = 50, all = 250, each = 100 }) {
  const base = { sql: withParts(ask), shared: sharedAnswers({ now, keep }), top, all, each };
  return {
    /** The Monday of a day's week. n: the day as a number. */
    monday: mondayOf,
    ...oldPointsLists(base),
    ...pointsLists(base),
    ...hardcoreLists(base),
    ...dayLists(base),
  };
}
