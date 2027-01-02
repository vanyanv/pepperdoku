// Who can be raced: friends who are awake, friends who are asleep, and Pepper to practice with. A tab for each once there are friends.
import { $ } from '../../lib/dom.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { roomOnScreen, pageButtons, swipePages, pageInWords, turnPage as turnTo } from '../../ui/pages.js';
import { pepperInPose, headAddress } from '../../parts/pepper-pictures.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { scaled } from '../../ui/text-size.js';
import { onResize } from '../../ui/window-size.js';
import { onShow } from '../../ui/show-screen.js';
import { onTabs, tabRow } from '../../ui/tabs.js';
import { makeRoomForNote } from '../../ui/text-fit.js';
import { toast } from '../../ui/toast.js';
import { canCompete, isOpen, signUpButton } from '../../parts/mode-pieces.js';
import { duelState } from './duel-state.js';
import { canRace, isFree, outfitOf, recordInWords, timeToGo, wantedToday } from './duel-words.js';
import { BOTS } from './practice-race.js';
import { showReady } from './race-start.js';
import { addFriend, hasNoFriends, setCalm, showMore, showRules } from './rivals-sheets.js';
import { endedRuns, tellEndedRuns } from './run-news.js';
import { leaveRivals } from './way-back.js';

const isSheetOpen = () => !$('#sheet').hidden;

/* ---------- who is there ---------- */
const practicePeppers = () => BOTS.map(bot => ({ ...bot, awake: true, bot: true }));
const everyone = () => {
  const friends = (canCompete() && duelState.friendList?.friends) || [];
  return [...[...friends].sort((a, b) => b.awake - a.awake), ...practicePeppers()];
};

/** Awake, or there is something to tell or to do about them. */
const isUp = friend =>
  !friend.bot &&
  (friend.awake ||
    friend.theirs ||
    friend.racing ||
    friend.busy ||
    endedRuns.has(friend.id) ||
    (wantedToday(friend) && canRace(friend)));

/** What needs the player comes first: a run to beat, then one that has ended, then somebody who wanted to race. Who is in a race comes last. */
function urgency(friend) {
  if (friend.theirs) return 0;
  if (endedRuns.has(friend.id)) return 1;
  if (friend.busy) return 4;
  return wantedToday(friend) ? 2 : 3;
}

/** The tabs: [{ name, ink, count, rows }]. Without friends there is only practice. */
function makeTabs() {
  const all = everyone(),
    up = all.filter(isUp).sort((a, b) => urgency(a) - urgency(b)),
    asleep = all.filter(friend => !friend.bot && !isUp(friend)).sort((a, b) => canRace(b) - canRace(a)),
    practice = { name: 'Practice', ink: 'tomato', count: null, rows: all.filter(friend => friend.bot) };
  if (!up.length && !asleep.length) return [practice];
  return [
    { name: 'Now', ink: 'marigold', count: up.length, rows: up },
    { name: 'Asleep', ink: 'ash', count: asleep.length, rows: asleep },
    practice,
  ];
}

/* ---------- what the page shows ---------- */
/** What a friend's row says under the name. */
function rowWords(friend) {
  const ended = endedRuns.get(friend.id);
  if (ended) return ended;
  if (friend.theirs) return `Left you a race. ${timeToGo(friend.theirs.left)}.`;
  if (friend.racing) return 'Racing now. You’re next.';
  if (friend.busy) return 'In a race right now.';
  if (wantedToday(friend) && canRace(friend)) return 'Wanted to race you.';
  if (friend.awake) return recordInWords(friend).trim();
  return friend.mine ? `Your run waits. ${timeToGo(friend.mine)}.` : `Asleep.${recordInWords(friend)}`;
}

function rowHtml(friend) {
  const { bot } = friend,
    cls = `line ${bot || isUp(friend) ? 'up' : 'off'}${bot ? ' bot' : ''}`,
    button = canRace(friend) ? `<span class="tag">${bot ? 'Practice' : 'Race'}</span>` : '';
  return `<button class="${cls}" data-id="${escapeHtml(friend.id)}"><img src="${headAddress(outfitOf(friend))}" alt=""><span>${escapeHtml(friend.name)}<small>${bot ? friend.note : rowWords(friend)}</small></span>${button}</button>`;
}

let pickedTab = null, // until a tap says otherwise, the first tab with somebody in it opens by itself
  firstRow = 0, // of the rows in this tab, where the page begins
  rowsThatFit = 0;
onShow(id => {
  if (id !== 'home') return;
  pickedTab = null;
  firstRow = 0;
});

function openTab(tabs) {
  if (tabs.length < 2) return 0;
  return pickedTab ?? (tabs[0].rows.length ? 0 : 1);
}
const tabsHeight = tabs => (tabs.length > 1 ? 40 + scaled(16) : 0);
const countRowsThatFit = tabs => Math.max(1, Math.floor(roomOnScreen(tabsHeight(tabs))[1] / scaled(98)));

function emptyHtml() {
  let words = 'Nobody else is asleep.';
  if (pickedTab === 0)
    words = `Nobody is awake right now.${everyone().some(friend => !friend.bot && canRace(friend)) ? ' You can race them asleep, too.' : ''}`;
  return `<p class="pg-says">${words}</p>`;
}
const heroHtml = pose =>
  `<div class="hero"><span class="fit"><span>1v1</span></span>${pepperInPose(pose, 112, 0, 50)}</div>`;

/** The tab with Pepper alone, for somebody who has friends, too. */
const isPracticeOpen = tabs => canCompete() && tabs.length > 1 && tabs[openTab(tabs)].name === 'Practice';

/** The page as it has to be now: its tabs, which of them is open, which page of it, and the html. */
function layOut() {
  const tabs = makeTabs(),
    open = openTab(tabs),
    { ink, rows } = tabs[open],
    perPage = countRowsThatFit(tabs),
    pages = Math.max(1, Math.ceil(rows.length / perPage)),
    page = Math.min(pages - 1, Math.floor(firstRow / perPage)),
    onPage = rows.slice(page * perPage, (page + 1) * perPage);
  rowsThatFit = perPage;
  const tabsHtml =
      tabs.length > 1
        ? tabRow(
            tabs.map(tab => [tab.name, tab.ink, tab.count]),
            open,
            'Friends',
          )
        : '',
    hero = pages < 2 ? heroHtml(open === 1 && rows.length ? 'curl' : 'run') : '',
    html = `${tabsHtml}<div class="pg-box"><div class="pg rival" style="--c:${inkColor(ink)};--r:${perPage}">${hero}${onPage.map(rowHtml).join('') || emptyHtml()}</div></div>`;
  return {
    open,
    page,
    pages,
    perPage,
    html,
    isPracticeTab: isPracticeOpen(tabs),
    key: html + page + pages + !!duelState.friendList?.calm, // tells whether anything is different
  };
}

/** What the friends can be raced for right now, in words that are true for all of them. */
function friendsNote(friends) {
  const free = friends.filter(canRace),
    isAnyBusy = friends.some(friend => friend.busy || friend.racing);
  if (!free.length) return isAnyBusy ? 'Nobody is free right now.' : 'Your run is in. Now it’s their turn.';
  if (free.length < friends.length) return 'Race whoever has a Race button.';
  return friends.some(isFree) ? 'Awake or asleep, everyone can race.' : 'All asleep. Race now, their turn comes later.';
}

/** What Pepper says in the slab. */
function noteWords(isPracticeTab) {
  const list = duelState.friendList;
  if (isPracticeTab) return 'Same board for both. The first to win two rounds wins.';
  if (!people.api) return 'Race against Pepper. She has three speeds.';
  if (!people.on())
    return people.young()
      ? 'Race against Pepper. Friends come later.'
      : 'Race against Pepper, or sign up to race friends.';
  if (!list) return 'Looking who is awake…';
  if (list.calm) return 'You said no 1v1s today, so you look asleep.';
  const waiting = list.friends.find(friend => friend.theirs);
  if (waiting) return `${escapeHtml(waiting.name)} raced while you were away.`;
  return list.friends.length ? friendsNote(list.friends) : 'Add a friend first, or practice with Pepper.';
}

/** Changes those words, and keeps the page number behind them. */
export function showNote(words) {
  const line = $('#rivals .slab i'),
    text = words + (line?.textContent.match(/ Page \d+ of \d+\.$/)?.[0] || '');
  if (!line || line.textContent === text) return;
  line.innerHTML = text;
  makeRoomForNote($('#rivals'));
}

/* ---------- keeping it up to date ---------- */
let wantedName = '', // somebody to open as soon as the list is there
  shownKey = '';

/** Draws the page again, and leaves the keyboard where it was. */
function redraw() {
  const focused = document.activeElement,
    id = focused?.dataset?.id,
    wasTab = focused?.matches?.('[role=tab]');
  openScreen('rivals', wantedName);
  const again = id ? $(`#rivals [data-id="${CSS.escape(id)}"]`) : wasTab ? $('#rivals [aria-selected=true]') : null;
  again?.focus({ preventScroll: true });
}

/** The list has changed, or was looked at again. While a question is open nothing moves under it: the next look does it. */
export function refreshRivals() {
  if (!isOpen('rivals')) return;
  const list = duelState.friendList;
  showNote(noteWords(isPracticeOpen(makeTabs()))); // first, because longer words leave less room for rows
  if (layOut().key !== shownKey && !isSheetOpen()) {
    redraw();
    return;
  }
  if (wantedName && list) {
    const friend = list.friends.find(friend => friend.name === wantedName);
    wantedName = '';
    if (friend) pick(friend);
  }
  if (list?.news?.length) tellEndedRuns(refreshRivals);
}

/** A tap on a row. */
function pick(friend) {
  if (canRace(friend)) {
    showReady(friend);
    return;
  }
  let why = `Your run is waiting for ${friend.name}. ${timeToGo(friend.mine)}.`;
  if (friend.racing) why = `${friend.name} is on the board right now. You’re next.`;
  else if (friend.busy) why = `${friend.name} is in a race right now. Try again in a few minutes.`;
  toast(why, 4000);
}

/* ---------- the screen ---------- */
/** The buttons below, without the arrows. */
function rivalsButtons() {
  const practice = ['Practice', () => pick(practicePeppers()[0]), 'go'],
    isCalm = () => !!duelState.friendList?.calm,
    more = [isCalm() ? 'Wake me up' : 'More', () => (isCalm() ? changeCalm() : showMore(changeCalm))],
    last = people.api ? [more] : [];
  if (canCompete())
    return [hasNoFriends() ? ['Add a friend', addFriend, 'go'] : ['Leaderboard', () => openScreen('table')], ...last];
  const second = people.api && !people.young() ? signUpButton('rivals') : ['How it works', showRules];
  return [practice, second, ...last];
}
const changeCalm = () => setCalm(!duelState.friendList?.calm, refreshRivals);

// name: a friend to open at once
VIEW.rivals = name => {
  wantedName = name || '';
  const layout = layOut(),
    { open, page, pages, isPracticeTab } = layout;
  shownKey = layout.key;
  const turnPage = to => {
    firstRow = to * layout.perPage;
    openScreen('rivals', wantedName);
  };
  const pickTab = tab => {
    pickedTab = tab;
    firstRow = 0;
    openScreen('rivals', wantedName);
  };
  return {
    ink: 'tomato',
    cls: 'sign snug',
    title: canCompete() && !isPracticeTab ? 'Race a friend' : 'Race Pepper',
    note: noteWords(isPracticeTab) + pageInWords(page, pages),
    start: leaveRivals,
    body: layout.html,
    acts: pageButtons(page, pages, turnPage, ...rivalsButtons()),
    wire: screen => {
      onTabs(screen, tab => turnTo(() => pickTab(tab), tab > open ? 1 : -1));
      swipePages(screen, page, pages, turnPage);
      onEach(screen, '[data-id]', button => {
        const friend = everyone().find(friend => friend.id === button.dataset.id);
        feel('light', 1);
        if (friend) pick(friend);
      });
      const list = canCompete() && duelState.friendList;
      if (list && (wantedName || list.news?.length)) refreshRivals();
    },
  };
};
onResize(() => {
  if (isOpen('rivals') && !isSheetOpen() && countRowsThatFit(makeTabs()) !== rowsThatFit)
    openScreen('rivals', wantedName);
});
