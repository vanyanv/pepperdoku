// Pepper's free packs: the first one of a new player, and those that everybody with an account gets.
import { POSTER } from '../../data/numbered-places.js';
import { outfitPicture } from '../../art.js';
import { numberWord } from '../../lib/numbers.js';
import { cards } from '../../state/collection/collection.js';
import { PAGES, early, page } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { VIEW, openScreen, goHome, isOnTrail, toPageBefore } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { loadForPlayer, loadModule } from '../../ui/screen-loader.js';

const FIRST_PACK_BEFORE = 8; // levels: until then the pack is the present of the first steps, opened right here

VIEW.gift = () => {
  const isFirst = early(FIRST_PACK_BEFORE) && !cards.free, // an account's free packs are for any pack
    packs = cards.free || (isFirst && cards.can(0) ? 1 : 0);
  if (!packs) {
    goHome(POSTER.cards);
    return null;
  }
  const many = packs > 1;
  return {
    ink: 'leaf',
    cls: 'gift',
    once: true,
    title: many ? `${numberWord(packs)} on me` : E.S.lvl < 2 || isFirst ? 'Your first pack' : 'One on me',
    note: isFirst
      ? 'Five cards of me, to keep. Play more and you find more.'
      : many
        ? `${numberWord(packs)} free packs, for any pack you like. Open one now, keep the rest.`
        : 'A free pack. Go on, open it.',
    back: () => {
      if (isOnTrail('news')) return toPageBefore();
      goHome(POSTER.cards);
      const where = page('cards') ? 'here' : `for you. Cards come after level ${PAGES.cards[0]}`;
      toast(`Your free ${many ? 'packs are' : 'pack is'} waiting ${where}.`);
    },
    body: `<div class="step"><div class="top"><span class="fit rword"><span>For you</span></span><img class="present" src="${outfitPicture('wsnow')}" alt="A pack of cards"></div></div>`,
    acts: [
      isFirst
        ? ['Open it', () => loadForPlayer('shop').then(shop => shop?.openPresent()), 'go']
        : ['Open one', () => openScreen('packs', 0), 'go'],
    ],
    wire: () => {
      if (isFirst)
        loadModule('shop')
          .then(shop => shop.wrap())
          .catch(() => {});
    },
  };
};
