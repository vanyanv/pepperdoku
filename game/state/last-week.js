// Where the player stands among their friends this week, and how last week ended. The Friends poster says so.
// It is asked for once the home screen is up, and again when it may have changed.
import { friendsWeek } from '../rules/calendar.js';
import { chase } from '../rules/ranks.js';
import { people } from './account/account.js';
import { E } from './game.js';

const ASK_AGAIN_MS = 3e5,
  ON_THE_POSTER = 3;

let race = null, // { near, me, at, and who is ahead, see chase() in rules/ranks.js }
  over = null, // how last week ended, until it has been looked at
  askedAt = 0;

/** This week's race, or null. at: the player's place, 0 before their first points. near: rows for the poster. */
export const thisWeek = () => race;
/** How last week ended, for somebody who hasn't looked yet, or null. Never what another account on this device heard. */
export const lastWeek = () => (people.on() && over?.who === E.S.acct.email ? over : null);
/** The player has looked at last week. */
export function lastWeekSeen() {
  over = null;
  E.S.acct.over = friendsWeek();
  E.save();
}

/** Three from the list, with the player among them. None before the first points of a week. */
function rowsAround(rows) {
  const ranked = rows.filter(row => row.rank && row.points),
    mine = ranked.findIndex(row => row.me);
  if (mine < 0 || ranked.length < 2) return [];
  return ranked.slice(Math.max(0, Math.min(mine - 1, ranked.length - ON_THE_POSTER))).slice(0, ON_THE_POSTER);
}
function raceOf(rows) {
  const me = rows.find(row => row.me);
  if (!me) return null;
  const others = rows.filter(row => !row.me);
  return { near: rowsAround(rows), me, ...chase(me, others), at: me.rank || 0 };
}
/** Once a week. Somebody who had nothing in it isn't told. */
async function askLastWeek() {
  const account = E.S.acct,
    week = friendsWeek();
  if (account.over === week || lastWeek()?.week === week) return;
  const answer = await people.standings('last', true),
    me = answer.me || answer.rows.find(row => row.me);
  if (me?.rank && !me.held && answer.rows.length > 1) over = { ...answer, me, week, who: account.email };
  else {
    account.over = week;
    E.save();
  }
}

/** Asks the server, at most every five minutes, or `again` at once. True when there is an answer, so the poster may have something new to say. */
export async function askStandings(again) {
  if (!people.api || !people.on() || people.me().pals < 1 || document.hidden) return false;
  if (!again && Date.now() - askedAt < ASK_AGAIN_MS) return false;
  askedAt = Date.now();
  try {
    const answer = await people.standings('best', true);
    people.heard = { of: E.S.acct.email, day: E.dayKey(), j: answer }; // the leaderboard opens with it, see leaderboard.js
    race = raceOf(answer.rows);
    await askLastWeek();
    return true;
  } catch {
    askedAt = 0;
    return false;
  }
}
E.on('people', () => {
  if (!people.on()) race = null;
});
