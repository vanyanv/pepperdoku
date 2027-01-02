// What stars can buy: everything of one rung that is missing, the cheapest first.
import { fitTitle } from '../../parts/card/card-title.js';
import { outfitCardSmall } from '../../art.js';
import { INK_BY_RUNG, cardTile } from '../../parts/card/card-face.js';
import { askToBuy, missingOfRung } from '../../parts/card/wish-sheet.js';
import { RUNG, RUNGS } from '../../rules/packs/rarity.js';
import { cards } from '../../state/collection/collection.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { gridFor } from './card-grid.js';
import { CardPages } from './card-pages.js';
import { ALL_FOUND_POSE, emptyPage, pageBox } from './pack-shelf.js';

/** Outfits have different prices, so each says its own. One that is too dear is dim. */
function outfitTile(outfit) {
  const price = cards.wish(outfit.id);
  return `<button class="kard print sm ${cards.stars < price ? 'dim' : ''}" data-id="${outfit.id}" aria-label="${outfit.name}, ${price} stars"><img class="face" decoding="async" width="300" height="420" src="${outfitCardSmall(outfit.id)}" alt=""><em>${price}</em></button>`;
}
const tileOf = piece => (piece.outfit ? outfitTile(piece) : cardTile(piece, { count: 1, tag: '', isGray: true }));

function words(rung, missing) {
  if (!missing.length) return 'You have them all.';
  const price = rung === RUNG.OUTFIT ? 'The number is its price in stars.' : `${cards.wish(missing[0].id)} stars each.`;
  return `${price} You have ${cards.stars}.`;
}

/** first: the piece the page begins with */
VIEW.wishes = (rung, first = 0) => {
  const missing = missingOfRung(rung),
    again = () => openScreen('wishes', rung, first),
    back = () => openScreen('stars');
  const pages = new CardPages({
    pieces: missing,
    grid: gridFor('wishes', { isSmall: true, rebuild: again }),
    tile: tileOf,
    first,
    says: () => words(rung, missing),
    onTurn: now => {
      first = now;
    },
  });
  return {
    ink: 'violet',
    title: rung === RUNG.OUTFIT ? 'Outfits' : `${RUNGS[rung]} cards`,
    note: pages.note(),
    back,
    acts: pages.buttons(['All kinds', back]),
    body: pageBox(INK_BY_RUNG[rung], missing.length ? pages.html() : emptyPage('All yours', ALL_FOUND_POSE)),
    wire: screen => {
      fitTitle(screen);
      pages.listen(screen);
      screen.querySelector('.pg').onclick = event => {
        const id = event.target.closest('[data-id]')?.dataset.id;
        if (!id) return;
        feel('light', 1);
        askToBuy(
          id,
          again,
          missing.map(piece => piece.id),
        );
      };
    },
  };
};
