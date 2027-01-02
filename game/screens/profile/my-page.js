// Your own page.
import { formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { isSignedIn, openPlayer, outfitOrPlain } from '../../parts/open-player.js';
import { TITLES } from '../../rules/ranks.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { join, settled } from '../account/sign-in-steps.js';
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

const { cat, each, feel, go, pep, tabbed, tabs } = ui;
const ASK_AGAIN_AFTER = 20000; // milliseconds between two questions to the server about the same page

const hasNotPlayed = player => !player.levels && !Object.keys(E.S.daily).length;
const canSignUp = () => people.api && !people.young();

/** What the buttons with data-k do. again: opens this page. */
const waysOn = again => ({
  paws: () => go('paws', null, again),
  records: () => go('records', null, again),
  stats: () => go('stats', null, again),
  sees: () => go('sees', again),
  album: () => go('album'),
  wardrobe: () => go('wardrobe'),
  rivals: () => go('rivals'),
  account: () => go('account'),
  join: () => join(again, again),
  daily: () => E.playDaily(),
  play: () => E.play(0),
});
function wireButtons(page, again) {
  const ways = waysOn(again);
  tabbed(page);
  each(page, '[data-c]', button => go('one', button.dataset.c, again));
  each(page, '[data-k]', button => {
    feel('light', 1);
    ways[button.dataset.k]();
  });
  each(page, '[data-n]', button => {
    feel('light', 1);
    openPlayer(button.dataset.n, again);
  });
}

/** For somebody who has not found her even once. */
function firstPage(player, back, again) {
  const pepper = player.wear === 'none' ? cat('box', 66, -2) : pep(outfitOrPlain(player.wear).id),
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
      ['Outfits', () => go('wardrobe')],
      ...(!player.on && canSignUp() ? [['Sign up', () => join(again, again)]] : []),
    ],
    wire: page => wireButtons(page, again),
  };
}

/** What is about the page itself: who sees it, and the account. */
function pageButtons(player) {
  const whoSees = isSignedIn() ? onward('sees', 'Who sees what') : '';
  if (player.on) return whoSees + onward('account', 'Nickname, email and sign out');
  return whoSees + (canSignUp() ? onward('join', 'Sign up, so nothing gets lost') : '');
}
function friendsTab(player) {
  const buttons = pageButtons(player);
  return `${racesSection()}${buttons ? section(FRIENDS_INK, 'Your page', buttons, '', 'rows') : ''}`;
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
    again = () => go('who', null, back);
  if (hasNotPlayed(player)) return firstPage(player, back, again);
  const outfit = outfitOrPlain(player.wear),
    isTodayDone = !!E.S.daily[E.dayKey()];
  return {
    ink: outfit.ink,
    cls: `player long${longTitleClass(player.title)}`,
    title: TITLES[player.title].name,
    back,
    note: isTodayDone ? 'Today’s puzzle is solved. On to the next level.' : 'Today’s puzzle is waiting for you.',
    body: tabs('me', [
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
      ['Outfit', () => go('wardrobe')],
      ['Share', () => go('poster', again)],
    ],
    wire: page => {
      wireButtons(page, again);
      refreshAccount();
    },
  };
}
