// The small print on the poster after a solved board: how it went, what it paid, what is left of the week.
import { formatClock } from '../../lib/dates.js';
import { counted } from '../../lib/numbers.js';
import { MODE_TREATS_A_DAY, SEVENTH_DAILY_TREATS } from '../../rules/packs/treats.js';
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

/** "1 mistake, 1 hint." */
function helpInWords(d) {
  const l = [
    [d.misses, 'mistake'],
    [d.hints, 'hint'],
    [d.finds, 'find'],
  ]
    .filter(([n]) => n > 0)
    .map(([n, word]) => counted(n, word));
  if (d.losses && l.length) l[0] += ' in all'; // the tries before this one count, too
  return l.length ? `${l.join(', ')}.` : '';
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

/** What the board paid, and why it paid nothing. */
function treatsInWords(d, { isDaily, isNewLevel, treats }) {
  if (isDaily && d.seventh) return `Seven daily puzzles! That brings ${SEVENTH_DAILY_TREATS} extra treats.`;
  if (isDaily && treats)
    return `${counted(7 - (dailiesIn() % 7), 'more daily puzzle')} for ${SEVENTH_DAILY_TREATS} extra treats.`;
  if (treats) {
    const why = d.big ? 'a big one' : d.hard ? 'a hard one' : 'you';
    return `${counted(treats, 'treat')} for ${why}.${isNewLevel && early(BEGINNER_LEVELS) ? ' Treats open card packs.' : ''}`;
  }
  if ((!isNewLevel && d.mode !== 'e') || !page('cards')) return '';
  return (cards.today || 0) >= MODE_TREATS_A_DAY ? 'No more treats from boards today.' : 'No treats for this one.';
}

/** Large words beside the picture on a phone on its side: there is room for one short line. */
const isTight = () => landscape.matches && innerHeight < 480 && app.classList.contains('large');

function sentences(d, facts) {
  const { isDaily, streak, treats } = facts;
  if (isTight())
    return [
      timeInWords(d, facts) ||
        (isDaily && d.seventh ? 'Seven daily puzzles!' : treats ? `${counted(treats, 'treat')}.` : ''),
    ];
  return [
    timeInWords(d, facts),
    d.mended ? `Streak mended: ${counted(d.mended, 'day')} in a row.` : '',
    isDaily ? '' : d.perfect ? 'No mistakes, no hints.' : helpInWords(d),
    streak > 1 ? `${streak} days in a row.` : '',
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
