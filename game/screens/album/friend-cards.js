// What a friend has: all their cards, the ones that are new to the player, and their outfits. A tick: the player has it, too.
import { outfitTile } from '../../art.js';
import { cardTile, ownedTick, rarityName, whereFound } from '../../parts/card/card-face.js';
import { CARDS, CARDS_BY_PACK, OUTFITS, PRIZE_CARDS, rarestFirst } from '../../parts/card/card-lists.js';
import { counted } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { turnPage } from '../../ui/pages.js';
import { onTabs, tabRow } from '../../ui/tabs.js';
import { onEach } from '../../ui/buttons.js';
import { ORDER_HEIGHT, TABS_HEIGHT, gridFor } from './card-grid.js';
import { CardPages } from './card-pages.js';
import {
  EARNED,
  EMPTY_POSE,
  ORDERS,
  emptyPage,
  orderButtons,
  packInk,
  packName,
  packShelf,
  pageBox,
  shelfOrder,
} from './pack-shelf.js';

/** The tabs. A profile opens the second one by its number. */
const TAB = { ALL: 0, NEW: 1, OUTFITS: 2 };
/** They don't come newest first: nobody knows when a friend found something. */
const FRIEND_ORDERS = ORDERS.filter(([id]) => id !== 'new');
const START = { sort: 'rare', pack: -1, first: 0 };

const tick = piece => (cards.own(piece.id) ? ownedTick('You have it too') : '');
const cardOf = card => cardTile(card, { count: 1, tag: tick(card) });
const outfitOf = outfit =>
  `<span class="pg-suit" style="--c:${inkColor(outfit.ink)}"><img decoding="async" src="${outfitTile(outfit.id)}" alt=""><small>${outfit.name}</small>${tick(outfit)}</span>`;

/** Everything of a friend, sorted for the tabs and the shelf. person.has: { id: 1 } */
function sortThings(person) {
  const theirs = pieces => pieces.filter(piece => Object.hasOwn(person.has, piece.id)),
    all = rarestFirst(theirs([...CARDS, ...PRIZE_CARDS])),
    earned = theirs(PRIZE_CARDS);
  return {
    all,
    isNew: all.filter(card => !cards.own(card.id)),
    outfits: theirs(OUTFITS),
    earned,
    inPack: pack => (pack === EARNED ? earned : theirs(CARDS_BY_PACK[pack])),
  };
}
/** The tabs with something in them: { id, name, ink, count } */
const tabsFor = things =>
  [
    { id: TAB.ALL, name: 'Theirs', ink: 'tomato', count: things.all.length },
    { id: TAB.NEW, name: 'New to you', ink: 'pink', count: things.isNew.length },
    { id: TAB.OUTFITS, name: 'Outfits', ink: 'leaf', count: things.outfits.length },
  ].filter(tab => tab.id === TAB.ALL || tab.count);

const shelf = things =>
  packShelf(
    shelfOrder(things.earned.length > 0).map(pack => {
      const have = things.inPack(pack).length,
        all = pack === EARNED ? have : CARDS_BY_PACK[pack].length;
      return { pack, says: pack === EARNED ? counted(all, 'card') : `${have} of ${all}`, share: have / all };
    }),
  );

/** What the line below says. view: { tab, isShelf, isPackOpen, pack, pieces, name } */
function words({ tab, isShelf, isPackOpen, pack, pieces, name }) {
  if (!pieces.length) return isPackOpen ? 'None of this pack yet.' : `${name} has no cards yet.`;
  if (tab === TAB.OUTFITS) return 'Their outfits. A tick: you have it, too.';
  if (tab === TAB.NEW) return 'Cards you don’t have yet.';
  if (isPackOpen) return `${pack === EARNED ? 'Won by playing' : packName(pack)}. A tick: you have it, too.`;
  return isShelf ? 'Tap a pack to see their cards.' : 'The rarest first. A tick: you have it, too.';
}

function listenToTabsAndOrder(screen, { tabs, open, place, isPackOpen, again }) {
  onTabs(screen, index => turnPage(() => again({ first: 0 }, tabs[index].id), index > open ? 1 : -1));
  onEach(screen, '[data-k]', button => {
    const order = button.dataset.k;
    if (order === place.sort && !isPackOpen) return;
    turnPage(() => again({ sort: order, pack: -1, first: 0 }), order === 'pack' && !isPackOpen ? 1 : -1);
  });
  onEach(screen, '[data-pack]', button => turnPage(() => again({ pack: +button.dataset.pack, first: 0 }), 1));
}
function sayWhatItIs(event) {
  const tile = event.target.closest('.kard'),
    card = tile && pieceById(tile.dataset.id);
  if (!card) return;
  const where = `${rarityName(card)}, ${whereFound(card)}.`;
  toast(cards.own(card.id) ? `${card.name}. You have it too.` : `${card.name}. ${where}`);
}

/**
 * person: from theirs() in friend-requests.js, with `has`. tab: one of TAB, or true for the cards that are new to the player.
 * place: the order, the open pack (-1: the shelf) and the first card on the page
 */
VIEW.theirs = (person, back = () => goHome(5), tab = TAB.ALL, place = START) => {
  const things = sortThings(person),
    tabs = tabsFor(things);
  tab = +tab;
  if (!tabs.some(({ id }) => id === tab)) tab = TAB.ALL;
  // a copy: turning a page changes it, and START stays as it is
  place = { ...place };
  const again = (change = {}, newTab = tab) => openScreen('theirs', person, back, newTab, { ...place, ...change }),
    open = tabs.findIndex(({ id }) => id === tab),
    hasOrder = tab === TAB.ALL,
    isByPack = hasOrder && place.sort === 'pack',
    isPackOpen = isByPack && place.pack >= 0,
    isShelf = isByPack && !isPackOpen;
  let pieces = things.all;
  if (tab === TAB.OUTFITS) pieces = things.outfits;
  else if (tab === TAB.NEW) pieces = things.isNew;
  else if (isPackOpen) pieces = things.inPack(place.pack);
  const name = escapeHtml(person.name),
    grid = gridFor('theirs', {
      above: () => TABS_HEIGHT() + (hasOrder ? ORDER_HEIGHT() : 0),
      isSmall: hasOrder && !isByPack,
      rebuild: () => again(),
    }),
    close = () => turnPage(() => again({ pack: -1, first: 0 }), -1);
  const pages = new CardPages({
    pieces: isShelf ? [] : pieces,
    grid,
    tile: tab === TAB.OUTFITS ? outfitOf : cardOf,
    first: place.first,
    says: () => words({ tab, isShelf, isPackOpen, pack: place.pack, pieces, name }),
    onTurn: first => {
      place.first = first;
    },
  });
  let page = isShelf ? shelf(things) : pages.html();
  if (!pieces.length) page = emptyPage('Not yet', EMPTY_POSE);
  const order = hasOrder && things.all.length ? orderButtons(FRIEND_ORDERS, place.sort) : '';
  return {
    ink: 'tomato',
    back: isPackOpen ? close : back,
    title: name,
    note: pages.note(),
    acts: pages.buttons(isPackOpen ? ['All packs', close] : ['My cards', () => openScreen('album'), 'go']),
    body:
      tabRow(
        tabs.map(({ name, ink, count }) => [name, ink, count]),
        open,
        'Which cards',
      ) + pageBox(isPackOpen ? packInk(place.pack) : tabs[open].ink, page, order),
    wire: screen => {
      listenToTabsAndOrder(screen, { tabs, open, place, isPackOpen, again });
      pages.listen(screen);
      screen.querySelector('.pg').onclick = sayWhatItIs;
    },
  };
};
