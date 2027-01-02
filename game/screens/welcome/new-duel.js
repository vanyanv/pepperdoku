// 1v1, the first time: two Peppers face to face. Shown once to players who have read the last letter, see `tease` in data/news-list.js.
import { NEWS } from '../../data/news-list.js';
import { read } from '../../state/news-read.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { pepperInOutfit, outfitWorn } from '../../parts/pepper-pictures.js';

const half = (side, outfit, ink, name) =>
  `<div class="half ${side}" style="--c:${inkColor(ink)}">${pepperInOutfit(outfit)}<span class="fit"><span>${name}</span></span></div>`;
/** Only a tap on a button counts as read, so somebody who closes the game first sees it again. */
const readAnd = open => () => {
  read(NEWS.find(version => version.tease === 'duel'));
  open();
};

VIEW.duel = () => {
  const mine = outfitWorn(),
    theirs = mine === 'pirate' ? 'bee' : 'pirate';
  return {
    ink: 'k',
    cls: 'duel',
    once: true,
    title: '1v1 is here',
    note: 'Race a friend on the same board. You pick the size, how hard it is and how it looks.',
    back: readAnd(() => goHome()),
    body: `<div class="split">${half('a', theirs, 'leaf', 'Friend')}${half('b', mine, 'marigold', 'You')}<span class="fit num"><span>1v1</span></span></div>`,
    acts: [
      ['Race a friend', readAnd(() => openScreen('rivals')), 'go'],
      ['Later', readAnd(() => goHome())],
    ],
  };
};
