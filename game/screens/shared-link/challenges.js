// Something to beat: what a link to a board or to a way to play says, and what there is to do. Each gives
//   big    what stands on the poster
//   what   what the sender did
//   then   what is said about it to somebody who plays already
//   acts   the buttons, the main one first
import { dayInWords, formatClock, localDay } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { WAYS } from '../../parts/mode-list.js';
import { dayTime } from '../../rules/points.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { openScreen } from '../../ui/open-screen.js';

const sender = () => (people.young() ? 'Somebody' : 'A friend');
const clockOf = seconds => formatClock(seconds * 1000);
const difference = (a, b) => {
  const seconds = Math.abs(a - b);
  return seconds < 60 ? counted(seconds, 'second') : clockOf(seconds);
};
const playOn = () => [`Play level ${formatNumber(E.S.lvl + 1)}`, () => E.play(), 'go'];

/* ---------- the puzzle of a day ---------- */
/** own: ms the player took for it. board: how that day is called */
function dailyAlreadyFound({ day, seconds }, own, board) {
  const mine = Math.floor(own / 1000);
  let title = 'Found her',
    compared = '';
  if (seconds) {
    const other = mine === seconds ? ', too' : `, ${difference(mine, seconds)} ${mine < seconds ? 'more' : 'less'}`;
    compared = ` ${sender()} took ${clockOf(seconds)}${other}.`;
    title = mine < seconds ? 'You win' : mine > seconds ? 'Not this time' : 'A tie';
  }
  return {
    ink: 'cobalt',
    big: formatClock(own),
    title,
    what: '',
    then: `You found her in ${formatClock(own)} on ${board}.${compared}`,
    acts: [
      playOn(),
      day === localDay() && people.api
        ? ['Leaderboard', () => openScreen('table', 'day')]
        : ['Calendar', () => openScreen('month', day.slice(0, 7))],
    ],
  };
}
/** ms the player took for a day, or nothing */
function ownTime(day) {
  const result = E.S.daily[day];
  return result ? dayTime(day, result) : E.S.late[day]?.ms;
}
function daily({ day, seconds }) {
  const isToday = day === localDay(),
    board = isToday ? 'today’s board' : `the board of ${dayInWords(day)}`,
    time = clockOf(seconds),
    what = seconds ? `${sender()} found her in ${time} on ${board}.` : `${sender()} sent you ${board}.`,
    own = ownTime(day);
  if (day > localDay())
    return {
      ink: 'cobalt',
      big: seconds ? time : 'Soon',
      title: 'Tomorrow',
      what,
      then: 'That one opens for you at midnight.',
      acts: [playOn()],
    };
  if (own > 0) return dailyAlreadyFound({ day, seconds }, own, board);
  const isBegun = E.S.cur[isToday ? 'd' : 'l' + day]?.id === day,
    playIt = isToday ? 'Play today’s' : 'Play that day';
  return {
    ink: 'cobalt',
    big: seconds ? time : 'Daily',
    title: seconds ? 'Beat that?' : 'Your turn',
    what,
    then: seconds ? 'Can you beat it?' : 'How fast are you?',
    acts: [[isBegun ? 'Keep playing' : playIt, () => (isToday ? E.playDaily() : E.playLate(day)), 'go']],
  };
}

/* ---------- a level ---------- */
function level({ level: number, seconds }) {
  const index = number - 1,
    name = formatNumber(number),
    time = clockOf(seconds),
    what = seconds ? `${sender()} solved level ${name} in ${time}.` : `${sender()} sent you level ${name}.`,
    big = seconds ? time : name;
  if (index > E.S.lvl)
    return {
      ink: 'tomato',
      big,
      title: 'Not yet',
      what,
      then: `Everybody starts at level 1, and they open one by one. You’re at ${formatNumber(E.S.lvl + 1)}.`,
      acts: [playOn()],
    };
  const best = E.S.best[index],
    mine = Math.floor(best / 1000);
  let title = 'Beat that?',
    then = 'Can you beat it?';
  if (best > 0) {
    const isFaster = seconds && mine < seconds,
      isSlower = seconds && mine > seconds;
    if (isFaster) title = 'You win';
    else if (seconds && !isSlower) title = 'A tie';
    then = `Your best is ${formatClock(best)}${isFaster ? `, ${difference(mine, seconds)} less` : ''}.${isSlower ? ' Can you beat it?' : ''}`;
  }
  return { ink: 'tomato', big, title, what, then, acts: [[`Play level ${name}`, () => E.play(index), 'go']] };
}

/* ---------- the other ways to play ---------- */
function rush({ boards }) {
  const { best } = E.S.rush;
  return {
    ink: 'marigold',
    big: boards ? formatNumber(boards) : 'Rush',
    title: boards && best > boards ? 'You win' : 'Beat that?',
    what: boards ? `${sender()} did ${counted(boards, 'board')} in one Rush.` : `${sender()} plays Pepper Rush.`,
    then: best ? `Your best is ${formatNumber(best)}.` : 'Three minutes. How many can you do?',
    acts: [['Start Rush', () => WAYS.find(way => way.id === 'rush').go(), 'go']],
  };
}
function hardcore({ boards }) {
  const { ever, best: bestHere } = E.S.hard,
    best = Math.max(ever.boards || 0, bestHere || 0);
  return {
    ink: 'hardcore',
    big: boards ? formatNumber(boards) : 'One life',
    title: boards && best > boards ? 'You win' : 'Go further?',
    what: boards
      ? `${sender()} cleared ${counted(boards, 'board')} with one life.`
      : `${sender()} plays Hardcore, with one life.`,
    then: best ? `Your best is ${formatNumber(best)}.` : 'One wrong guess ends it. How far do you get?',
    acts: [['Try Hardcore', () => openScreen('hardcore'), 'go']],
  };
}
const endless = () => ({
  ink: 'pink',
  big: 'Endless',
  title: 'No end in sight',
  what: 'Boards of any size, and never the same one.',
  then: 'Which one do you pick?',
  acts: [['Pick a board', () => openScreen('endless'), 'go']],
});
const duel = () => ({
  ink: 'leaf',
  big: '1v1',
  title: 'Up for a race?',
  what: 'The same board at the same moment. Whoever finds every Pepper first wins.',
  then: '',
  acts: [['Who’s up?', () => openScreen('rivals'), 'go']],
});
const week = () => ({
  ink: 'violet',
  big: 'Points',
  title: 'And you?',
  what: 'Every board you solve brings points.',
  then: 'See who is ahead this week.',
  acts: [['Leaderboard', () => openScreen('table', 'best'), 'go']],
});
const month = () => ({ ...week(), ink: 'cobalt' });

const CHALLENGES = { daily, level, rush, hardcore, endless, duel, week, month };
/** link: from readLink, of any kind but a card */
export const describeChallenge = link => CHALLENGES[link.kind](link);
