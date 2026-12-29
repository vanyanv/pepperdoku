// The rules of every way to play, in one place: how many lives, whether there is help, what a wrong guess costs, and the words that say so.
// The engine plays by this table and the screens read their words from it, so what a mode says is what it does. A new mode is one more entry in RULES.
import { FIND, HINT } from './points.js';

/** Rush: how long a run is, and what a cleared board adds, in milliseconds. */
export const RUSH = 180000, BONUS = 5000;
const count = (n, one) => `${n} ${n === 1 ? one : one + 's'}`;
/** A price in time, in words: "2 minutes", or short, for a button: "2 min". */
export const inWords = (ms, short) => { const s = ms / 1000; return s < 60 ? short ? `${s} s` : count(s, 'second') : short ? `${s / 60} min` : count(s / 60, 'minute'); };

/* name: what the mode is called in "How … works"; without one it is just "How to play".
   lives: 0 is a mode without lives. help: hints and Find Pepper. crosses: the squares around a found Pepper cross themselves off, for whoever has that on.
   cost: what a wrong guess costs, after "A wrong one costs". over: what is said when the last life is gone.
   how: what is special about it, for "How to play". timed: help and slips add to the time on this board. */
const LIVES = { name: '', lives: 3, help: true, crosses: true, cost: () => 'a life', over: 'No lives left.', how: () => 'A wrong guess costs one of your three lives.' };
export const RULES = {
  j: LIVES, // a level
  l: LIVES, // a missed day
  e: LIVES, // endless
  d: { ...LIVES, name: 'the Daily', cost: timed => timed ? `a life and ${inWords(HINT)}` : 'a life', how: timed => timed ? `A wrong guess costs one of your three lives and ${inWords(HINT)}. A hint costs ${inWords(HINT)}, too, and Find Pepper ${FIND / 60000}.` : LIVES.how() },
  x: { name: 'Rush', lives: 1, help: false, crosses: true, cost: () => 'the run', over: 'That ends the run.', how: () => `Clear as many boards as you can in ${inWords(RUSH)}. Each one adds ${inWords(BONUS)}. One wrong guess ends the run, and there are no hints.` },
  h: { name: 'Hardcore', lives: 1, help: false, crosses: false, cost: () => 'the run', over: 'That ends the run.', how: () => 'I ask once more before it counts, and one wrong guess ends the run. There are no hints and no automatic crosses.' },
  v: { name: '1v1', lives: 0, help: false, crosses: false, cost: () => 'five seconds', over: '', how: () => 'A wrong guess leaves you stuck for five seconds. There are no hints and no lives.' },
};
/** For "How to play" away from any board. */
export const ANYWHERE = 'On most boards a wrong guess costs one of your three lives. Rush and Hardcore give you only one.';

/** What is said after a wrong guess. why: the reason, see why.js, or '' when nothing on the board gives that away yet. lost: it took the last life. hints: how many can still be asked for. added: what it put on the clock. */
export function afterSlip(mode, { why, lost, hints, added }) {
  const { over, help } = RULES[mode];
  if (lost) return `${why || 'Not here.'} ${over}`;
  if (added) return `${why || 'Not here, and that was a guess.'} ${inWords(added)[0].toUpperCase()}${inWords(added).slice(1)} added.`;
  return why || (help && hints ? 'Not here. A hint shows the next sure square.' : 'Not here. Look for a square you can be sure about.');
}
/** The tag beside a wrong square: what it cost. left: the lives that are left. */
export const tagOf = (mode, left) => `Mistake. ${!RULES[mode].lives ? '5 seconds' : left > 0 ? `${left} ${left === 1 ? 'life' : 'lives'} left` : RULES[mode].lives > 1 ? 'No lives left' : 'The run is over'}`;
