// The album: every card the player has, page by page or pack by pack, and the empty places for the rest.
import { cardSmall } from '../../art.js';
import { fetchLargePictures } from '../../parts/card/next-card.js';
import { cardTile, emptyPlace } from '../../parts/card/card-face.js';
import { savesData } from '../../parts/card/card-films.js';
import { CARDS_BY_PACK, PRIZE_CARDS, rarestFirst } from '../../parts/card/card-lists.js';
import { isPrinterWarm, warmPrinter } from '../../parts/card/live-card.js';
import { sharePack } from '../../parts/card/share-card.js';
import { FAMILY_PACK, PACK_PRICE } from '../../rules/packs/prices.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { onShow, showScreen } from '../../ui/show-screen.js';
import { turnPage } from '../../ui/pages.js';
import { currentScreen } from '../../ui/current-screen.js';
import { calm } from '../../ui/display-mode.js';
import { onTabs, tabRow } from '../../ui/tabs.js';
import { onEach } from '../../ui/buttons.js';
import { $ } from '../../lib/dom.js';
import { ORDER_HEIGHT, TABS_HEIGHT, gridFor, isGridCurrent } from './card-grid.js';
import { CardPages } from './card-pages.js';
import {
  ALL_FOUND_POSE,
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
import './friend-cards.js';
import './one-card.js';
import './pack-contents.js';
import './wishes.js';

/* ---------- where somebody was ---------- */
const NO_PACK = -1; // the shelf with all of them
/** The order, the pack that is open, and the first card on the page: on a turned phone another number of cards fits, so the card is kept and not the page. It stays until home. */
let place = { order: 'new', pack: NO_PACK, first: 0 };
const startAt = (order, pack = NO_PACK, first = 0) => {
  place = { order, pack, first };
};
onShow(id => {
  if (id === 'home') {
    startAt('new');
    isForShelf = false;
  }
});
/** What go('album', …) is given: a pack to open, or one of these. */
const AS_IT_WAS = -1,
  NEWEST = -2,
  PACKS = -3,
  FOR_SHELF = -4; // the newest, and how a card comes on the shelf
let isForShelf = false;
function enter(at) {
  if (at >= 0) startAt('pack', at);
  else if (at === PACKS) startAt('pack');
  else if (at === NEWEST || at === FOR_SHELF) startAt('new');
  if (at !== AS_IT_WAS) isForShelf = at === FOR_SHELF;
}

/* ---------- what is in it ---------- */
const newestCards = () => cards.newest.map(pieceById).filter(piece => piece && !piece.outfit);
/** Those won by playing that there is anything to say about. */
const prizeCards = () => PRIZE_CARDS.filter(card => cards.prizes || cards.own(card.id));
const cardsOf = pack => (pack === EARNED ? prizeCards() : CARDS_BY_PACK[pack]);
/** How many of a pack are there: { have, all } */
function countOf(pack) {
  if (pack !== EARNED) return cards.set(pack);
  const all = prizeCards();
  return { have: all.filter(card => cards.own(card.id)).length, all: all.length };
}
const canBuyPack = () => cards.free || cards.treats >= PACK_PRICE;

/* ---------- its four faces: each gives { body, note, buttons } and what else is different ---------- */
// view: { isMissing, grid, left, again }. isMissing: the tab with the places of what nobody found yet
const usualButtons = () => [
  canBuyPack() ? ['Open a pack', () => openScreen('packs'), 'go'] : ['Get treats', () => openScreen('treats'), 'go'],
  ['Use stars', () => openScreen('stars')],
];

const nothingYet = () => ({
  body: emptyPage('Empty', EMPTY_POSE),
  note: canBuyPack()
    ? 'Open a pack to get your first cards.'
    : `Cards come in packs, and ${PACK_PRICE} treats buy one.`,
  buttons: usualButtons(),
});

const makePages = ({ isMissing, grid }, pieces, says) =>
  new CardPages({
    pieces,
    grid,
    says,
    tile: isMissing ? emptyPlace : card => cardTile(card),
    first: place.first,
    onTurn: first => {
      place.first = first;
    },
  });

function packWords(pack, isMissing, found) {
  const family = pack === FAMILY_PACK ? ' They are in every pack.' : '';
  if (isMissing) return (found ? `${found} still to find.` : 'There is nothing left to find.') + family;
  const total = cardsOf(pack).length;
  return (found ? `${found} of ${total} are yours.` : `None of ${total} yet.`) + family;
}
function openPack(view) {
  const { isMissing, again, close } = view,
    { pack } = place,
    pieces = cardsOf(pack).filter(card => !cards.own(card.id) === isMissing),
    pages = makePages(view, pieces, () => packWords(pack, isMissing, pieces.length)),
    { have, all } = countOf(pack),
    share = !isMissing && pack !== EARNED && have === all ? sharePack(pack) : null,
    more = [];
  if (share) more.push(['Share', () => share.send()]);
  else if (pages.count < 2 && pack !== EARNED)
    more.push(['Open a pack', () => openScreen('packs', pack === FAMILY_PACK ? null : pack, () => again())]);
  const nothing = isMissing ? emptyPage('All yours', ALL_FOUND_POSE) : emptyPage('Not yet', EMPTY_POSE);
  return {
    title: packName(pack),
    ink: isMissing ? undefined : packInk(pack),
    body: pieces.length ? pages.html() : nothing,
    note: pages.note(),
    buttons: pages.buttons(['All packs', close], ...more),
    back: close,
    pages,
    share,
  };
}

function shelf({ isMissing, left }) {
  const words = ({ have, all }) => {
    if (!isMissing) return `${have} of ${all}`;
    return all > have ? `${all - have} to find` : 'All yours';
  };
  const rows = shelfOrder(prizeCards().length > 0).map(pack => {
    const count = countOf(pack);
    return { pack, says: words(count), share: count.have / count.all };
  });
  const missing = left ? 'Tap a pack to see what is missing.' : 'You found them all.';
  return {
    body: packShelf(rows),
    note: isMissing ? missing : 'Tap a pack to see its cards.',
    buttons: usualButtons(),
  };
}

function everyCard(view) {
  const pieces = place.order === 'rare' ? rarestFirst(newestCards()) : newestCards(),
    says = page => {
      if (isForShelf) return 'Tap a card, then Put on shelf.';
      return page < pages.count - 1 && matchMedia('(pointer: coarse)').matches ? 'Swipe for more.' : 'All yours.';
    },
    pages = makePages(view, pieces, says);
  return { body: pages.html(), note: pages.note(), buttons: pages.buttons(...usualButtons()), pages };
}

/* ---------- the screen ---------- */
const HEAD_START = 50, // ms the finger is down: a head start for the large picture, unless it swipes
  BACK_IN_PLACE = 280; // ms until a card that was put back lies in its place
let fetching = 0;

/** Back from a card: the page as it was, or where that card lies now. tile: what was tapped. found: how many cards there were then */
function comeBack(screen, tile, found, { isMissing, again }) {
  // what was looked at in between is no longer new
  for (const tag of screen.querySelectorAll('.kard > strong'))
    if (!cards.isNew(tag.parentNode.dataset.id)) tag.remove();
  const card = pieceById(tile.dataset.id),
    isSameAsBefore = tile.matches('.place') === !cards.own(card.id);
  if (isSameAsBefore && cards.found !== found)
    again(); // another one was found in between, by way of "Next"
  else if (tile.isConnected && isGridCurrent('album') && isSameAsBefore) {
    showScreen('album', true);
    setTimeout(
      () => {
        if (currentScreen === screen) tile.focus({ preventScroll: true });
      },
      calm.matches ? 0 : BACK_IN_PLACE,
    );
  } else if (!isMissing && place.order !== 'pack') again();
  else {
    const pack = card.pack < 0 ? EARNED : card.pack,
      owned = cardsOf(pack).filter(other => cards.own(other.id));
    startAt('pack', pack, Math.max(0, owned.indexOf(card)));
    openScreen('album', AS_IT_WAS, false);
  }
}
function listenToCards(screen, view, pages) {
  const page = screen.querySelector('.pg');
  page.onpointerdown = event => {
    const tile = event.target.closest('.kard');
    clearTimeout(fetching);
    if (tile) fetching = setTimeout(fetchLargePictures, HEAD_START, tile.dataset.id);
  };
  page.onpointercancel = () => clearTimeout(fetching);
  page.onclick = event => {
    const tile = event.target.closest('[data-id]');
    if (!tile) return;
    const list = pages.pieces.map(piece => piece.id),
      { found } = cards;
    openScreen('one', tile.dataset.id, () => comeBack(screen, tile, found, view), list);
  };
}
function listenToTabsAndOrder(screen, { again, isPackOpen }) {
  onTabs(screen, tab =>
    turnPage(
      () => {
        place.first = 0;
        again(tab === 1);
      },
      tab ? 1 : -1,
    ),
  );
  const placeOf = order => ORDERS.findIndex(([id]) => id === order);
  onEach(screen, '[data-k]', button => {
    const order = button.dataset.k,
      way = placeOf(order) - placeOf(place.order);
    if (!way && !isPackOpen) return;
    turnPage(
      () => {
        startAt(order);
        again();
      },
      Math.sign(way) || -1,
    );
  });
  onEach(screen, '[data-pack]', button =>
    turnPage(() => {
      place.pack = +button.dataset.pack;
      place.first = 0;
      again();
    }, 1),
  );
}

/** at: the pack to open, or AS_IT_WAS, NEWEST, PACKS, FOR_SHELF. isMissing: what is missing instead of what is there */
VIEW.album = (at = AS_IT_WAS, isMissing = false) => {
  enter(at);
  const { have, all } = cards.set(),
    left = all - have,
    isEmpty = !isMissing && !newestCards().length,
    hasOrder = !isMissing && !isEmpty,
    isByPack = isMissing || place.order === 'pack',
    isPackOpen = isByPack && place.pack >= 0 && !isEmpty && cardsOf(place.pack)?.length > 0,
    again = (missing = isMissing) => openScreen('album', AS_IT_WAS, missing);
  const close = () =>
    turnPage(() => {
      place.pack = NO_PACK;
      place.first = 0;
      again();
    }, -1);
  const grid = gridFor('album', {
      above: () => TABS_HEIGHT() + (hasOrder ? ORDER_HEIGHT() : 0),
      isSmall: hasOrder && !isByPack,
      rebuild: () => again(),
    }),
    view = { isMissing, isPackOpen, grid, left, again, close };
  let face = everyCard;
  if (isEmpty) face = nothingYet;
  else if (isPackOpen) face = openPack;
  else if (isByPack) face = shelf;
  const shown = face(view),
    countWords = isMissing ? (left ? `${left} to find` : 'All found') : `${have} of ${all}`,
    tabs = [
      ['Mine', 'pink', have],
      ['Missing', 'ash', left],
    ];
  return {
    ink: isMissing ? 'k' : 'pink',
    cls: isMissing ? 'gone' : '',
    back: shown.back,
    start: () => goHome(3),
    title: shown.title || countWords,
    note: shown.note,
    acts: shown.buttons,
    body:
      tabRow(tabs, isMissing ? 1 : 0, 'Which cards') +
      pageBox(
        shown.ink || (isMissing ? 'char' : 'pink'),
        shown.body,
        hasOrder ? orderButtons(ORDERS, place.order) : '',
      ),
    wire: screen => {
      // what the movement from screen to screen left on it, see screen-changes.js
      screen.ariaHidden = null;
      screen.style.transform = '';
      shown.share?.ahead([...screen.querySelectorAll('.acts button')].find(button => button.textContent === 'Share'));
      listenToTabsAndOrder(screen, view);
      shown.pages?.listen(screen);
      listenToCards(screen, view, shown.pages);
    },
  };
};

/* ---------- ahead of time ---------- */
const WARM_PRINTER_AFTER = 2600, // ms: nothing moves any more, and the first card that was tapped has landed
  WARM_ALBUM_AFTER = 1500,
  FIRST_CARDS = 12;
/** The chip gets its first program while somebody looks at the album. */
onShow(id => {
  if (id !== 'album' || isPrinterWarm() || savesData()) return;
  setTimeout(() => {
    if (currentScreen.id === 'album' && cards.newest.length) warmPrinter();
  }, WARM_PRINTER_AFTER);
});
/** The first cards of the album come while somebody looks at the packs, so that it isn't empty when it opens. They are kept, or the browser may forget them. */
let firstCards = null;
onShow(id => {
  if (id !== 'packs' || firstCards || savesData()) return;
  setTimeout(() => {
    firstCards ||= newestCards()
      .slice(0, FIRST_CARDS)
      .map(card => Object.assign(new Image(), { fetchPriority: 'low', src: cardSmall(card.id) }));
  }, WARM_ALBUM_AFTER);
});

/** Another player's album doesn't linger. */
E.on('adopt', () => {
  for (const id of ['album', 'one']) if (currentScreen.id !== id) $('#' + id)?.replaceChildren();
});
