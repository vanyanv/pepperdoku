// The rules of every way to play, in one place: how many lives, whether there is help, what a wrong guess costs, and the words that say so.
// The engine plays by this table and the screens read their words from it, so what a mode says is what it does. A new mode starts with an entry in RULES; docs/how-to.md has the other steps.
import { MINUTE_MS } from '../lib/dates.js';
import { counted } from '../lib/numbers.js';
import { capitalize } from '../lib/text.js';
import { FIND, HINT } from './points.js';

/** Rush: how long a run is, in milliseconds. */
export const RUSH = 180000;
/** And what a cleared board adds. */
export const BONUS = 5000;
/** A price in time, in words: "2 minutes", or short, for a button: "2 min". */
export const inWords = (ms, short) => {
  const seconds = ms / 1000,
    minutes = seconds / 60;
  if (seconds < 60) return short ? `${seconds} s` : counted(seconds, 'second');
  return short ? `${minutes} min` : counted(minutes, 'minute');
};

/** 1v1: how long the first wrong guess of a round leaves you stuck, in milliseconds, by how hard the board is: 2 easy, 3 medium, 4 hard. The second one costs twice that, and every one after it three times.
    A found Pepper doesn't bring it down, only a new round does: after the first one the rest falls into place, so guessing on has to stay dear. By difficulty, because a guess saves more time where thinking takes longer. */
export const STUCK = { 2: 5000, 3: 10000, 4: 20000 };
/** What wrong guess number k of a round costs, counted from 1. */
export const stuckFor = (k, tier) => (STUCK[tier] || STUCK[3]) * Math.min(k, 3);
/** How long the last of these guesses leaves somebody stuck: 0 if it was right. hits: for each guess, whether it was right. */
export const stuckAfter = (hits, tier) =>
  hits.length && !hits.at(-1) ? stuckFor(hits.filter(h => !h).length, tier) : 0;

/**
 * Every mode has these:
 *   name     what it is called in "How … works"; without one it is just "How to play"
 *   lives    0 is a mode without lives
 *   help     hints and Find Pepper
 *   crosses  the squares around a found Pepper cross themselves off, for whoever has that on
 *   cost     (timed, slips, tier) => what a wrong guess costs, after "A wrong one costs". timed: help and slips add to the time on this board.
 *            slips, tier: the wrong guesses so far and how hard the board is, for a price that grows
 *   atZero   what happens when no life is left, for whoever taps the hearts
 *   over     what is said when the last life is gone
 *   how      (timed) => what is special about it, for "How to play"
 */
const LIVES = {
  name: '',
  lives: 3,
  help: true,
  crosses: true,
  cost: () => 'a life',
  atZero: 'With none left, you start this board again with three.',
  over: 'No lives left.',
  how: () => 'A wrong guess costs one of your three lives.',
};
/** How the price grows in a 1v1. */
export const GROWS = `A wrong guess leaves you stuck: for ${inWords(STUCK[2])} on an easy board, ${STUCK[3] / 1000} on a medium one, ${STUCK[4] / 1000} on a hard one. The next one in that round lasts twice as long, and any after that three times.`;
/** The rules by mode: the letter the engine keeps in a board's `mode`. */
export const RULES = {
  j: LIVES, // a level
  l: LIVES, // a missed day
  e: { ...LIVES, atZero: 'With none left, you get a new board.' }, // endless
  d: {
    ...LIVES,
    name: 'the Daily',
    cost: timed => (timed ? `a life and ${inWords(HINT)}` : 'a life'),
    how: timed =>
      timed
        ? `A wrong guess costs one of your three lives and ${inWords(HINT)}. A hint costs ${inWords(HINT)}, too, and Find Pepper ${FIND / MINUTE_MS}.`
        : LIVES.how(),
  },
  x: {
    name: 'Rush',
    lives: 1,
    help: false,
    crosses: true,
    cost: () => 'the run',
    atZero: 'One wrong guess ends the run.',
    over: 'That ends the run.',
    how: () =>
      `Clear as many boards as you can in ${inWords(RUSH)}. Each one adds ${inWords(BONUS)}. One wrong guess ends the run, and there are no hints.`,
  },
  h: {
    name: 'Hardcore',
    lives: 1,
    help: false,
    crosses: false,
    cost: () => 'the run',
    atZero: 'One wrong guess ends the run.',
    over: 'That ends the run.',
    how: () =>
      'I ask once more before it counts, and one wrong guess ends the run. There are no hints and no automatic crosses.',
  },
  v: {
    name: '1v1',
    lives: 0,
    help: false,
    crosses: false,
    cost: (timed, slips = 0, tier = 3) => inWords(stuckFor(slips + 1, tier)),
    over: '',
    how: () => `${GROWS} There are no hints and no lives.`,
  },
};
/** For "How to play" away from any board. */
export const ANYWHERE =
  'On most boards a wrong guess costs one of your three lives. Rush and Hardcore give you only one.';

/** What is said after a wrong guess. why: the reason, see wrong-guess-reasons.js, or '' when nothing on the board gives that away yet. lost: it took the last life. hints: how many can still be asked for. added: what it put on the clock. */
export function afterSlip(mode, { why, lost, hints, added }) {
  const { over, help } = RULES[mode];
  if (lost) return `${why || 'Not here.'} ${over}`;
  if (added) return `${why || 'Not here, and that was a guess.'} ${capitalize(inWords(added))} added.`;
  return (
    why ||
    (help && hints
      ? 'Not here. A hint shows the next sure square.'
      : 'Not here. Look for a square you can be sure about.')
  );
}
/** The tag beside a wrong square: what it cost. left: the lives that are left. stuck: in a 1v1, for how long. */
export function tagOf(mode, left, stuck = 0) {
  const { lives } = RULES[mode];
  if (!lives) return `Mistake. ${inWords(stuck)}`;
  if (left > 0) return `Mistake. ${counted(left, 'life', 'lives')} left`;
  return `Mistake. ${lives > 1 ? 'No lives left' : 'The run is over'}`;
}
