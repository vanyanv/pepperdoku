// How last week ended among friends: the first three, and your own place.
import { counted, formatNumber } from '../../lib/numbers.js';
import { DAY_MS } from '../../lib/dates.js';
import { escapeHtml } from '../../lib/text.js';
import { friendsWeek, friendsWeekStart } from '../../rules/calendar.js';
import { nth } from '../../rules/ranks.js';
import { E } from '../../state/game.js';
import { lastWeekSeen } from '../../state/last-week.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { postcard } from '../../parts/share-picture.js';
import { hasScore } from './leaderboard-places.js';
import { headOfPlayer } from './leaderboard-rows.js';

/** "December 21 to 27", or "December 28 to January 3". */
function datesOfLastWeek() {
  const monday = new Date(friendsWeekStart(friendsWeek() - 1)),
    sunday = new Date(monday.getTime() + 6 * DAY_MS),
    format = date => date.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' }),
    isOneMonth = monday.getUTCMonth() === sunday.getUTCMonth();
  return `${format(monday)} to ${isOneMonth ? sunday.getUTCDate() : format(sunday)}`;
}
/** place: 1 to 3, where it stands. Nothing without a row. */
const podiumStep = (row, place) =>
  row
    ? `<div class="p${place}${row.me ? ' me' : ''}"><img src="${headOfPlayer(row)}" alt=""><div><b>${row.rank}</b><b class="nm">${row.me ? 'You' : escapeHtml(row.name)}</b><small aria-label="${counted(row.points, 'point')}">${formatNumber(row.points)}</small></div></div>`
    : '';
function noteFor(me) {
  const startOver = 'Everybody starts at zero again.';
  if (me?.held) return `Pepper is double-checking your score. ${startOver}`;
  const more = me?.before != null ? me.points - me.before : 0;
  if (more > 0) return `You got ${counted(more, 'more point')} than the week before.`;
  return me?.points
    ? `${counted(me.points, 'point')} and ${counted(me.perfect, 'perfect board')} for you. ${startOver}`
    : startOver;
}
/** What Share sends. place: '2nd', or '' when it is none of the first three. */
function shareOf(me, place, dates) {
  const points = !me?.held && me?.points ? counted(me.points, 'point') : '',
    result = place
      ? `${place} among my friends, with ${points}.`
      : points
        ? `${points} in a week with friends.`
        : 'a week with friends.';
  return {
    text: `PepperDoku, ${dates}: ${result} Join us?`,
    card: postcard({
      ink: 'violet',
      big: place ? `${place}!` : 'Meow!',
      title: points || 'What a week',
      by: `${E.S.me.name}, ${dates}`,
    }),
  };
}

/** list: the server's answer for 'last', with `me` in it. */
VIEW.over = (list, back = () => openScreen('table')) => {
  if (!list) {
    setTimeout(() => openScreen('table'));
    return null;
  }
  lastWeekSeen();
  const { me } = list,
    [first, second, third] = list.rows.filter(row => row.rank && hasScore(row)),
    place = me?.rank && hasScore(me) && !me.held ? nth(me.rank) : '',
    dates = datesOfLastWeek(),
    share = shareOf(me, me?.rank < 4 && place, dates),
    steps = podiumStep(second, 2) + podiumStep(first, 1) + podiumStep(third, 3);
  return {
    ink: 'violet',
    cls: 'lastwk',
    title: !place ? 'Last week' : me.rank === 1 ? 'You won!' : 'What a week',
    note: noteFor(me),
    back,
    body: `<div class="fit"><span>${place ? `${place}!` : 'Ta-da'}</span></div><p class="when">${dates}, friends</p><div class="podium">${steps}</div>`,
    acts: [
      ['Start the new week', () => E.play(), 'go'],
      ...(me?.held ? [] : [['Share', () => share.card.send(share.text, 'week')]]),
    ],
    wire: screen => {
      if (!me?.held) share.card.ahead(screen.querySelector('.acts button:last-child'));
    },
  };
};
