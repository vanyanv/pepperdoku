// The Friends page, with a tab each for who asks, whom this player has asked, and all friends from A to Z. One load of this file brings everything about friends along.
// Nicknames come from other players: they go through escapeHtml() or textContent, always.
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { news } from '../../state/account/friend-news.js';
import { E } from '../../state/game.js';
import { pressButton } from '../../ui/press-button.js';
import { notWaiting, openPlayer, wornBy } from '../../parts/open-player.js';
import { $ } from '../../lib/dom.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, goHome, openScreen } from '../../ui/open-screen.js';
import { roomOnScreen, pageButtons, swipePages, pageInWords, turnPage } from '../../ui/pages.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onEach } from '../../ui/buttons.js';
import { headAddress, pepperInOutfit } from '../../parts/pepper-pictures.js';
import { scaled } from '../../ui/text-size.js';
import { onResize } from '../../ui/window-size.js';
import { onShow } from '../../ui/show-screen.js';
import { onTabs, tabRow } from '../../ui/tabs.js';
import { toast } from '../../ui/toast.js';
import { feel } from '../../ui/touch-feel.js';
import { inviteFriend } from '../../parts/invite-friend.js';
import { join } from '../../parts/join.js';
import { settled } from '../../ui/settled.js';
import './ask-by-name.js';

export { arrive } from './friend-link.js';
export { watch } from './friend-watch.js';
export { inviteFriend } from '../../parts/invite-friend.js';

const INKS = ['marigold', 'cobalt', 'pink', 'leaf', 'tomato', 'sky', 'violet'], // one after another
  FRESH_MS = 15000, // a list that is younger isn't asked for again
  FRIENDS_POSTER = 5;

const isHere = () => currentScreen.id === 'asks',
  toPoster = () => goHome(FRIENDS_POSTER),
  again = () => openScreen('asks');
let pickedTab = null, // 'asks', 'sent' or 'friends'. Until it is known who asks there is none
  goBack, // where the corner leads, when that isn't the page before
  isBusy = false, // an answer is on its way, which draws the page itself
  drawn = '', // what the page says now
  first = 0, // the row the page begins with
  rowsDrawn = 0,
  askedAt = 0;
const namesSeen = new Set(); // the friends that were on the page since it was opened

/* ---------- when it changes by itself ---------- */
const wordsOf = view => view && [view.title, view.note, view.body, ...view.acts.map(act => act[0])].join('|');
/** The page anew, once it lies still, and only when it says something else: whoever is about to tap keeps what is under the finger. */
async function refresh() {
  await settled();
  if (!isHere() || isBusy) return;
  if (!isSignedIn() || wordsOf(VIEW.asks()) !== drawn) again();
}
E.on('people', () => {
  if (isHere() && !isBusy) refresh();
});
onShow(id => {
  if (id === 'asks') return;
  people.leavePage();
  if (namesSeen.size) news.seen([...namesSeen]);
  namesSeen.clear();
  if (id !== 'home' && id !== 'table') return;
  pickedTab = null;
  goBack = undefined;
  first = 0;
});
onResize(() => {
  if (isHere() && $('#sheet').hidden && rowsThatFit() !== rowsDrawn) again();
});

/* ---------- the rows ---------- */
/** How high the tabs are, the line below the rows, and a row. The same sizes as .halves, .line and .rq in the styles. */
const tabsHeight = () => 40 + scaled(16),
  lineHeight = () => Math.max(64, scaled(19) * 2.3 + 16),
  rowHeight = () => Math.max(74, scaled(62));
function rowsThatFit() {
  const [, height] = roomOnScreen(tabsHeight() + lineHeight());
  return Math.max(1, Math.floor(height / rowHeight()));
}
/** One player. The name opens their page. note: small, under the name. buttons: what else can be done */
function row(name, { ink = 'paper', wear, note = '', buttons = '', cls = '' }) {
  const html = escapeHtml(name),
    wide = /\S{11}/.test(name) && buttons ? ' wide' : '', // one long word
    face = `<img src="${headAddress(wornBy({ wear }))}" alt="">`;
  return `<div class="rq${wide}${cls}" style="--c:${inkColor(ink)}"><button class="name" data-n="${html}">${face}<b>${html}${note && ` <small>${note}</small>`}</b></button>${buttons}</div>`;
}
const rowButton = (key, name, words, spoken) =>
  `<button data-${key}="${escapeHtml(name)}" aria-label="${spoken} ${escapeHtml(name)}">${words}</button>`;
function askRow(name, i, known) {
  const wear = known.wears.get(name);
  if (known.refused.includes(name))
    return row(name, {
      wear,
      note: 'You said no',
      cls: ' off',
      buttons: rowButton('u', name, 'Undo', 'Undo the no to'),
    });
  const buttons = rowButton('y', name, 'Yes', 'Yes to') + rowButton('x', name, 'No', 'No thanks,');
  return row(name, { wear, ink: INKS[i % INKS.length], buttons });
}
const sentRow = (name, known) =>
  row(name, {
    cls: ' off',
    note: 'Waiting for an answer',
    buttons: known.canTakeBack ? rowButton('t', name, 'Take back', 'Take back what you asked') : '',
  });
const friendRow = ({ name, wear, levels }, i) =>
  row(name, {
    wear,
    ink: INKS[i % INKS.length],
    note: counted(levels || 0, 'level'),
    buttons: news.isFresh(name) ? '<i class="new">New</i>' : '',
  });
const lineRow = (key, words, note = '') =>
  `<button class="line" data-${key}><span>${words}</span><small>${note}</small></button>`;

/** The three tabs. known: from people.known(), or null while the list isn't here. */
function makeTabs(known) {
  const { asks = [], requests = [], sent = [], friends = [] } = known || {},
    hidden = people.hiddenNames().length,
    sorted = [...friends].sort((a, b) => a.name.localeCompare(b.name));
  return [
    {
      id: 'asks',
      name: 'Requests',
      ink: 'leaf',
      count: asks.length,
      rows: requests.map((name, i) => askRow(name, i, known)),
      title: asks.length ? counted(asks.length, 'request') : 'No requests',
      note: asks.length ? 'Say yes, and you’re friends.' : 'Nobody is waiting for you.',
      big: 'All done',
      line: lineRow('sees', 'Who can ask you', known?.shy ? 'People with your link' : 'Everyone'),
    },
    {
      id: 'sent',
      name: 'You asked',
      ink: 'sky',
      count: sent.length,
      rows: sent.map(name => sentRow(name, known)),
      title: 'You asked',
      note: sent.length ? 'They haven’t said yes yet.' : 'You aren’t waiting for anybody.',
      big: 'All quiet',
      line: '',
    },
    {
      id: 'friends',
      name: 'Friends',
      ink: 'marigold',
      count: friends.length,
      names: sorted.map(friend => friend.name),
      rows: sorted.map(friendRow),
      title: friends.length ? counted(friends.length, 'friend') : 'No friends yet',
      note: friends.length ? 'Tap a name to open their page.' : 'Ask somebody. When they say yes, they stand here.',
      big: 'Hi!',
      line: hidden ? lineRow('off', 'Hidden players', formatNumber(hidden)) : '',
    },
  ];
}

/* ---------- what a tap does ---------- */
/** Sends something that changes the list, and draws the page once. done(answer) says what came of it. */
const change = (button, send, done) =>
  pressButton(button, async () => {
    isBusy = true;
    try {
      await send();
    } finally {
      isBusy = false;
    }
    if (isHere()) again();
    done();
  });
const sayYes = (button, name) =>
  change(
    button,
    () => people.answer(name, true),
    () => toast(people.is(name) === 'friend' ? `${name} is your friend now.` : notWaiting(name)),
  );
/** A no goes out when the page is left: until then it can be undone. */
function sayNo(name, isNo) {
  feel('selection', 1);
  if (isNo) people.refuse(name);
  else people.takeNoBack(name);
  again();
}
const takeBack = (button, name) =>
  change(
    button,
    () => people.takeBack(name),
    () =>
      toast(
        people.is(name) === 'friend'
          ? `${name} had said yes already. You’re friends.`
          : 'Taken back. They aren’t told.',
      ),
  );
async function askServer(screen, isKnown) {
  if (isKnown && Date.now() - askedAt <= FRESH_MS) return;
  askedAt = Date.now();
  try {
    if (isKnown) await settled();
    await people.pals();
    if (!isKnown && isHere()) refresh();
  } catch (error) {
    if (isKnown || !isHere()) return;
    screen.querySelector('.slab i').textContent = people.why(error);
    screen.querySelector('.slab b').textContent = 'Not here yet';
  }
}

/* ---------- the page ---------- */
// tab: 'asks', 'sent' or 'friends'. Without one it is the requests when somebody waits, and the friends otherwise. back: where the corner leads, when that isn't the page before
VIEW.asks = (tab, back) => {
  if (back) goBack = back;
  if (tab) {
    pickedTab = tab;
    first = 0;
  }
  if (!isSignedIn()) {
    setTimeout(() => join(again, goBack || toPoster));
    return null;
  }
  const known = people.known();
  if (known) pickedTab ??= known.asks.length ? 'asks' : 'friends';
  const tabs = makeTabs(known),
    open = Math.max(
      0,
      tabs.findIndex(tab => tab.id === pickedTab),
    ),
    { ink, rows, names, title, note, big, line } = tabs[open],
    perPage = rowsThatFit(),
    pages = Math.max(1, Math.ceil(rows.length / perPage)),
    page = Math.min(pages - 1, Math.floor(first / perPage)),
    from = page * perPage,
    turnTo = to => {
      first = to * perPage;
      again();
    };
  rowsDrawn = perPage;
  const hero = rows.length
      ? ''
      : `<div class="hero"><span class="fit"><span>${known ? big : 'Hm…'}</span></span>${pepperInOutfit()}</div>`,
    tabsHtml = tabRow(
      tabs.map(tab => [tab.name, tab.ink, known ? tab.count : null]),
      open,
      'Friends',
    );
  const view = {
    ink,
    cls: 'sign snug',
    title: known ? title : 'One moment…',
    note: known ? note + pageInWords(page, pages) : 'Looking who your friends are.',
    back: goBack,
    start: toPoster,
    body: `${tabsHtml}<div class="pg-box"><div class="pg rqs" style="--c:${inkColor(ink)};--r:${perPage}">${hero}${rows.slice(from, from + perPage).join('')}</div>${line}</div>`,
    acts: pageButtons(page, pages, turnTo, ['Add a friend', inviteFriend, 'go']),
    wire: screen => {
      drawn = wordsOf(view);
      for (const name of names?.slice(from, from + perPage) || []) namesSeen.add(name);
      onTabs(screen, i => turnPage(() => openScreen('asks', tabs[i].id), i > open ? 1 : -1));
      onEach(screen, '[data-n]', button => openPlayer(button.dataset.n, again));
      onEach(screen, '[data-y]', button => sayYes(button, button.dataset.y));
      onEach(screen, '[data-x]', button => sayNo(button.dataset.x, true));
      onEach(screen, '[data-u]', button => sayNo(button.dataset.u, false));
      onEach(screen, '[data-t]', button => takeBack(button, button.dataset.t));
      onEach(screen, '[data-off]', () => openScreen('hidden', again));
      onEach(screen, '[data-sees]', () => openScreen('sees', again));
      swipePages(screen, page, pages, turnTo);
      askServer(screen, !!known);
    },
  };
  return view;
};
