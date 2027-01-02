// What Share sends from the leaderboard: only a good place, and it names nobody else.
import { dayInWords, formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { dayRun, went } from '../../rules/points.js';
import { nth } from '../../rules/ranks.js';
import { E } from '../../state/game.js';
import { postcard } from '../../parts/share-picture.js';
import { outfitWorn } from '../../parts/pepper-pictures.js';
import { choice, isFriendsList } from './leaderboard-choice.js';
import { hasScore, myRow } from './leaderboard-places.js';

/** "3rd of 12 friends", or nothing: for the first three, and for the upper half. */
function goodPlace(list) {
  const me = myRow(list);
  if (!me?.rank || me.held) return '';
  const isFriends = isFriendsList(),
    players = isFriends ? list.rows.filter(row => row.rank).length : list.of || 0,
    isGood = me.rank < players && (me.rank < 4 || me.rank <= players / 2);
  return isGood ? `${nth(me.rank)} of ${formatNumber(players)} ${isFriends ? 'friends' : 'players'}` : '';
}

let offered = null; // what Share sends from the list that is open
/** The same words and the same outfit keep their picture, which may be drawn already. */
function offer(text, to, picture) {
  const key = text + outfitWorn() + picture.by;
  if (offered?.key !== key) offered = { key, text, to, card: postcard(picture) };
  return offered;
}
const signed = text => (E.S.me.name ? `${E.S.me.name}, ${text}` : text);

/** The day is the one on the screen, also after midnight. */
function offerDay(list) {
  const day = list?.day || E.dayKey(),
    played = E.S.daily[day];
  if (!played) return null;
  const run = dayRun(day, played),
    time = formatClock(run.time),
    date = dayInWords(day),
    days = day === E.dayKey() ? E.streak() : 0,
    inARow = days > 1 ? `${counted(days, 'day')} in a row` : '',
    place = goodPlace(list),
    proud = place || inARow;
  return offer(
    `PepperDoku daily, ${date}: ${time}${went(run)}. ${proud && `${proud}. `}Can you beat it?`,
    `daily#${day}.${Math.floor(run.time / 1000)}`,
    {
      ink: 'sky',
      big: time,
      title: place || (run.perfect ? 'Perfect paws' : inARow || 'Found them all'),
      by: signed(`daily, ${date}`),
    },
  );
}
function offerRun(me, place) {
  const run = `${counted(me.boards, 'board')} on one life`,
    time = formatClock(me.ms);
  return offer(
    `PepperDoku Hardcore this week: ${run} in ${time}${place && `, ${place}`}. Can you get further?`,
    `hardcore#${me.boards}`,
    {
      ink: 'leaf',
      big: formatNumber(me.boards),
      title: place || run,
      by: signed(`Hardcore, ${place ? run : time}`),
    },
  );
}
function offerPoints(me, place) {
  const points = counted(me.points, 'point'),
    perfect = me.perfect > 0 ? counted(me.perfect, 'perfect board') : '',
    when = choice.span === 'best' ? 'this week' : 'so far',
    more = place ? `, ${place}` : perfect && ` and ${perfect}`;
  return offer(`PepperDoku ${when}: ${points}${more}. Can you catch me?`, 'week', {
    ink: 'tomato',
    big: formatNumber(me.points),
    title: place || perfect || 'Points',
    by: signed(`${points} ${when}`),
  });
}

/**
 * What there is to share from the open list, or null. Points and runs only for whoever has a place, and never while Pepper is double-checking.
 * @returns {?{ text: string, to: string, card: object }}
 */
export function shareOffer(list) {
  if (choice.span === 'day') return offerDay(list);
  const me = myRow(list);
  if (!me?.rank || me.held || !hasScore(me)) return null;
  return choice.span === 'hard' ? offerRun(me, goodPlace(list)) : offerPoints(me, goodPlace(list));
}

/** The picture is drawn as soon as a finger is on Share, and never before. */
export function wireShare(screen) {
  const button = [...screen.querySelectorAll(':scope>.acts button')].find(b => b.textContent === 'Share'),
    now = offered;
  if (!button) return;
  const all = button.parentNode.children;
  if (all.length === 3) all[0].style.minWidth = '40%'; // "1v1" is short, and still the main thing to do
  button.onpointerdown = now && (() => void now.card.picture());
}
