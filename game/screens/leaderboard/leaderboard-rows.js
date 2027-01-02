// The rows of the leaderboard as HTML: what wins on top, the players, and the arrows to the next page.
// Nicknames come from other players: they go through escapeHtml(), always.
import { formatClock } from '../../lib/dates.js';
import { clamp } from '../../lib/math.js';
import { counted, formatNumber, plural } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { HINT } from '../../rules/points.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { wornBy } from '../../parts/open-player.js';
import { pepperInPose, headAddress } from '../../parts/pepper-pictures.js';
import { landscape } from '../../ui/display-mode.js';
import { choice, hasPlayedToday, isFriendsList } from './leaderboard-choice.js';
import { ARROW, CLOCK, EYES, PLUS, pawOf } from './leaderboard-icons.js';
import { hasOthers, hasScore, rowsOfPage } from './leaderboard-places.js';

/** Pepper's head as this player dresses her. */
export const headOfPlayer = player => headAddress(player.me ? cards.wear : wornBy(player));

/* ---------- one player ---------- */
/**
 * A row, for every list. The <span> in the button: what slides in is one piece and not four.
 * @param {object} player
 * @param {object} parts as HTML. spoken: what a screen reader says after the name. bar: under the name. small: the line below.
 *   big: the number at the end. last: what stands behind or below it
 */
function playerRow(player, { spoken, bar = '', small, big, last }) {
  const name = escapeHtml(player.name),
    rank = player.rank ? formatNumber(player.rank) : '';
  return `<li class="${player.me ? 'me' : ''}"><button data-n="${name}" aria-label="${rank && `${rank}. `}${name}${player.me ? ', you' : ''}, ${spoken}"><span><i class="n ${player.rank > 999 ? 'far' : ''}">${rank}</i><img src="${headOfPlayer(player)}" alt="" loading="lazy" decoding="async"><span class="mid"><b>${name}${player.me ? ' <i class="you">You</i>' : ''}</b>${bar}<small>${small}</small></span><em>${big}</em>${last}</span></button></li>`;
}
/** Hardcore: the best run of this week, and the longest ever. */
function runRow(player) {
  const boards = player.boards || 0,
    time = boards ? `in ${formatClock(player.ms)}` : 'No run yet this week',
    ever = player.ever > 0 ? `Best ever: ${formatNumber(player.ever)}` : '';
  return playerRow(player, {
    spoken: `${boards ? `${counted(boards, 'board')} ` : ''}${time}${ever && `. ${ever}`}`,
    small: `${time}${ever && `<br>${ever}`}`,
    big: boards ? formatNumber(boards) : '',
    last: `<i class="unit">${boards ? plural(boards, 'board') : ''}</i>`,
  });
}
/** The daily: the time, with what was added to it. */
function dayRow(player) {
  const points = counted(player.points, 'point');
  if (player.total == null)
    return playerRow(player, { spoken: 'hasn’t played yet', small: 'Hasn’t played yet', big: '', last: '<i></i>' });
  const time = formatClock(player.total),
    added = player.extra ? formatClock(player.extra) : '',
    perfect = player.perfect ? ', perfect' : '';
  return playerRow(player, {
    spoken: `${time}${added ? `, with ${added} added` : perfect}, ${points}`,
    small: added ? `With ${added} added<br>${points}` : `${player.perfect ? 'Perfect, ' : ''}${points}`,
    big: time,
    last: pawOf(player.perfect),
  });
}
/** How full the bar under a name is. most: what a full one stands for. */
function barHtml(points, most) {
  if (!points) return '<u></u>';
  const part = points < most ? Math.round((points / most) * 100) : 110; // over the edge, so the mark at its end is out of sight
  return `<u style="--p:${part}%"></u>`;
}
/** most: the most points on this list. Without it there is no bar. */
function pointsRow(player, most) {
  const perfect = counted(player.perfect, 'perfect board'),
    nothing = player.me ? 'Your first points put you up here' : 'Nothing yet';
  return playerRow(player, {
    spoken: `${counted(player.points, 'point')}, ${perfect}`,
    bar: most ? barHtml(player.points, most) : '',
    small: hasScore(player) ? perfect : nothing,
    big: formatNumber(player.points),
    last: '<i></i>',
  });
}
const ROWS = { hard: runRow, day: dayRow };
/** The number at the end of a row, to find the longest. */
function bigNumber(player) {
  if (choice.span === 'day') return player.total == null ? '' : formatClock(player.total);
  return formatNumber(choice.span === 'hard' ? player.boards || 0 : player.points);
}

/* ---------- what isn't a player ---------- */
const WHAT_WINS = {
  best: [PLUS, 'Most points wins', 'Harder boards pay more.'],
  hard: [EYES, 'Most boards on one life wins', 'Same number? The faster run goes first.'],
  day: [CLOCK, 'Fastest time wins', `Same puzzle for all. A hint or mistake adds ${formatClock(HINT)}.`],
  all: [PLUS, 'Most points ever', 'This list never starts over.'],
};
/** What wins on this list, in one line. A tap explains it. */
export function whatWinsRow() {
  const [icon, title, text] = WHAT_WINS[choice.span];
  return `<li class="band"><button data-how>${icon}<span><strong>${title}</strong><small>${text}</small></span>${ARROW}<span class="vh">How it counts</span></button></li>`;
}
/** Pepper says something where the rows would be. pose: see pepperInPose() in parts/pepper-pictures.js. extra: below it, HTML. */
export const pepperSays = (pose, text, extra = '', title = '') =>
  `<li class="says">${pepperInPose(pose, 50, 0)}${title && `<strong>${title}</strong>`}<p>${text}</p>${extra}</li>`;
function nobodyYet() {
  if (people.young()) return 'Nobody is up here yet.';
  if (choice.span === 'hard') return 'Nobody has cleared a board yet. Be the first.';
  if (choice.span !== 'day') return 'Nobody is up here yet. Be the first.';
  return hasPlayedToday() && !people.on()
    ? 'Nobody yet. Sign up, and your next time shows here.'
    : 'Nobody yet. Finish today’s puzzle and be the first.';
}
function pagesRow() {
  const { page, pages } = choice,
    off = 'aria-disabled="true"';
  return `<li class="pages"><button data-page="-1" aria-label="Page before" ${page ? '' : off}>${ARROW}</button><span role="status">${page + 1} of ${pages}</span><button data-page="1" aria-label="Next page" ${page < pages - 1 ? '' : off}>${ARROW}</button></li>`;
}

/* ---------- the whole list ---------- */
const ROWS_LEAST = 5,
  ROWS_MOST = 10,
  // Heights in px, as they come out of the styles. A row with its line, among friends with the bar:
  FRIEND_ROW = 105,
  ROW = 80,
  // the tabs, what wins, the arrows and the slab. On its side the slab stands beside the list:
  AROUND_LIST = 430,
  AROUND_LIST_SIDE = 190;
const rowsThatFit = () =>
  clamp(
    Math.floor(
      (innerHeight - (landscape.matches ? AROUND_LIST_SIDE : AROUND_LIST)) / (isFriendsList() ? FRIEND_ROW : ROW),
    ),
    ROWS_LEAST,
    ROWS_MOST,
  );
const NOTHING_YET = { rank: null, perfect: 0, points: 0, boards: 0, ms: 0, ever: 0, total: null };
/** My own row, also where the server's list doesn't have it: made up from what it says about me. */
function ownRow(list, isFriends) {
  const own = list.rows.find(row => row.me);
  if (own || !isSignedIn() || !(list.me || isFriends)) return own;
  return { ...NOTHING_YET, ...list.me, name: E.S.me.name, me: true };
}

/**
 * The list as HTML, and how many letters its longest number has: the last column is that wide, so every name has the same room.
 * Sets which pages there are.
 * @param {object} [list] the server's answer. What wins is known before it is here
 * @returns {{ html: string, letters: number }} letters: 0 while there are no rows
 */
export function listHtml(list) {
  if (!list) return { html: whatWinsRow(), letters: 0 };
  const { span } = choice,
    isFriends = isFriendsList(),
    isAlone = isFriends && !hasOthers(list),
    own = ownRow(list, isFriends),
    // further down than the list goes: then it comes with the rows around it
    rows = list.near?.length ? list.rows.filter(row => row !== own) : list.rows,
    most = isFriends && !isAlone ? Math.max(1, ...rows.map(row => row.points)) : 0,
    cut = isAlone
      ? { top: [], between: 0, around: own ? [own] : [] }
      : rowsOfPage({ rows, own, close: list.near || [], fit: rowsThatFit(), page: choice.page });
  if (!isAlone) {
    choice.page = cut.page;
    choice.pages = cut.pages;
  }
  const rowHtml = ROWS[span] || (player => pointsRow(player, most)),
    letters = Math.max(1, ...[...cut.top, ...cut.around].map(player => bigNumber(player).length)),
    html = [whatWinsRow()];
  if (isAlone)
    html.push(
      pepperSays(
        'box',
        'Send a friend your link. You’ll see each other’s points, week by week.',
        '',
        'It’s just you and me here',
      ),
    );
  else if (!rows.length) html.push(pepperSays('yarn', nobodyYet()));
  html.push(...cut.top.map(rowHtml));
  if (cut.between > 0) html.push(`<li class="between">${counted(cut.between, 'player')} between</li>`);
  html.push(...cut.around.map(rowHtml));
  if (!isAlone && choice.pages > 1) html.push(pagesRow());
  if (isFriends && !isAlone && span === 'best')
    html.push(`<li class="last"><button data-last>How last week ended${ARROW}</button></li>`);
  return { html: html.join(''), letters };
}
