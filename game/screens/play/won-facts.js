// What a solved board means, in numbers and yes or no: read once when the board is done, before any words are chosen.
import { dayTime } from '../../rules/points.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { early, fresh } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { countedRun } from './share-texts.js';

/** Every so many levels the poster says how many are done. */
const ROUND_LEVELS = 50;
/** Dailies that make the usual time, and how few are too few to tell. */
const USUAL_FROM = 30,
  USUAL_LEAST = 3;
/** So many levels a new player solves before the poster has more on it than a well done. */
export const BEGINNER_LEVELS = 6;

/** Could this player sign up, and may they? */
export const canJoin = () => !!people.api && !people.on() && !people.young() && navigator.onLine !== false;

/** Somebody who is still learning isn't asked to sign up before level 8. */
const joinLevel = () => (E.S.intro ? 8 : 3);
/** Pepper asks once, after level 3 or 8, and never on the day she already asked about a card. */
export const isTimeToAsk = () => canJoin() && !E.S.join.lvl && E.S.lvl >= joinLevel() && E.S.join.day !== E.dayKey();

/** The time in the middle of the last dailies, or 0 when there are too few. */
function usualDailyTime(today) {
  const times = Object.entries(E.S.daily)
    .filter(([day, v]) => day !== today && v?.ms > 0)
    .sort()
    .slice(-USUAL_FROM)
    .map(([day, v]) => dayTime(day, v))
    .sort((a, b) => a - b);
  return times.length >= USUAL_LEAST ? times[times.length >> 1] : 0;
}

/** d: what the engine says about the solved board, see state/ending.js. */
export function wonFacts(d) {
  const level = E.S.lvl,
    isDaily = d.mode === 'd',
    isNewLevel = d.mode === 'j' && d.first;
  return {
    /** How many levels are solved by now */
    level,
    isDaily,
    /** A level solved for the first time, and not one played again */
    isNewLevel,
    /** The one after which the first present is there */
    bringsPresent: isNewLevel && (E.S.intro ? d.id === 2 && !!cards.can(0) : d.id === 0 && cards.free > 0),
    isBeginner: isNewLevel && early(BEGINNER_LEVELS),
    /** The page of the home screen that came with this win: [words, id] */
    newPage: isNewLevel && fresh(),
    treats: d.treats || 0,
    asksToJoin: isNewLevel && isTimeToAsk(),
    isRoundNumber: isNewLevel && level % ROUND_LEVELS === 0 && d.id === level - 1,
    streak: isDaily ? E.streak() : 0,
    usualTime: isDaily ? usualDailyTime(d.id) : 0,
    /** Your place among friends takes the server a moment */
    hasFriendsToday: isDaily && people.on() && people.me().pals > 0,
    /** The time that counts. A function, because the server may add to it a moment later */
    time: () => (isDaily && !d.again ? countedRun(d).time : (d.time ?? d.ms)),
  };
}
