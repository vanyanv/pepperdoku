// What a day of playing pays in treats, and the jar they are kept in. The server works out with this file what a phone may say it earned.
import { isBig, isHard } from '../../data/hard-levels.js';

/** What a player starts with. */
export const WELCOME_TREATS = 15;
/** The daily puzzle, and what every seventh one brings on top. */
export const DAILY_TREATS = 15,
  SEVENTH_DAILY_TREATS = 60;
/** So many levels a day pay 2 when they go without a slip. */
export const PERFECT_LEVELS_A_DAY = 10;
/** A hard level and a Big quilt pay this all day long, however it went. */
export const HARD_TREATS = 5,
  BIG_TREATS = 12;
/** Endless, Hardcore, Rush and 1v1, for each board, and what all of them together pay in a day at most. */
export const ENDLESS_TREATS = 2,
  RUSH_TREATS = 1,
  RACE_TREATS = 5,
  MODE_TREATS_A_DAY = 60;
const MODE_TREATS = {
  endless: ENDLESS_TREATS,
  rush: RUSH_TREATS,
  race: RACE_TREATS,
  hardcore: ENDLESS_TREATS,
};

const sum = numbers => numbers.reduce((total, n) => total + n, 0);
const wholeUpTo = (value, most) => (Number.isFinite(value) && value > 0 ? Math.min(Math.floor(value), most) : 0);
const asObject = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
/** Is this a day that exists, written the one way the game writes it: 2027-02-01? */
export const isDayKey = text => {
  const time = /^\d{4}-\d\d-\d\d$/.test(text) ? Date.parse(text) : NaN;
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text;
};

/**
 * A player's jar: { was, days }. was: the treats earned before these rules, which stay.
 * days: for each day [levels, treats from everything but the daily, 1 if the daily was finished, and if there are any, the treats that count towards MODE_TREATS_A_DAY].
 */
export const newJar = (was = WELCOME_TREATS) => ({ was, days: {} });

/**
 * Pays for something finished on a day ("2027-02-01") and tells how many treats that was. Only a first finish is worth a call, a level played again pays nothing.
 * what: 'daily', 'level', 'hard' (a hard level), 'big' (a Big quilt), 'endless', 'hardcore', 'rush' or 'race'.
 * left: the treats left at the end of a level, 3 only without a slip or a hint.
 */
export function payTreats(jar, day, what, left = 1) {
  const today = (jar.days[day] ??= [0, 0, 0]);
  if (what === 'daily') {
    if (today[2]) return 0;
    today[2] = 1;
    return DAILY_TREATS + (dailiesIn(jar) % 7 ? 0 : SEVENTH_DAILY_TREATS);
  }
  const forMode = MODE_TREATS[what];
  if (forMode) {
    const paid = Math.min(forMode, MODE_TREATS_A_DAY - (today[3] || 0));
    if (paid) {
      today[3] = (today[3] || 0) + paid;
      today[1] += paid;
    }
    return paid;
  }
  today[0]++;
  const isPerfect = left > 2 && today[0] <= PERFECT_LEVELS_A_DAY,
    paid = { hard: HARD_TREATS, big: BIG_TREATS }[what] ?? (isPerfect ? 2 : 1);
  today[1] += paid;
  return paid;
}
/** How many dailies were finished. */
export const dailiesIn = jar => sum(Object.values(jar.days).map(day => day[2]));
/** All treats ever earned. */
export const treatsIn = jar =>
  jar.was +
  sum(Object.values(jar.days).map(day => day[1])) +
  dailiesIn(jar) * DAILY_TREATS +
  Math.floor(dailiesIn(jar) / 7) * SEVENTH_DAILY_TREATS;

const paidByFirst = [0]; // [n]: the most the first n levels can have paid. Grows as it is asked for
/** The most that a player's first so many levels can have paid. */
export const mostPaidByLevels = levels => {
  for (let i = paidByFirst.length - 1; i < levels; i++)
    paidByFirst.push(paidByFirst[i] + (isBig(i) ? BIG_TREATS : isHard(i) ? HARD_TREATS : 2));
  return paidByFirst[Math.max(0, levels | 0)];
};
/**
 * A phone counts its own levels. What it says is taken up to this much a day, about 100 levels, because levels solved offline or before signing up are never
 * checked here. Above that it counts as far as the checked ones can have paid.
 */
export const UNCHECKED_TREATS_A_DAY = 200;
/** A little more, for levels that are still on their way. */
export const TREATS_ON_THE_WAY = 200;
/** What the server takes of a jar. levels: how many it has checked. */
export const believedTreats = (jar, levels) => {
  const unchecked = sum(Object.values(jar.days).map(day => Math.max(0, day[1] - UNCHECKED_TREATS_A_DAY)));
  return treatsIn(jar) - Math.max(0, unchecked - mostPaidByLevels(levels) - TREATS_ON_THE_WAY);
};

/** A jar as it may be believed: no day pays more than it can, and none lies before `from` or after `to`. */
export function tidyJar(jar, { was = Infinity, from = '', to = '9999' } = {}) {
  const given = asObject(jar),
    days = {};
  for (const [key, day] of Object.entries(asObject(given.days))) {
    if (!isDayKey(key) || key < from || key > to || !Array.isArray(day)) continue;
    const levels = wholeUpTo(day[0], 5000),
      treats = wholeUpTo(day[1], MODE_TREATS_A_DAY + BIG_TREATS * levels),
      daily = day[2] === 1 ? 1 : 0,
      forModes = wholeUpTo(day[3], MODE_TREATS_A_DAY);
    if (levels || treats || daily) days[key] = forModes ? [levels, treats, daily, forModes] : [levels, treats, daily];
  }
  return { was: Math.min(wholeUpTo(given.was, 1e7), was), days };
}
/** Two jars of one player, from two devices: for each day the better one counts. */
export function joinJars(a, b) {
  const days = { ...a.days };
  for (const [key, day] of Object.entries(b.days)) {
    const other = days[key];
    days[key] = other
      ? Array.from({ length: Math.max(day.length, other.length) }, (_, i) => Math.max(day[i] || 0, other[i] || 0))
      : day;
  }
  return { was: Math.max(a.was, b.was), days };
}
