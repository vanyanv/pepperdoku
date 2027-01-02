// The game's calendar: where days and weeks are counted from, and the days on which a rule changed. General helpers for days are in lib/dates.js.
// A week begins on Monday at midnight in London without summer time, for everybody, because the server counts that way.
import { DAY_MS, dayNumber, utcDay } from '../lib/dates.js';

/** The first day in the calendar. It is a Monday, so weeks are counted from it, too. */
export const FIRST_DAY = '2026-01-05';
const FIRST_DAY_NUMBER = dayNumber(FIRST_DAY),
  WEEK_MS = 7 * DAY_MS;

/** value modulo length, never below zero, also for days before the first one */
const wrapped = (value, length) => ((value % length) + length) % length;

/** Which puzzle of a list a day gets, when the list starts again at its end. NaN for a day that doesn't exist. */
export const dailyPlace = (day, length) => wrapped(dayNumber(day) - FIRST_DAY_NUMBER, length);

/** How many days a day number is after the first day. */
export const daysSinceFirst = number => number - FIRST_DAY_NUMBER;

/** The Monday of a day's week, as text. number: the day as a number. */
export const mondayOf = number => utcDay((number - wrapped(number - FIRST_DAY_NUMBER, 7)) * DAY_MS);

// Two ways to number the weeks. Both change at the same moment, but saved games hold both numbers, one apart: whoever mixes them up, or makes them one,
// ends a Hardcore run in the middle of its week, or tells players again how last week went.

/** The week's number for the friends' list: week 0 began on Monday, December 29, 1969. Saved as acct.over, the last week whose end was looked at. */
export const friendsWeek = (now = Date.now()) => Math.floor((now / DAY_MS + 3) / 7);
/** The moment a week of the friends' list begins. */
export const friendsWeekStart = week => (week * 7 - 3) * DAY_MS;

const HARDCORE_START = 4 * DAY_MS;
/** The week's number for Hardcore without an account: week 0 began on Monday, January 5, 1970. Saved with the run and the week's best. */
export const hardcoreWeek = (now = Date.now()) => Math.floor((now - HARDCORE_START) / WEEK_MS);
/** The moment a Hardcore week is over. */
export const hardcoreWeekEnd = week => (week + 1) * WEEK_MS + HARDCORE_START;

// Days from which on a rule is another one. What was played before keeps the old rule, so none of these may ever move.

/** From this day on help and wrong guesses add more to a daily's time. */
export const HELP_COSTS_MORE_FROM = '2026-12-26';
/** From this day on the daily puzzle comes from the server, and every guess is sent as it is made. The build tells the game. The same day as above only by chance. */
export const SERVER_DEALS_FROM = '2026-12-26';
/** From this day on a level earns points only if the server saw it being opened. The build tells the game. */
export const LEVELS_WATCHED_FROM = '2026-12-29';
/** The end of January 1, 2027 in California: an account made before this moment has ten free packs, and keeps them. */
export const FREE_PACKS_END = Date.UTC(2027, 0, 2, 8);
/** The end of January 10, 2027 in California: the same for ten more, which came with 2.34.0, and five more with 2.35.0. It has to be after those releases, so nobody who has an account then misses them. The offer to sign up for them ends with it, too. */
export const MORE_FREE_PACKS_END = Date.UTC(2027, 0, 11, 8);
