// What can be in a pack, before it is opened, the most special last: its own cards, and then the family.
import { cardTile, ownedTick } from '../../parts/card/card-face.js';
import { CARDS_BY_PACK } from '../../parts/card/card-lists.js';
import { FAMILY_PACK } from '../../rules/packs/prices.js';
import { PACK_LOOKS, pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { toast } from '../../ui/toast.js';
import { gridFor } from './card-grid.js';
import { CardPages } from './card-pages.js';
import { pageBox } from './pack-shelf.js';

/** The pack and the first card on the page, so that coming back from a card is the same page. */
let lastSeen = { pack: -1, first: 0 };

const contentsOf = pack => [...CARDS_BY_PACK[pack], ...CARDS_BY_PACK[FAMILY_PACK]].sort((a, b) => a.rung - b.rung);
/** What somebody has gets a tick. The others are gray, and open nothing. */
const tileOf = card =>
  cards.own(card.id)
    ? cardTile(card, { count: 1, tag: ownedTick('You have it') })
    : cardTile(card, { count: 1, tag: '', isGray: true, before: 'Not found yet: ' });
function words(pack) {
  const { have, all } = cards.set(pack),
    family = cards.set(FAMILY_PACK);
  return `You have ${have < all ? `${have} of` : 'all'} ${all}, and ${family.have} of the ${family.all} family cards.`;
}

VIEW.inside = (pack, back = () => openScreen('packs', pack)) => {
  if (lastSeen.pack !== pack) lastSeen = { pack, first: 0 };
  const again = () => openScreen('inside', pack, back),
    { name, ink } = PACK_LOOKS[pack];
  const pieces = contentsOf(pack);
  const pages = new CardPages({
    pieces,
    grid: gridFor('inside', { isSmall: true, rebuild: again }),
    tile: tileOf,
    first: lastSeen.first,
    says: () => words(pack),
    onTurn: first => {
      lastSeen = { pack, first };
    },
  });
  return {
    ink,
    title: name,
    note: pages.note(),
    back,
    body: pageBox(ink, pages.html()),
    acts: pages.buttons(['Back to the pack', back]),
    wire: screen => {
      pages.listen(screen);
      screen.querySelector('.pg').onclick = event => {
        const card = pieceById(event.target.closest('[data-id]')?.dataset.id);
        if (!card) return;
        if (cards.own(card.id)) {
          const list = pieces.filter(piece => cards.own(piece.id)).map(piece => piece.id);
          openScreen('one', card.id, again, list);
          return;
        }
        feel('light', 1);
        toast(`Not yours yet. It can be in this pack, or you get it for ${cards.wish(card.id)} stars.`);
      };
    },
  };
};
