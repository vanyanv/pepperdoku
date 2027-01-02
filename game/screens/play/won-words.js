// The small print on the poster after a solved board: how it went, what it paid, what is left of the week.
import { formatClock } from '../../lib/dates.js';
import { counted } from '../../lib/numbers.js';
import { joinWords } from '../../lib/text.js';
import { MODE_TREATS_A_DAY, PERFECT_LEVELS_A_DAY, SEVENTH_DAILY_TREATS } from '../../rules/packs/treats.js';
import { cards } from '../../state/collection/collection.js';
import { early, page } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { landscape } from '../../ui/display-mode.js';
import { app } from '../../ui/app-element.js';
import { countedRun } from './share-texts.js';
import { BEGINNER_LEVELS } from './won-facts.js';

/** How many dailies of the seven are in. Right after the seventh it stays at 7 until the next day. */
const dailiesIn = () => {
  const k = cards.dailies || 0;
  return k % 7 || (k && E.S.daily[E.dayKey()] ? 7 : 0);
};

/** "1 mistake, 1 hint.", or "2 mistakes: no points." when that left none. */
function helpInWords(d, { countsPoints }) {
  const l = [
    [d.misses, 'mistake'],
    [d.hints, 'hint'],
    [d.finds, 'find'],
  ]
    .filter(([n]) => n > 0)
    .map(([n, word]) => counted(n, word));
  if (d.losses && l.length) l[0] += ' in all'; // the tries before this one count, too
  if (!l.length) return '';
  return `${l.join(', ')}${countsPoints && !d.points ? ': no points' : ''}.`;
}

/** The daily has its time instead, and says this only when no points are left. */
function howItWent(d, facts) {
  if (facts.isDaily && (d.points || !facts.countsPoints)) return '';
  return d.perfect ? 'No mistakes, no hints.' : helpInWords(d, facts);
}

/** How the time came about, or which one counts when this wasn't the first. */
function timeInWords(d, facts) {
  if (d.again && (facts.isDaily || (d.mode === 'l' && E.S.daily[d.id])))
    return `Your first try counts: ${formatClock(countedRun(d).time)}.`;
  const added = d.added || 0,
    away = Math.floor(facts.time() / 1000) - Math.floor((d.ms + added) / 1000),
    l = [
      `${formatClock(d.ms)} played`,
      added && `${formatClock(added)} added`,
      away > 0 && `${formatClock(away * 1000)} away`,
    ].filter(Boolean);
  return l.length > 1 ? `${l.join(', ')}.` : '';
}

/** What the board brought: "20 points, 2 treats and a hint". Nothing when it brought nothing. */
const gains = (d, { countsPoints, treats, gifts: { hints, finds } }) =>
  joinWords(
    [
      countsPoints && d.points && counted(d.points, 'point'),
      treats && counted(treats, 'treat'),
      hints && (hints > 1 ? `${hints} hints` : 'a hint'),
      finds && (finds > 1 ? `${finds} finds` : 'a Find Pepper'),
    ].filter(Boolean),
  );

/** What it paid in all. */
function gainsInWords(d, facts) {
  const gained = gains(d, facts);
  return gained && `${gained} for ${d.big ? 'a big one' : d.hard ? 'a hard one' : 'you'}.`;
}

/** What comes next of the treats, and why there were fewer or none. */
function treatsInWords(d, { isDaily, isNewLevel, treats }) {
  if (isDaily && d.seventh) return `${SEVENTH_DAILY_TREATS} of the treats are for your seventh daily puzzle.`;
  if (isDaily && treats)
    return `${counted(7 - (dailiesIn() % 7), 'more daily puzzle')} for ${SEVENTH_DAILY_TREATS} extra treats.`;
  if (isNewLevel && treats && early(BEGINNER_LEVELS)) return 'Treats open card packs.';
  if (isNewLevel && treats === 1 && d.perfect) return `Only the first ${PERFECT_LEVELS_A_DAY} levels of a day pay 2.`;
  if (treats || !page('cards')) return '';
  if (d.again) return 'Played again, so no treats.';
  if (d.mode === 'l') return 'Old puzzles bring no treats.';
  if (!isNewLevel && d.mode !== 'e') return '';
  return (cards.today || 0) >= MODE_TREATS_A_DAY ? 'No more treats from boards today.' : 'No treats for this one.';
}

/** Large words beside the picture on a phone on its side: there is room for one short line. */
const isTight = () => landscape.matches && innerHeight < 480 && app.classList.contains('large');

function sentences(d, facts) {
  const { isDaily, streak } = facts;
  if (isTight())
    return [timeInWords(d, facts) || (isDaily && d.seventh ? 'Seven daily puzzles!' : gainsInWords(d, facts))];
  return [
    timeInWords(d, facts),
    d.mended ? `Streak mended: ${counted(d.mended, 'day')} in a row.` : '',
    howItWent(d, facts),
    streak > 1 ? `${streak} days in a row.` : '',
    gainsInWords(d, facts),
    treatsInWords(d, facts),
    d.away ? 'Offline, so no leaderboard points.' : '',
  ];
}

/** The line under the headline. */
export function wonNote(d, facts) {
  if (facts.isBeginner && facts.level === 1) return 'You know every rule now. Try the next one alone.';
  if (facts.isBeginner && facts.level < 3) return 'One more level, and Pepper has a present for you.';
  return sentences(d, facts).filter(Boolean).join(' ') || 'Every Pepper is awake.';
}
