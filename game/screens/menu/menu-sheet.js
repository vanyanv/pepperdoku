// The menu: four large tiles and a few quiet buttons, on a sheet over the home screen.
import { albumThumb } from '../../art.js';
import { formatNumber } from '../../lib/numbers.js';
import * as install from '../../parts/install-sheet.js';
import { petPepper } from '../../parts/pet-pepper.js';
import { people } from '../../state/account/account.js';
import { early } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
const { INK, closeSheet, esc, go, headOf, home, poseOf, sheet, some } = ui;

const NEWS_FROM = 12; // the same level as the dot on the menu button, see menu-button.js

const tile = ([id, ink, title, note, picture]) =>
  `<button class="tile" data-a="${id}" style="--c:${INK(ink)}"><b>${title}</b><small>${note}</small>${picture}</button>`;
const pose = (cls, name) => `<img class="${cls}" src="${poseOf(name)}" alt="">`;
const quiet = ([id, title, note = '']) =>
  `<button class="btn" data-a="${id}"><span>${title}${note ? `<small>${note}</small>` : ''}</span></button>`;

function tiles() {
  const pictures = E.PICS.filter(([level]) => E.S.lvl >= level).length,
    streak = E.streak();
  return [
    ['levels', 'tomato', 'All levels', `${formatNumber(E.S.lvl)} solved`, `<img class="mh" src="${headOf()}" alt="">`],
    [
      'month',
      'cobalt',
      'Daily calendar',
      streak ? `${some(streak, 'day')} in a row` : 'Every daily puzzle',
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
    !early(NEWS_FROM) && ['news', 'News', unread ? `${some(unread, 'letter')} to read` : ''],
    ['pet', 'Pet Pepper'],
    people.on() && ['account', 'Account', esc(people.me().name)],
    canJoin && ['join', 'Sign up', 'or log in'],
    install.way() && ['put', 'Home screen', 'Add the game to it'],
  ].filter(Boolean);
}

/** unread: how many letters wait under News. The home screen counts them, for its dot. */
export function menu(unread = 0) {
  const leave = open => () => {
      closeSheet();
      open();
    },
    to = id => [id, leave(() => go(id))];
  sheet(
    `<div class="menu"><div class="mtop"><h2>Menu</h2><button class="x" data-a="close" aria-label="Close">${ui.CLOSE}</button></div><div class="tiles">${tiles().map(tile).join('')}</div>
    <div class="quiets">${quietButtons(unread).map(quiet).join('')}</div></div>`,
    {
      ...Object.fromEntries(['news', 'levels', 'month', 'pictures', 'settings', 'account', 'who'].map(to)),
      how: () => ui.need('play').then(board => board?.how(() => menu(unread))),
      join: leave(() =>
        ui.need('signin').then(signIn =>
          signIn?.join(
            () => home(),
            () => home(),
          ),
        ),
      ),
      put: install.open,
      pet: leave(() => {
        home(0);
        petPepper();
      }),
      close: closeSheet,
    },
  );
}
