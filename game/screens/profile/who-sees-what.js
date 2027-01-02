// What everybody, friends and nobody else gets to see of you. The words follow cardbook() in site/server/board.js, which decides it: change both.
import { isSignedIn, playerFromServer } from '../../parts/open-player.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { pressButton } from '../../ui/press-button.js';
import * as ui from '../../ui/screens.js';
import { join } from '../account/sign-in-steps.js';
import { NEXT, pageSwitch, section, setSwitch } from './page-pieces.js';

const { PAW, each, feel, go, tabbed, tabs, toast } = ui;

const isOpen = () => ui.cur.id === 'sees';
const listSection = (ink, title, items, more = '') =>
  section(
    ink,
    title,
    `<ul class="pf-list">${items.map(item => `<li>${PAW}<span>${item}</span></li>`).join('')}</ul>${more}`,
  );
const lookButton = (as, text) => `<button class="pf-more" data-as="${as}"><span>${text}</span>${NEXT}</button>`;

/** known: what the server said about your friends and your page, or nothing yet. */
function everyoneTab(known) {
  const list = listSection(
      'sky',
      'Everyone sees',
      [
        'Nickname, outfit and title',
        'Three favorite cards',
        'Levels solved',
        'On lists: place, perfect boards, points, Daily, Hardcore',
      ],
      lookButton('anybody', 'See it as anybody'),
    ),
    closedSwitch = pageSwitch(
      !!known?.closed,
      'Only friends can open my page',
      'Others only see you on the leaderboards.',
      `${known ? '' : 'aria-disabled="true"'} data-closed`,
    );
  return list + closedSwitch;
}
const friendsTab = () =>
  listSection(
    'marigold',
    'Friends also see',
    ['Best days in a row, best Rush', 'All your cards and outfits', 'When you’re awake', 'Your 1v1s with them'],
    lookButton('friend', 'See it as a friend'),
  );
const onlyYouTab = () =>
  listSection('paper', 'Only you see', [
    'Mistakes and hints on levels',
    'Your calendar',
    'Your days in a row right now',
    'Best times by size',
    'Your email',
  ]);

/** Your own page the way a friend or anybody else gets it, from the server. */
const lookAs = (button, as) =>
  pressButton(button, async () => {
    const player = playerFromServer(await people.book(E.S.me.name, as));
    if (isOpen()) go('who', { ...player, as }, () => go('sees'));
  });
const turnClosed = button =>
  pressButton(button, async () => {
    const isClosed = button.getAttribute('aria-checked') !== 'true';
    setSwitch(button, isClosed);
    feel('selection', 1);
    try {
      await people.setClosed(isClosed);
    } catch (error) {
      setSwitch(button, !isClosed);
      throw error;
    }
  });
/** The switch is off until the server has said how it stands. */
async function askHowItStands(page) {
  try {
    await people.pals();
  } catch (error) {
    if (isOpen()) toast(people.why(error), 4000);
    return;
  }
  const button = isOpen() && page.querySelector('[data-closed]');
  if (!button) return;
  setSwitch(button, !!people.known()?.closed);
  button.removeAttribute('aria-disabled');
}

/** The view for go('sees'). Only for players with an account: the others are asked to sign up. */
export function whoSeesWhat(back = () => go('who')) {
  if (!isSignedIn()) {
    setTimeout(() =>
      join(
        () => go('sees'),
        () => go('who'),
      ),
    );
    return null;
  }
  const known = people.known();
  return {
    ink: 'sky',
    cls: 'pf',
    title: 'Who sees what',
    back,
    note: 'You can change this any time.',
    body: tabs('sees', [
      ['Everyone', 'sky', everyoneTab(known)],
      ['Friends', 'marigold', friendsTab()],
      ['Only you', 'paper', onlyYouTab()],
    ]),
    acts: [['Done', back]],
    wire: page => {
      tabbed(page);
      each(page, '[data-as]', button => lookAs(button, button.dataset.as));
      each(page, '[data-closed]', turnClosed);
      if (!known) askHowItStands(page);
    },
  };
}
