// What everybody, friends and nobody else gets to see of you. The words follow cardbook() in site/server/players/player-page.js, which decides it: change both.
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { playerFromServer } from '../../parts/open-player.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { pressButton } from '../../ui/press-button.js';
import { PAW } from '../../ui/icons.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { wireTabPanels, tabPanels } from '../../ui/tabs.js';
import { toast } from '../../ui/toast.js';
import { currentScreen } from '../../ui/current-screen.js';
import { join } from '../../parts/join.js';
import { NEXT, pageSwitch, section, setSwitch } from './page-pieces.js';

const isOpen = () => currentScreen.id === 'sees';
const listSection = (ink, title, items, more = '') =>
  section(
    ink,
    title,
    `<ul class="pf-list">${items.map(item => `<li>${PAW}<span>${item}</span></li>`).join('')}</ul>${more}`,
  );
const lookButton = (as, text) => `<button class="pf-more" data-as="${as}"><span>${text}</span>${NEXT}</button>`;

/** known: what the server said about your friends and your page, or nothing yet. */
function everyoneTab(known) {
  const off = known ? '' : 'aria-disabled="true"',
    list = listSection(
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
      `${off} data-closed`,
    ),
    shySwitch = pageSwitch(
      !!known?.shy,
      'Only people with my link can ask',
      'Nobody else can ask to be your friend.',
      `${off} data-shy`,
    );
  return list + closedSwitch + shySwitch;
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
const lookAs = (button, as, again) =>
  pressButton(button, async () => {
    const player = playerFromServer(await people.book(E.S.me.name, as));
    if (isOpen()) openScreen('who', { ...player, as }, again);
  });
/** The two switches. save(isOn) tells the server. */
const turn = (button, save) =>
  pressButton(button, async () => {
    const isOn = button.getAttribute('aria-checked') !== 'true';
    setSwitch(button, isOn);
    feel('selection', 1);
    try {
      await save(isOn);
    } catch (error) {
      setSwitch(button, !isOn);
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
  const known = people.known();
  if (!isOpen() || !known) return;
  for (const name of ['closed', 'shy']) {
    const button = page.querySelector(`[data-${name}]`);
    setSwitch(button, known[name]);
    button.removeAttribute('aria-disabled');
  }
}

/** The view for go('sees'). Only for players with an account: the others are asked to sign up. */
export function whoSeesWhat(back = () => openScreen('who')) {
  if (!isSignedIn()) {
    setTimeout(() => join(() => openScreen('sees', back), back));
    return null;
  }
  const known = people.known();
  return {
    ink: 'sky',
    cls: 'pf',
    title: 'Who sees what',
    back,
    note: 'You can change this any time.',
    body: tabPanels('sees', [
      ['Everyone', 'sky', everyoneTab(known)],
      ['Friends', 'marigold', friendsTab()],
      ['Only you', 'paper', onlyYouTab()],
    ]),
    acts: [['Done', back]],
    wire: page => {
      wireTabPanels(page);
      onEach(page, '[data-as]', button => lookAs(button, button.dataset.as, () => openScreen('sees', back)));
      onEach(page, '[data-closed]', button => turn(button, people.setClosed));
      onEach(page, '[data-shy]', button => turn(button, people.setShy));
      if (!known) askHowItStands(page);
    },
  };
}
