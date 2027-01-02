// The leaderboard: this week, today, Hardcore and all time, among friends or everyone.
// The parts: what is open (-choice), the words (-words), the rows (-rows), the buttons (-buttons), sharing (-share), and fetching it (-loading).
// Nicknames come from other players: they go through escapeHtml() or textContent, always.
import { POSTER } from '../../data/numbered-places.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { pressButton } from '../../ui/press-button.js';
import { openPlayer } from '../../parts/open-player.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen, goHome, nowShows } from '../../ui/open-screen.js';
import { afterPaint } from '../../ui/after-paint.js';
import { colorAround } from '../../ui/show-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onEach, swapButtons } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { fitNames } from '../../ui/name-fit.js';
import { fitScreen } from '../../ui/text-fit.js';
import { toast } from '../../ui/toast.js';
import { leaderboardButtons } from './leaderboard-buttons.js';
import {
  SPANS,
  answerKey,
  answers,
  choice,
  isFriendsForGuest,
  isFriendsList,
  openAnswer,
  startAtTop,
} from './leaderboard-choice.js';
import { drawRows, expectNew, load, setColumn, stopFilling } from './leaderboard-loading.js';
import { hasScore, myRow } from './leaderboard-places.js';
import { pepperSays } from './leaderboard-rows.js';
import { wireShare } from './leaderboard-share.js';
import { standing } from './leaderboard-words.js';
import './how-it-counts.js';
import './last-week-page.js';

const INKS = { day: 'sky', hard: 'hardcore' };
const isHere = () => currentScreen.id === 'table';

/* ---------- the page ---------- */
/** Home has just asked for the friends' list of this week, for its poster: the page opens with it. */
function takeFromHome() {
  const heard = people.heard;
  if (!heard || choice.span !== 'best' || !isFriendsList() || answers.has(answerKey())) return;
  const isFresh = heard.of === E.S.acct.email && heard.day === E.dayKey() && Date.now() < heard.j.ends;
  if (isFresh) answers.set(answerKey(), heard.j);
}
function sideTabs(isFriends) {
  const tab = (name, i, isOn) => `<button data-side="${i}" aria-pressed="${isOn}">${name}</button>`;
  return `<div class="seg" role="group" aria-label="Who">${tab('Friends', 0, isFriends)}${tab('Everyone', 1, !isFriends)}</div>`;
}
const spanTabs = () =>
  `<div class="seg four" role="group" aria-label="When">${SPANS.map(([span, name]) => `<button data-span="${span}" aria-pressed="${choice.span === span}">${name}</button>`).join('')}</div>`;
/** What the page says now: the same for a new page and for another list on the one that is open. */
function contents() {
  const isGuest = isFriendsForGuest(),
    isFriends = isFriendsList() || isGuest,
    list = openAnswer(),
    [title, note] = standing(list),
    { html, letters } = isGuest
      ? {
          html: pepperSays('party', 'Only you and the friends you add, side by side. Sign up or log in first.'),
          letters: 0,
        }
      : drawRows(list);
  return {
    ink: INKS[choice.span] || 'tomato',
    isFriends,
    title: escapeHtml(title),
    note: escapeHtml(note),
    html,
    letters,
    acts: leaderboardButtons(list),
  };
}
/**
 * when: 'best', 'day', 'hard' or 'all', for a button that promises one of them.
 * side: 'friends' or 'all', for this visit only.
 */
VIEW.table = (when, side) => {
  if (side) choice.friendsOnce = side === 'friends';
  if (when && when !== choice.span) {
    choice.span = when;
    startAtTop();
  }
  takeFromHome();
  const { ink, isFriends, title, note, html, letters, acts } = contents();
  return {
    ink,
    cls: `list-on ${isFriends ? 'pals' : ''}`,
    title,
    note,
    start: () => goHome(POSTER.friends),
    // the width of the last column is there from the start: the names are fitted before wire()
    body: `<div class="table">${people.young() ? '' : sideTabs(isFriends)}${spanTabs()}<ol tabindex="-1" ${letters ? `style="--nc:${letters}"` : ''}>${html}</ol></div>`,
    acts,
    wire: screen => {
      wireTabs(screen);
      wireList(screen);
    },
  };
};

/* ---------- what a tap does ---------- */
function wireTabs(screen) {
  onEach(screen, '[data-side]', button => {
    choice.friendsOnce = null;
    E.S.acct.side = button.dataset.side === '0' ? 'friends' : 'all';
    E.save();
    showOther(screen);
  });
  onEach(screen, '[data-span]', button => {
    choice.span = button.dataset.span;
    showOther(screen);
  });
}
/** Puts life into the list that is on the page, and fetches it anew. */
function wireList(screen) {
  const { span, friendsOnce } = choice;
  nowShows('table', span, friendsOnce == null ? undefined : friendsOnce ? 'friends' : 'all'); // not the list a button promised before
  const ol = screen.querySelector('ol');
  ol.onscroll = () => {
    choice.scrolled = ol.scrollTop;
  };
  if (choice.scrolled) ol.scrollTop = choice.scrolled;
  ol.onclick = event => tapRow(screen, event);
  wireShare(screen);
  const isLast = expectNew();
  if (isFriendsForGuest()) return;
  // asking takes a moment, and the tap comes first
  afterPaint(() => {
    if (isLast() && isHere()) load(screen);
  });
}
function tapRow(screen, event) {
  const button = event.target.closest('[data-n],[data-how],[data-last],[data-page]');
  if (!button) return;
  feel('light', 1);
  const { n: name, page, last } = button.dataset;
  if (page) turnPage(screen, button);
  else if (name != null) openPlayer(name, () => openScreen('table'));
  else if (last != null) pressButton(button, openLastWeek);
  else openScreen('how');
}
/** Another list on the same screen. In place, because go() would ignore the next tap for a moment, and somebody who looks around taps quickly. */
function showOther(screen) {
  feel('selection');
  const ol = screen.querySelector('ol');
  if (choice.scrolled) ol.scrollTop = 0;
  startAtTop();
  takeFromHome();
  const now = contents();
  screen
    .querySelectorAll('[data-side]')
    .forEach(button => button.setAttribute('aria-pressed', (button.dataset.side === '0') === now.isFriends));
  screen
    .querySelectorAll('[data-span]')
    .forEach(button => button.setAttribute('aria-pressed', button.dataset.span === choice.span));
  screen.style.setProperty('--ink', inkColor(now.ink));
  colorAround(now.ink);
  screen.classList.toggle('pals', now.isFriends);
  ol.style.setProperty('--nc', now.letters || 1);
  ol.innerHTML = now.html;
  screen.querySelector('.slab b').innerHTML = now.title;
  screen.querySelector('.slab i').innerHTML = now.note;
  swapButtons(screen, now.acts);
  fitScreen(screen, true);
  wireList(screen);
}
/** The page before or after, with the finger still on the arrow. */
function turnPage(screen, button) {
  if (button.getAttribute('aria-disabled') === 'true') return;
  const ol = screen.querySelector('ol'),
    way = button.dataset.page;
  choice.page += Number(way);
  stopFilling();
  const { html, letters } = drawRows(openAnswer());
  ol.innerHTML = html;
  setColumn(ol, letters);
  ol.scrollTop = 0;
  ol.querySelector(`[data-page="${way}"]`)?.focus({ preventScroll: true });
  fitNames(ol); // last: it changes rows, and the two before it want to know where everything is
}
/** Asks how last week ended, and shows it. */
async function openLastWeek() {
  const list = await people.standings('last', true);
  if (!isHere()) return;
  if (list.rows.some(hasScore)) openScreen('over', { ...list, me: myRow(list) });
  else toast('Nobody had anything last week.', 3500);
}
