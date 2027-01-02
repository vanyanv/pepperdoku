// How it counts: what brings points, what costs time, and the rules of Hardcore. About the list that was open.
import { formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { LADDER } from '../../rules/hardcore-ladder.js';
import { DAILY, FIND, HINT, STEPS } from '../../rules/points.js';
import { people } from '../../state/account/account.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { choice, openAnswer } from './leaderboard-choice.js';
import { CLOCK, PLUS, pawOf } from './leaderboard-icons.js';
import { myRow } from './leaderboard-places.js';

/* ---------- the pieces of the page ---------- */
/** ink: the name of a color. icon: HTML, beside the title. */
const section = (ink, icon, title, text) => {
  const heading = `<h2>${title}</h2>`;
  return `<section style="--c:var(--${ink})">${icon ? `<div>${icon}${heading}</div>` : heading}<p>${text}</p></section>`;
};
const heading = text => `<h2 class="part-h">${text}</h2>`;
const line = (name, value) => `<div class="line"><span>${name}</span><b>${value}</b></div>`;
const threeColumns = (name, perfect, oneMistake) =>
  `<div class="line three"><span>${name}</span><b>${perfect}</b><b>${oneMistake}</b></div>`;

/* ---------- each list ---------- */
const dayRules = () =>
  [
    section(
      'sky',
      CLOCK,
      'The fastest time wins',
      'Everybody gets the same puzzle. The clock keeps running when you leave, for 5 minutes at most. You need to be online the whole time.',
    ),
    heading('What is added to your time'),
    line('Each hint, each wrong guess', formatClock(HINT)),
    line('Find Pepper', formatClock(FIND)),
    heading('Points for this week'),
    line('No wrong guess and no help', counted(DAILY, 'point')),
    line('One wrong guess or hint', counted(DAILY / 2, 'point')),
    line('More than that', 'none'),
  ].join('');
/** Levels are counted from 0 in STEPS, and from 1 on the page. */
function levelsOfStep(i) {
  const from = formatNumber(STEPS[i][0] + 1),
    next = STEPS[i + 1];
  return next ? `Levels ${from} to ${formatNumber(next[0])}` : `From level ${from}`;
}
const pointsRules = () =>
  [
    section(
      'marigold',
      PLUS,
      'Points set your place',
      'Higher levels give more points. With one mistake or hint you get half. With two, or with Find Pepper, you get none. Each level counts once.',
    ),
    threeColumns('What a board pays', 'Perfect', 'One mistake'),
    ...STEPS.map(([, points], i) => threeColumns(levelsOfStep(i), points, points / 2)),
    threeColumns('The daily', DAILY, DAILY / 2),
    threeColumns('Hard levels', 'double', 'double'),
    threeColumns('Big ones, 12 by 12', 'triple', 'triple'),
    section(
      'paper',
      pawOf(true, 'big'),
      'Gold paws are for perfect boards',
      'One for every board without a wrong guess or help. They bring Pepper’s titles.',
    ),
  ].join('');
const hardcoreRules = () =>
  [
    section(
      'hardcore',
      '',
      'Your best run of the week counts',
      'Play as many as you like. Most boards wins, then the shorter time. One wrong guess ends a run.',
    ),
    heading('Every board is a bit harder'),
    ...LADDER.map(([boards, size]) => line(boards, `${size} by ${size}`)),
    section(
      'paper',
      '',
      'Fair for everybody',
      'Every run gets new boards, so nobody can learn them. I deal each one and check every guess myself.',
    ),
    section(
      'paper',
      '',
      'The clock',
      'It runs while a board is open, also when you leave. Between two boards it stands still.',
    ),
  ].join('');

const FINE_PRINT =
    'There are no made-up players on these lists. A score that looks odd waits until it has been checked.',
  FINE_PRINT_HARDCORE = 'Each board pays 2 treats, like Endless. A run that looks odd waits until it has been checked.';

/** What the player has on the open list, in one line. */
function noteFor(me) {
  const { span } = choice;
  if (!me?.rank || me.held) return 'The same for everybody.';
  if (span === 'hard') return `${counted(me.boards, 'board')} in ${formatClock(me.ms)} for you this week.`;
  if (span === 'day') return `${formatClock(me.total)} and ${counted(me.points, 'point')} for you today.`;
  return `${counted(me.points, 'point')} and ${counted(me.perfect, 'perfect board')} for you ${span === 'best' ? 'this week' : 'so far'}.`;
}
VIEW.how = () => {
  const isHardcore = choice.span === 'hard',
    rules = isHardcore ? hardcoreRules : choice.span === 'day' ? dayRules : pointsRules,
    back = () => openScreen('table');
  return {
    ink: 'paper',
    cls: 'sign counts',
    title: 'How it counts',
    note: noteFor(people.on() && myRow(openAnswer())),
    back,
    acts: [['Got it', back]],
    body: `<div class="list plain">${rules()}<p class="fine">${isHardcore ? FINE_PRINT_HARDCORE : FINE_PRINT}</p></div>`,
  };
};
