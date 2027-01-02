// Your own page.
import { ALBUM } from '../../data/numbered-places.js';
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { openPlayer, outfitOrPlain } from '../../parts/open-player.js';
import { TITLES } from '../../rules/ranks.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { pepperInPose, pepperInOutfit } from '../../parts/pepper-pictures.js';
import { wirePaws } from './paw-calendar.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { wireTabPanels, tabPanels } from '../../ui/tabs.js';
import { join } from '../../parts/join.js';
import { settled } from '../../ui/settled.js';
import { remark } from './how-you-find-her.js';
import { napsInWords, recordsSection, shelfSection, titleSection, weeksSection } from './my-page-sections.js';
import { racesSection } from './my-races.js';
import { ownPlayer } from './own-player.js';
import {
  DAYS_INK,
  FRIENDS_INK,
  hero,
  longTitleClass,
  notYet,
  onward,
  playerFacts,
  quip,
  section,
} from './page-pieces.js';

const ASK_AGAIN_AFTER = 20000; // milliseconds between two questions to the server about the same page

const hasNotPlayed = player => !player.levels && !Object.keys(E.S.daily).length;
const canSignUp = () => people.api && !people.young();

/** What the buttons with data-k do. again: opens this page. */
const waysOn = again => ({
  paws: () => openScreen('paws', null, again),
  records: () => openScreen('records', null, again),
  stats: () => openScreen('stats', null, again),
  sees: () => openScreen('sees', again),
  asks: () => openScreen('asks', 'asks', again),
  friends: () => openScreen('asks', 'friends', again),
  album: () => openScreen('album'),
  shelf: () => openScreen('album', ALBUM.forShelf),
  wardrobe: () => openScreen('wardrobe'),
  rivals: () => openScreen('rivals'),
  account: () => openScreen('account'),
  join: () => join(again, again),
  daily: () => E.playDaily(),
  play: () => E.play(0),
});
function wireButtons(page, again) {
  const ways = waysOn(again);
  wireTabPanels(page);
  wirePaws(page);
  const shelf = [...page.querySelectorAll('[data-c]')].map(button => button.dataset.c);
  onEach(page, '[data-c]', button => openScreen('one', button.dataset.c, again, shelf));
  onEach(page, '[data-k]', button => {
    feel('light', 1);
    ways[button.dataset.k]();
  });
  onEach(page, '[data-n]', button => {
    feel('light', 1);
    openPlayer(button.dataset.n, again);
  });
}

/** For somebody who has not found her even once. */
function firstPage(player, back, again) {
  const pepper = player.wear === 'none' ? pepperInPose('box', 66, -2) : pepperInOutfit(outfitOrPlain(player.wear).id),
    firsts = [
      notYet('play', 'Your first perfect board', 'No mistake, no hint. Ten make you a Nap Spotter.'),
      notYet('daily', 'Your first Daily', 'One new puzzle every day, with a clock.'),
      notYet('album', 'Your first cards', 'Puzzles pay treats, and treats buy packs.'),
    ];
  return {
    ink: 'sky',
    cls: 'player long',
    title: TITLES[0].name,
    back,
    note: 'Find her once and this page starts to fill.',
    body: `<div class="page"><div class="hero pose"><span class="fit"><span>Hello!</span></span>${pepper}</div><div class="pf-cols">${section('paper', 'Your first title', `<div class="pf-nones">${firsts.join('')}</div>`, `1 of ${TITLES.length}`)}</div></div>`,
    acts: [
      ['Play level 1', () => E.play(0), 'go'],
      ['Outfits', () => openScreen('wardrobe')],
      ...(!player.on && canSignUp() ? [['Sign up', () => join(again, again)]] : []),
    ],
    wire: page => wireButtons(page, again),
  };
}

/** What is about the page itself: who sees it, and the account. */
function pageButtons(player) {
  const whoSees = isSignedIn() ? onward('sees', 'Who sees what') : '';
  if (player.on) return whoSees + onward('account', 'Account');
  return whoSees + (canSignUp() ? onward('join', 'Sign up, so nothing gets lost') : '');
}
/** Who asks, and who they are, with their numbers. */
function friendsSection() {
  if (!people.on()) return '';
  const { asks, pals } = people.me(),
    ways =
      onward('asks', 'Requests', formatNumber(asks || 0)) + onward('friends', 'My friends', formatNumber(pals || 0));
  return section('paper', 'Friends', `<div class="pf-two">${ways}</div>`, '', 'rows pals');
}
function friendsTab(player) {
  const buttons = pageButtons(player);
  return `${friendsSection()}${racesSection()}${buttons ? section(FRIENDS_INK, 'Your page', `<div class="pf-two">${buttons}</div>`, '', 'rows') : ''}`;
}

let wasAskedLately = false;
/** Another device may have played on. */
function refreshAccount() {
  if (!people.on() || wasAskedLately) return;
  wasAskedLately = true;
  settled().then(() => people.refresh());
  setTimeout(() => {
    wasAskedLately = false;
  }, ASK_AGAIN_AFTER);
}

/** The view for go('who'). back: where its corner leads. */
export function myPage(back) {
  const player = ownPlayer(),
    again = () => openScreen('who', null, back);
  if (hasNotPlayed(player)) return firstPage(player, back, again);
  const outfit = outfitOrPlain(player.wear),
    isTodayDone = !!E.S.daily[E.dayKey()];
  return {
    ink: outfit.ink,
    cls: `player long${longTitleClass(player.title)}`,
    title: TITLES[player.title].name,
    back,
    note: isTodayDone ? 'Today’s puzzle is solved. On to the next level.' : 'Today’s puzzle is waiting for you.',
    body: tabPanels('me', [
      [
        'You',
        outfit.ink,
        `${hero(escapeHtml(player.name), outfit.id)}${playerFacts(player)}${titleSection(player)}${quip(remark(player.how), 'wide')}`,
      ],
      ['Days', DAYS_INK, `${weeksSection(player)}${player.naps ? quip(napsInWords(player.naps)) : ''}`],
      ['Records', 'pink', recordsSection()],
      ['Cards', 'paper', shelfSection(player)],
      ['Friends', FRIENDS_INK, friendsTab(player)],
    ]),
    acts: [
      isTodayDone
        ? [`Play level ${formatNumber(E.S.lvl + 1)}`, () => E.play(), 'go']
        : ['Play today’s', () => E.playDaily(), 'go'],
      ['Outfit', () => openScreen('wardrobe')],
      ['Share', () => openScreen('poster', again)],
    ],
    wire: page => {
      wireButtons(page, again);
      refreshAccount();
    },
  };
}
