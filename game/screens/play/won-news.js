// The one piece of news after a solved board: a new page, a place gained, a new picture, a best time, another way to play.
// Only the first one on the list is told. A picture and a best time wait for the next win when something else came first.
import { formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { nth } from '../../rules/ranks.js';
import { audio } from '../../sound/game-sounds.js';
import { people } from '../../state/account/account.js';
import { early } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { LEARNING_LEVELS } from '../../state/help.js';
import { goHome, openScreen } from '../../ui/open-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { heard, meet } from '../../parts/mode-list.js';
import { gave, later, news } from '../../parts/treat-row.js';
import { view } from '../../board/board-state.js';
import { leave } from './play-window.js';
import { canJoin } from '../../parts/join.js';

const TODAYS_RANKING = 'Today’s ranking';
/** Which poster of the home screen a new page is on. */
const POSTER_OF_PAGE = { daily: 1, outfits: 4, friends: 5 };

/** A place gained among your friends with these points. Counted here, the server says the same a moment later. */
function placeGained(d) {
  const week = d.counts ? people.tally(d.points) : null;
  if (!week || week.held || !d.points) return '';
  const placeWith = points => 1 + week.pals.filter(r => r.points > points).length,
    now = placeWith(week.points);
  return now < placeWith(week.points - d.points) ? `+${counted(d.points, 'point')}. You’re ${nth(now)} this week` : '';
}

/** "Your usual is 2:10", or that this was faster. */
export const comparedToUsual = facts =>
  facts.time() < facts.usualTime
    ? `Faster than your usual ${formatClock(facts.usualTime)}`
    : `Your usual is ${formatClock(facts.usualTime)}`;

/** What opens another screen from here ends the board first. */
export const leaveTo = open => () => {
  E.quit();
  view.game = null;
  open();
};

function switchMusicOn(button) {
  E.S.set.music = true;
  E.save();
  audio.setMusic(true);
  button.textContent = 'Music is on';
  button.disabled = true;
}
/** Music is offered once, on one of the levels after the first few. */
const offersMusic = ({ isNewLevel, level, asksToJoin }) =>
  isNewLevel &&
  level > (E.S.intro ? 5 : 2) &&
  level < (E.S.intro ? 10 : 7) &&
  !E.S.set.music &&
  !E.S.set.offered &&
  !asksToJoin;

/** Keeps what this win brought until there is room to tell it. Comes before wonNews. */
export function rememberNews(d) {
  const waiting = later();
  if (d.pic != null) waiting.pic = d.pic;
  if (d.best && d.mode === 'j') waiting.best = d.id;
  if (d.earn && !early(LEARNING_LEVELS)) gave(d.earn);
  return { waiting, place: placeGained(d) };
}

/** What is told: [words, what it opens, which kind], or null. remembered: from rememberNews. */
export function wonNews(d, facts, { waiting, place }) {
  const { isDaily, isNewLevel, level, newPage, asksToJoin, hasFriendsToday } = facts,
    mend = isDaily && E.mend(),
    isTenth = level % 10 === 0,
    picture = E.PICS[waiting.pic],
    // one more way to play, on a day with room for it
    mode = isNewLevel && !asksToJoin && !newPage && !facts.isBeginner && !(canJoin() && isTenth) && meet();
  const told =
    facts.isBeginner && !newPage
      ? null
      : news([
          newPage && [newPage[0], leaveTo(() => goHome(POSTER_OF_PAGE[newPage[1]]))],
          place && [place, leaveTo(() => openScreen('table'))],
          mend && [`Mend your streak: ${mend.days} days`, leaveTo(() => openScreen('month'))], // only today
          hasFriendsToday && [TODAYS_RANKING, leaveTo(() => openScreen('table', 'day'))],
          picture && [
            `New picture: ${picture[1]}`,
            leaveTo(() => openScreen('pictures', E.PICS.indexOf(picture))),
            'pic',
          ],
          d.mode === 'j' && d.best
            ? ['New best time', null, 'best']
            : waiting.best >= 0 && [`New best time on level ${formatNumber(waiting.best + 1)}`, null, 'best'],
          mode && [mode.hey, leaveTo(() => mode.go()), 'way'],
          !asksToJoin &&
            canJoin() &&
            (isDaily || (isNewLevel && (level === 3 || isTenth))) && [
              'Sign up to keep this',
              () => openScreen('guard', 'level', () => leave(isDaily ? 1 : 0)),
            ],
          isDaily &&
            people.api && [
              people.on() ? TODAYS_RANKING : 'See today’s ranking',
              leaveTo(() => openScreen('table', 'day')),
            ],
          offersMusic(facts) && ['Play with music', switchMusicOn, 'stay'],
          facts.usualTime && facts.time() < facts.usualTime && [comparedToUsual(facts)],
        ]);
  const kind = told?.[2];
  if (kind === 'pic') waiting.pic = -1;
  if (kind === 'best') waiting.best = -1;
  if (kind === 'stay') E.S.set.offered = true;
  E.save();
  return { told, kind, markHeard: () => kind === 'way' && heard(mode) };
}

/** Puts the player's place among friends today on the button, once the server has said it. */
export function showPlaceToday(screen, told) {
  people.standings('day', true).then(
    ({ rows }) => {
      const ranked = rows.filter(r => r.rank),
        me = ranked.find(r => r.me),
        words = told?.[0] === TODAYS_RANKING && screen.querySelector('[data-news] span');
      if (me && ranked.length > 1 && words && currentScreen === screen)
        words.textContent = `${nth(me.rank)} of ${ranked.length} friends today`;
    },
    () => {},
  );
}
