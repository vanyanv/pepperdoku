// The rules of 1v1 that only the server needs: how late a guess may be, which guesses can be true, and when a board is done.
// What the game and the practice race go by, too, is in game/rules/duel-timing.js.
import {
  AWAKE_MS,
  COUNTDOWN_MS,
  DUEL_SIZES,
  DUEL_TIERS,
  INVITE_MS,
  LOST_MS,
  ROUNDS_TO_WIN,
  ROUND_BREAK_MS,
  RUN_WAIT_MS,
} from '../../../game/rules/duel-timing.js';
import { DAY_MS, HOUR_MS } from '../../../game/lib/dates.js';
import { answerColumn } from '../../../game/rules/board-logic.js';
import { Refuse, badRequest, badRun } from '../lib/errors.js';
import { newBoard } from '../lib/new-board.js';
import { needNickname } from '../lib/guards.js';
import { pairId } from '../lib/hash.js';

/** Times of a race, in milliseconds. */
export const RACE = {
  /** So long a friend can say yes */
  ask: INVITE_MS,
  count: COUNTDOWN_MS,
  /** For the way to the phone, before the countdown */
  load: 1500,
  rest: ROUND_BREAK_MS,
  /** Nobody guesses sooner than this after a wrong guess. The waits grow (STUCK in game/rules/modes.js) and the page keeps to them, but one that was open before 2.33.0 knows only 5 seconds, and its race must not break */
  stuck: 5000,
  /** Who wasn't heard of for so long has left */
  away: LOST_MS,
  /** An ask taken back sooner than this was no more than a slip of the finger */
  slip: 10000,
  /** So long somebody counts as awake after their page last said so */
  here: 50000,
  /** So long they can still be asked, because a friend may have the list or Ready? open since then */
  just: AWAKE_MS,
  /** How much later than it says a guess may arrive */
  late: 4000,
  /** So long the other's last guess may still be on its way */
  settle: 1200,
  /** Nobody finds a Pepper faster than this */
  pepper: 300,
  /** Not a time: the rounds it takes */
  wins: ROUNDS_TO_WIN,
};
/** A run for a friend who is asleep, in milliseconds. */
export const RUN = {
  /** So long it waits for its answer */
  wait: RUN_WAIT_MS,
  /** How long an outcome waits to be read */
  keep: 30 * DAY_MS,
  /** Nobody needs more for one board */
  long: HOUR_MS,
  /** Not a time: runs a day for one friend, so nobody tries until a board suits them */
  each: 10,
};
/** How the id of a run begins. That of a race has only 0-9 and a-f. */
export const RUN_ID = 'run';
export const isRun = id => typeof id === 'string' && id.startsWith(RUN_ID);

export const raceOver = () => new Refuse('That race is over.', 404);
/** The player's id, or a refusal. */
export const racer = account => needNickname(account).pid;
export const otherSide = side => (side === 'a' ? 'b' : 'a');
/** Which side of a race or run somebody is on. */
export const sideOf = (race, pid) => (race.a === pid ? 'a' : 'b');
/** Did an ask reach nobody? Then the friend hears later that somebody wanted to race. A No leaves no reason (why), and one that nobody came back to still says 'asked'. One that was taken back counts, too: slips are left out before, see rivals in awake.js. */
export const wasMissed = (ask, t) =>
  (ask.state === 'asked' && t - ask.at > RACE.ask) ||
  (ask.state === 'no' && (ask.why === 'late' || ask.why === 'left'));
/** A row with its moments as milliseconds. */
export function readTimes(row) {
  for (const name of ['at', 'start', 'seen', 'seen_a', 'seen_b'])
    if (name in row) row[name] = row[name] == null ? null : +new Date(row[name]);
  return row;
}
/** What the page gets of a player's own guesses. */
export const trailForPage = trail => trail.map(move => [move[0], move[1], move[2]]);

/** The boards of a race. They may turn out easier than asked for: both have the same ones, and nobody waits for a better one. */
export const deal = (n, tier, many = 2 * RACE.wins - 1) =>
  Array.from({ length: many }, () => {
    const board = newBoard({ n, tier, tries: 300 });
    return { r: board.r, s: String(board.s) };
  });
/** The friend somebody wants to race, by the id this player knows them by. friends: see friendsOf() in awake.js. */
export async function friendToRace({ friends, salt, pid, id, n, tier }) {
  if (!DUEL_SIZES.includes(n) || !DUEL_TIERS.includes(tier)) throw badRequest();
  const friend = (await friends(pid)).find(p => pairId(salt, pid, p.pid) === id);
  if (!friend) throw new Refuse('You can only race your friends.', 404);
  return friend;
}

/** When all of a board's Peppers were found, on the race's clock, and when the server heard of it. Null while some are missing. */
export const doneAt = (trail, n) => {
  const hits = trail.filter(m => m[2]);
  return hits.length === n ? { t: Math.max(hits.at(-1)[3], n * RACE.pepper), at: hits.at(-1)[4] } : null;
};
/** The new ones among the guesses a page sends, if they can be true. had: what is known already, from: how many of those the page knew of. Each is [ms since the start, square], and is kept as [ms, square, right?, ms that counts, moment it came in]. */
export function checkGuesses(had, from, moves, n, s, start, t) {
  if (!Number.isInteger(from) || from < 0 || moves.length > n * n) throw badRun();
  const more = moves.slice(Math.max(0, had.length - from));
  if (from > had.length || !more.length || doneAt(had, n)) return [];
  const add = [];
  let last = had.at(-1);
  for (const m of more) {
    if (!Array.isArray(m) || !Number.isInteger(m[0]) || !Number.isInteger(m[1]) || m[1] < 0 || m[1] >= n * n)
      throw badRun();
    const [at, i] = m,
      y = (i / n) | 0,
      hit = answerColumn(s, y) === i % n;
    if (
      at < (last ? last[0] + (last[2] ? 0 : RACE.stuck - 150) : 0) ||
      at > t - start + 500 ||
      (hit && [...had, ...add].some(h => h[2] && h[1] === i))
    )
      throw badRun();
    add.push((last = [at, i, hit, Math.max(at, t - start - RACE.late), t]));
  }
  if (had.length + add.length > n * n) throw badRun();
  return add;
}
