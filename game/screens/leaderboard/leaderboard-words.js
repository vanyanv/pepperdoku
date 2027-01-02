// What the black slab says: your place, what is between you and the next one, and until when.
import { DAY_MS, HOUR_MS, formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { apart, nextTitle, nth } from '../../rules/ranks.js';
import { people } from '../../state/account/account.js';
import { landscape } from '../../ui/display-mode.js';
import { choice, isFriendsForGuest, isFriendsList } from './leaderboard-choice.js';
import { hasOthers, myRow, neighbours } from './leaderboard-places.js';

/** How long the week goes on, in the time of whoever reads it: "2 days left, until Sunday, 4 PM." */
function timeLeft(ends) {
  const ms = ends - Date.now();
  if (!(ms > 0)) return '';
  const end = new Date(ends),
    isMidnight = !end.getHours() && !end.getMinutes(),
    format = end.getMinutes() ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric' },
    time = isMidnight ? 'midnight' : end.toLocaleTimeString('en-US', format),
    days = Math.floor(ms / DAY_MS),
    hours = Math.floor(ms / HOUR_MS);
  if (days) {
    const weekday = new Date(ends - 1).toLocaleDateString('en-US', { weekday: 'long' }); // at midnight the day before is meant
    return `${counted(days, 'day')} left, until ${weekday}, ${time}.`;
  }
  return hours ? `${counted(hours, 'hour')} left, until ${time}.` : `It ends at ${time}.`;
}
/** A difference in time: "12 seconds", and like a clock from a minute on. */
function secondsInWords(ms) {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds < 60 ? counted(seconds, 'second') : formatClock(seconds * 1000);
}
const runsApart = (a, b) =>
  a.boards === b.boards ? secondsInWords(Math.abs(a.ms - b.ms)) : counted(Math.abs(a.boards - b.boards), 'board');

/** Title and note. Empty ones are left out, and where there is little room only the first one stays. */
const say = (title, ...notes) => [
  title,
  notes
    .filter(Boolean)
    .slice(0, isLow() ? 1 : 3)
    .join('\n'),
];
const isLow = () => innerHeight < 700;
const levelsWaiting = () => {
  const { levels } = people.waiting();
  return levels ? `${counted(levels, 'level')} still to count.` : '';
};

/** "3 points behind Mochi." difference: how far two rows are apart, in words. */
function gapInWords({ up, down, even }, me, difference) {
  if (even) return `Level with ${even.name}.`;
  if (up) return `${difference(up, me)} behind ${up.name}.`;
  return down ? `${difference(me, down)} ahead of ${down.name}.` : '';
}

/** Nobody is signed in. */
function guestStanding(side) {
  const { points } = people.waiting();
  return say(
    side,
    choice.span !== 'day' && points
      ? `${counted(points, 'point')} waiting for you. Sign up to put them up here.`
      : 'Sign up to join in and race your friends.',
  );
}
/** The player has no place on this list yet. */
function standingWithoutPlace(list, side) {
  const { span } = choice,
    best = list.rows.find(row => !row.me && row.rank),
    yourTurn = isFriendsList() ? 'Your turn' : side;
  if (span === 'hard') {
    const left = timeLeft(list.ends);
    return best
      ? say(yourTurn, `${best.name} leads with ${counted(best.boards, 'board')} on one life.`, left)
      : say('Nobody yet', 'One life, no help. The first cleared board leads.', left);
  }
  if (span === 'day')
    return say(
      'Your turn',
      best
        ? `${best.name} has ${formatClock(best.total)} so far. Can you beat that?`
        : 'Nobody has played yet. Be the first.',
    );
  if (best)
    return say(
      yourTurn,
      `${best.name} leads with ${counted(best.points, 'point')}.`,
      levelsWaiting() || 'Solve a level to join in.',
    );
  const isWeek = span === 'best';
  return say(
    isWeek ? 'A new week' : side,
    'The first points lead.',
    levelsWaiting() || (isWeek && timeLeft(list.ends)),
  );
}
function dayStanding(list, me) {
  const today = innerWidth > 340 && !landscape.matches ? ' today' : '',
    { up, down, even } = neighbours(list, me, 'day'),
    // on this list whoever is in front is named first, also when somebody has the same time
    gap = gapInWords({ up, down, even: up || down ? null : even }, me, (a, b) => secondsInWords(b.total - a.total));
  return say(`You’re ${nth(me.rank)}${today}`, gap || 'Nobody else yet.', 'A new puzzle comes at midnight.');
}
/** How many perfect boards are missing for the next of Pepper's titles. */
function titleAhead(perfect) {
  const title = nextTitle(perfect);
  if (!title) return '';
  const missing = title.at - perfect,
    article = title.name === 'Chief Nap Inspector' ? '' : 'a '; // there is only one
  return `${counted(missing, 'more perfect board')} ${missing === 1 ? 'makes' : 'make'} you ${article}${title.name}.`;
}
/** The player has a place on a list that lasts longer than a day. */
function placeStanding(list, me) {
  const { span } = choice,
    isFriends = isFriendsList(),
    title = `You’re ${nth(me.rank)}`,
    gap = gapInWords(neighbours(list, me, span), me, span === 'hard' ? runsApart : apart),
    ofAll = `Of ${formatNumber(list.of)} players this week.`;
  if (span === 'hard') return say(title, isFriends ? '' : ofAll, gap, timeLeft(list.ends));
  if (span === 'all') return say(title, gap, levelsWaiting() || titleAhead(me.perfect));
  return say(title, isFriends || isLow() ? '' : ofAll, gap, levelsWaiting() || (isFriends && timeLeft(list.ends)));
}

/**
 * Title and note for the open list.
 * @param {object} [list] the server's answer, when it is here
 * @returns {[string, string]} as text, not HTML
 */
export function standing(list) {
  const isFriends = isFriendsList(),
    side = isFriends || isFriendsForGuest() ? 'Friends' : 'Everyone';
  if (people.young()) return say(side, 'These are other players. Your own page is under More.');
  if (!people.on()) return guestStanding(side);
  if (!list) return say(side, 'Waking Pepper up…');
  if (list.off)
    return say(
      side,
      'Today’s time stayed on this device. It counts when you’re online from the first tap to the last.',
    );
  const me = myRow(list);
  if (me?.held) return say(side, 'Pepper is double-checking your score. Until then only you can see it.');
  if (isFriends && !hasOthers(list))
    return say(
      innerWidth < 300 ? 'Just us' : 'Bring a friend',
      choice.span === 'hard' ? 'See who gets further on one life.' : 'You see each other’s points, week by week.',
    );
  if (!me?.rank) return standingWithoutPlace(list, side);
  return choice.span === 'day' ? dayStanding(list, me) : placeStanding(list, me);
}
