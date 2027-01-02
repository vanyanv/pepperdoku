// Settings, in four tabs: how the game looks, the board, sound, help.
import { goSignUp } from '../../parts/go-sign-up.js';
import { planReminder } from '../../state/plan-reminder.js';
import { LOOKS } from '../../board/board-inks.js';
import { VIEW, openScreen, goHome, nowShows } from '../../ui/open-screen.js';
import { pepperInPose, pepperInOutfit } from '../../parts/pepper-pictures.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { onEach } from '../../ui/buttons.js';
import { escapeHtml } from '../../lib/text.js';
import { feel } from '../../ui/touch-feel.js';
import { toast } from '../../ui/toast.js';
import { applyTextSize } from '../../ui/text-size.js';
import { fitScreen, makeRoomForNote } from '../../ui/text-fit.js';
import { currentScreen } from '../../ui/current-screen.js';
import { applyCalm } from '../../ui/display-mode.js';
import { loadForPlayer } from '../../ui/screen-loader.js';
import { rememberTab, tabPanels, wireTabPanels } from '../../ui/tabs.js';
import { formatNumber } from '../../lib/numbers.js';
import { pageHero } from '../../parts/page-head.js';
import { native } from '../../platform/iphone.js';
import { audio } from '../../sound/game-sounds.js';
import { people } from '../../state/account/account.js';
import { center } from '../../state/game-center.js';
import { E } from '../../state/game.js';
import { setNight } from '../../ui/night-mode.js';
import { infoPage, openOutside } from './info-pages.js';
import { choiceStrip, markPicked, openRow, switchRow } from './setting-rows.js';
import { reportTrouble } from './trouble-report.js';

/* ---------- what can be set ---------- */
/** By tab: [field of the saved settings, words, more words]. */
const SWITCHES = {
  look: [
    ['large', 'Bigger text', 'Your phone’s own text size counts too'],
    ['calm', 'Less motion', 'Pepper and the screens hold still'],
  ],
  board: [
    ['clock', 'Show the timer'],
    ['only', 'Only the Pepper button places her', 'A double tap or a hold never guesses'],
  ],
  sound: [
    ['sound', 'Sounds'],
    ['music', 'Music'],
    ['buzz', 'Vibration', native.app ? '' : 'On phones that support it'],
  ],
};
const NIGHT = [
  ['off', 'Off'],
  ['on', 'On'],
  ['phone', 'Auto'],
];
/** What is crossed off by itself when she is found. */
const AROUND = [
    ['', 'Nothing'],
    ['near', 'Around her'],
    ['fill', 'All'],
  ],
  ABOUT_AROUND = {
    '': 'You cross off every square yourself.',
    near: 'When you find Pepper, the squares touching her are crossed off.',
    fill: 'When you find Pepper, her row, column and color are crossed off, too. Easier.',
  };
const REMINDER_HOURS = [
  [9, '9 am'],
  [13, '1 pm'],
  [19, '7 pm'],
];

const around = () => (E.S.set.fill ? 'fill' : E.S.set.near ? 'near' : '');
const boardStyle = () => (LOOKS.find(look => look[0] === E.S.set.look) || LOOKS[0])[1];
const centerWords = live => (live ? 'Open Game Center' : 'Sign in to Game Center');

/** After any switch: heard and seen at once. main.js hears `set`. */
function apply(name) {
  audio.setSound(E.S.set.sound);
  audio.setMusic(E.S.set.music);
  if (name === 'large') {
    applyTextSize();
    fitScreen();
    makeRoomForNote(currentScreen);
  }
  if (name === 'calm') applyCalm();
  E.emit('set', name);
}

/* ---------- the four tabs ---------- */
const switches = tab =>
  SWITCHES[tab].map(([name, title, small]) => switchRow(name, title, E.S.set[name], small)).join('');

const lookTab = () =>
  `${pageHero('My way', pepperInOutfit())}<div class="line two2"><span id="nightT">Night mode</span></div>${choiceStrip('night', NIGHT, E.S.set.night, 'role="radiogroup" aria-labelledby="nightT"')}${openRow('style', 'Board style', boardStyle())}${switches('look')}`;

const boardTab = () =>
  `${pageHero('Your move', pepperInPose('sit', 104, -20))}${switches('board')}
      <div class="line two2"><span id="aroundT">Cross off for me<small data-about role="status">${ABOUT_AROUND[around()]}</small></span></div>${choiceStrip('around', AROUND, around(), 'role="radiogroup" aria-labelledby="aroundT"')}`;

const reminder = () =>
  switchRow('nap', 'Daily puzzle reminder', E.S.set.nap, 'Once a day, unless you’ve found her already') +
  choiceStrip(
    'v',
    REMINDER_HOURS,
    E.S.set.napAt,
    `data-at role="radiogroup" aria-label="When to remind you" ${E.S.set.nap ? '' : 'hidden'}`,
  );
const soundTab = () =>
  `${pageHero('Shhh', pepperInPose('shy', 86, -16))}${switches('sound')}
      ${native.app ? reminder() : ''}`;

function helpTab() {
  const isOn = people.on(),
    mayJoin = people.api && !people.young(),
    hidden = people.hiddenNames().length;
  return [
    pageHero('Ask me', pepperInPose('mail', 112, -34, 64)),
    openRow('how', 'How to play'),
    native.app && openRow('center', centerWords(center.live)),
    openRow('news', 'What’s new'),
    '\n      ',
    mayJoin && openRow('trouble', 'Something’s wrong?', '', 'Tell the people who make this'),
    isOn
      ? openRow('account', 'Account', escapeHtml(people.me().name))
      : mayJoin && openRow('join', 'Sign up or log in'),
    hidden && openRow('hidden', 'Hidden players', formatNumber(hidden)),
    openRow('privacy', 'Privacy'),
    people.api && infoPage('/support', 'Help and questions'),
    '\n      ',
    !isOn && openRow('erase', 'Erase my progress'),
    `<p class="fine">PepperDoku ${E.VERSION}</p>`,
  ]
    .filter(Boolean)
    .join('');
}

/* ---------- what the rows do ---------- */
const withBoard = use => loadForPlayer('play').then(board => board && use(board)); // the board's styles and rules live with the board

const pickStyle = screen =>
  withBoard(board =>
    board.styles(() => {
      closeSheet();
      if (screen.isConnected && currentScreen === screen)
        screen.querySelector('[data-k=style]').lastElementChild.textContent = boardStyle();
    }),
  );
async function openCenter(button) {
  const { live, text } = await center.open();
  button.firstElementChild.textContent = centerWords(live);
  if (text) toast(text, 5000);
}
/** iOS asks for permission the first time it is switched on, and never before. */
async function switchReminder(screen, button) {
  const wanted = button.getAttribute('aria-checked') !== 'true';
  button.setAttribute('aria-checked', wanted);
  const isOn = wanted && (await native.mayRemind());
  if (button.getAttribute('aria-checked') !== String(wanted)) return; // switched back while iOS was asking
  E.S.set.nap = isOn;
  E.saveNow();
  button.setAttribute('aria-checked', isOn);
  screen.querySelector('[data-at]').hidden = !isOn;
  planReminder();
  if (wanted && !isOn)
    toast('Notifications are off for PepperDoku. You can allow them in your iPhone’s Settings.', 5000);
}
function askToErase() {
  openSheet(
    `<h2 class="ask2">Erase everything?</h2><p>Your levels, streak, cards and outfits on this device go for good. Nobody can bring them back, not even Pepper.</p>${sheetRow('y', 'Erase it all', '', 'sure')}${sheetRow('n', 'Keep it', '', 'quiet')}`,
    {
      y: () => {
        closeSheet();
        E.erase();
        goHome(0);
        toast('All fresh. Level 1 is waiting.');
      },
      n: closeSheet,
    },
  );
}

/* ---------- the page ---------- */
function wireRows(screen) {
  const open = {
    style: () => pickStyle(screen),
    how: () => withBoard(board => board.how(closeSheet)),
    news: () => openScreen('news'),
    account: () => openScreen('account'),
    join: () => goSignUp(),
    hidden: () => openScreen('hidden'),
    privacy: () => openScreen('privacy'),
    trouble: reportTrouble,
    erase: askToErase,
    center: openCenter,
    nap: button => switchReminder(screen, button),
  };
  onEach(screen, '[data-k]', button => {
    const name = button.dataset.k,
      set = E.S.set;
    feel('selection', 1);
    if (open[name]) return open[name](button);
    set[name] = !set[name];
    if (name === 'music') set.offered = true;
    button.setAttribute('aria-checked', set[name]);
    E.save();
    apply(name);
  });
}
/** change(value) puts the pick into the save. after(value): what follows from it. */
function wireChoice(screen, name, change, after) {
  onEach(screen, `[data-${name}]`, button => {
    const value = button.dataset[name];
    change(value);
    E.save();
    feel('selection', 1);
    markPicked(screen, name, button);
    after(value);
  });
}
function wireChoices(screen) {
  const keep = (name, value) => {
    E.S.set[name] = value;
  };
  wireChoice(
    screen,
    'night',
    value => keep('night', value),
    value => {
      setNight(value);
      people.changed();
    },
  );
  wireChoice(screen, 'v', value => keep('napAt', +value), planReminder);
  wireChoice(
    screen,
    'around',
    value => {
      keep('near', value !== '');
      keep('fill', value === 'fill');
      keep('picked', true);
    },
    value => {
      people.changed();
      screen.querySelector('[data-about]').textContent = ABOUT_AROUND[value];
    },
  );
}

/** tab: 0 how it looks, 1 the board, 2 sound, 3 help. Without it, the one that was open. */
VIEW.settings = (back, tab) => {
  if (tab != null) rememberTab('set', tab);
  return {
    ink: 'leaf',
    cls: 'snug',
    title: 'Settings',
    note: 'Free to play. No ads.',
    back,
    body: tabPanels('set', [
      ['Look', 'leaf', lookTab()],
      ['Board', 'leaf', boardTab()],
      ['Sound', 'leaf', soundTab()],
      ['Help', 'leaf', helpTab()],
    ]),
    wire: screen => {
      nowShows('settings', back); // who comes back from a page opened here finds the tab they left
      wireTabPanels(screen);
      wireRows(screen);
      wireChoices(screen);
      openOutside(screen);
    },
  };
};
