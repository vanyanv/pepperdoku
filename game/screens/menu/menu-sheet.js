// The menu: four large tiles and a few quiet buttons, on a sheet over the home screen.
import { goSignUp } from '../../parts/go-sign-up.js';
import { albumThumb } from '../../art.js';
import { formatNumber, counted } from '../../lib/numbers.js';
import * as install from '../../parts/install-sheet.js';
import { petPepper } from '../../parts/pet-pepper.js';
import { people } from '../../state/account/account.js';
import { early } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { inkColor } from '../../ui/app-element.js';
import { closeSheet, openSheet } from '../../ui/sheet.js';
import { share } from '../../ui/share.js';
import { escapeHtml } from '../../lib/text.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { headAddress, poseAddress } from '../../parts/pepper-pictures.js';
import { CLOSE } from '../../ui/icons.js';
import { loadForPlayer } from '../../ui/screen-loader.js';

const NEWS_FROM = 12; // the same level as the dot on the menu button, see menu-button.js

const tile = ([id, ink, title, note, picture]) =>
  `<button class="tile" data-a="${id}" style="--c:${inkColor(ink)}"><b>${title}</b><small>${note}</small>${picture}</button>`;
const pose = (cls, name) => `<img class="${cls}" src="${poseAddress(name)}" alt="">`;
const quiet = ([id, title, note = '']) =>
  `<button class="btn" data-a="${id}"><span>${title}${note ? `<small>${note}</small>` : ''}</span></button>`;

function tiles() {
  const pictures = E.PICS.filter(([level]) => E.S.lvl >= level).length,
    streak = E.streak();
  return [
    [
      'levels',
      'tomato',
      'All levels',
      `${formatNumber(E.S.lvl)} solved`,
      `<img class="mh" src="${headAddress()}" alt="">`,
    ],
    [
      'month',
      'cobalt',
      'Daily calendar',
      streak ? `${counted(streak, 'day')} in a row` : 'Every daily puzzle',
      pose('mc', 'curl'),
    ],
    [
      'pictures',
      'sky',
      'Pictures',
      `${pictures} of ${E.PICS.length}`,
      pictures ? `<img class="mp" src="${albumThumb(pictures)}" alt="">` : pose('ms', 'sit'),
    ],
    ['who', 'marigold', 'Your profile', 'Your numbers', pose('mw', 'wave')],
  ];
}

function quietButtons(unread) {
  const canJoin = !people.on() && people.api && !people.young();
  return [
    ['how', 'How to play'],
    ['settings', 'Settings'],
    !early(NEWS_FROM) && ['news', 'News', unread ? `${counted(unread, 'letter')} to read` : ''],
    ['pet', 'Pet Pepper'],
    people.on() && ['account', 'Account', escapeHtml(people.me().name)],
    canJoin && ['join', 'Sign up', 'or log in'],
    !people.young() && ['tell', 'Share the game'],
    install.way() && ['put', 'Home screen', 'Add the game to it'],
  ].filter(Boolean);
}

/** unread: how many letters wait under News. The home screen counts them, for its dot. */
export function menu(unread = 0) {
  const leave = open => () => {
      closeSheet();
      open();
    },
    to = id => [id, leave(() => openScreen(id))];
  openSheet(
    `<div class="menu"><div class="mtop"><h2>Menu</h2><button class="x" data-a="close" aria-label="Close">${CLOSE}</button></div><div class="tiles">${tiles().map(tile).join('')}</div>
    <div class="quiets">${quietButtons(unread).map(quiet).join('')}</div></div>`,
    {
      ...Object.fromEntries(['news', 'levels', 'month', 'pictures', 'settings', 'account', 'who'].map(to)),
      how: () => loadForPlayer('play').then(board => board?.how(() => menu(unread))),
      join: leave(() => goSignUp()),
      tell: () => share('Find Pepper with me in PepperDoku.'),
      put: install.open,
      pet: leave(() => {
        goHome(0);
        petPepper();
      }),
      close: closeSheet,
    },
  );
}
