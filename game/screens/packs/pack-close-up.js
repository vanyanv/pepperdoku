// The view with one pack up close: its name, its price, and the other packs to the left and right of it.
// The tap only builds the pack in front. Everything else comes after it, one piece at a time (bringTheRest), and at the latest with the finger that needs it.
import { cards } from '../../state/collection/collection.js';
import { clamp } from '../../lib/math.js';
import { wait } from '../../lib/waiting.js';
import { PACK_LOOKS, SHELF } from '../../rules/piece-catalog.js';
import { inkColor } from '../../ui/app-element.js';
import { colorAround } from '../../ui/show-screen.js';
import { calm } from '../../ui/display-mode.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { nowShows, openScreen } from '../../ui/open-screen.js';
import { showOdds } from './odds-sheet.js';
import { pressPack, prepareOpening } from './open-pack.js';
import { prepareSoon } from './opening-ahead.js';
import { GRID_NOTE, GRID_TITLE, gridHtml, wireGrid } from './pack-grid.js';
import {
  NEAR_PACKS,
  closeUpLayer,
  gridLayer,
  hasLayers,
  inQuiet,
  keepSlabHeight,
  keepSlabOf,
  makeElement,
  quietMoment,
  shop,
} from './pack-shop-state.js';
import { fillPlace, isFrontReady, measureStrip, needStrip, stripHtml, takeLargeAddress } from './pack-strip.js';
import { foundIn, noteFor, offerFor } from './pack-words.js';
import { isZooming, whenStill, zoomOut } from './pack-zoom.js';
import { renewCounter, wireCounter } from './treats-counter.js';

const SLID_IN = 250, // the page has come to rest
  SWIPED = 400;

/**
 * go('packs', 4). from: what the X does, for whoever sent the player to this pack. Without it, it leads to the grid.
 *
 * view.place is the place of the pack in front on the shelf. It changes with each swipe.
 */
export function closeUpView(pack, from) {
  const isFromRow = !!from?.isRow;
  if (isFromRow || (!NEAR_PACKS.has(currentScreen.id) && currentScreen.id !== 'inside'))
    shop.leaveTo = isFromRow ? from : null;
  const place = Math.max(0, SHELF.indexOf(pack)),
    shown = SHELF[place],
    isHere = hasLayers(),
    view = { place, from, visit: ++shop.visit },
    { ink, name } = PACK_LOOKS[shown],
    [words, look] = offerFor(shown),
    withLarge = !isZooming() || isFrontReady(shown); // growing out of the grid, a picture that isn't there yet comes when it is over
  shop.pack = shown;
  shop.isCloseUp = true;
  if (isHere) putCloseUpInFront(place, withLarge);
  const packNow = () => SHELF[view.place],
    backHere = () => openScreen('packs', packNow(), from);
  view.lookInside = () => openScreen('inside', packNow(), backHere);
  const open = () => {
    const { leaveTo } = shop;
    pressPack(packNow(), leaveTo?.isRow ? { main: leaveTo.main, back: leaveTo } : { back: backHere });
  };
  return {
    ink,
    title: name,
    note: noteFor(shown),
    back: from || zoomOut,
    keep: isHere,
    body: isHere ? '' : stripHtml(place, withLarge),
    acts: [
      [words, open, look],
      ['See inside', view.lookInside],
      ['Odds', () => showOdds(packNow())],
    ],
    wire: screen => wire(view, screen, isHere),
  };
}
/** This pack takes the place of the grid. */
function putCloseUpInFront(place, withLarge) {
  const strip = needStrip(currentScreen, place, withLarge);
  fillPlace(strip, place);
  if (withLarge) {
    const picture = strip.children[place].querySelector('.w');
    if (picture.dataset.src) {
      picture.decoding = 'sync';
      picture.src = takeLargeAddress(picture);
    }
  }
  closeUpLayer().classList.remove('off');
  if (!isZooming()) gridLayer()?.classList.add('off');
}

function wire(view, screen, isHere) {
  const layer = closeUpLayer();
  Object.assign(view, {
    screen,
    layer,
    strip: layer.querySelector('.side'),
    title: screen.querySelector('.slab b'),
    note: screen.querySelector('.slab i'),
    button: screen.querySelector('.acts button'),
    dots: [...layer.querySelectorAll('.pips i')],
    arrows: layer.querySelectorAll('.arr'),
    isSeen: () => view.visit === shop.visit && currentScreen === screen,
    restTimer: 0,
  });
  if (isHere) keepSlabOf(screen, layer);
  sizesOf(view); // once, so nothing is measured while a finger moves
  bringTheRest(view);
  wireSwipes(view);
  wireButtons(view);
  if (isHere) {
    markPlace(view);
    if (layer.counts !== shop.counts) renewCounts(view);
  }
  layer.counts = shop.counts;
  screen.again = () => {
    renewCounts(view);
    showPack(view);
  };
  screen.sized = () => {
    view.strip.scrollLeft = view.place * sizesOf(view).width;
    showPack(view);
  };
  prepareSoon(SHELF[view.place]); // the page was written with this pack in front
}
const sizesOf = ({ strip, title }) => measureStrip(strip, title);

/* ---------- what is seen ---------- */

/** The dots, the arrows and the pack in front. */
function markPlace({ place, dots, strip, arrows }) {
  dots.forEach((dot, i) => {
    dot.classList.toggle('on', i === place);
    strip.children[i].classList.toggle('now', i === place);
  });
  arrows[0].disabled = !place;
  arrows[1].disabled = place === SHELF.length - 1;
}
/** Treats, stars, free packs, and how much of each pack was found. */
function renewCounts({ layer, strip }) {
  renewCounter(layer);
  layer.querySelector('.pips').classList.toggle('less', !!cards.free);
  for (const box of strip.querySelectorAll('[data-n]')) {
    const tag = box.querySelector('.tag');
    if (tag) tag.textContent = foundIn(+box.dataset.n);
  }
}
/** Everything that is different for the pack that is in front now. */
function showPack(view) {
  const { place, screen, title, note, button } = view,
    pack = SHELF[place],
    { ink, name } = PACK_LOOKS[pack],
    [words, look] = offerFor(pack);
  shop.pack = pack;
  shop.isCloseUp = true;
  nowShows('packs', pack, view.from);
  bringLarge(view, place);
  fillNeighbors(view);
  clearTimeout(view.restTimer);
  view.restTimer = setTimeout(() => afterSwipe(view), SWIPED);
  if (currentScreen === screen) colorAround(ink);
  title.textContent = name;
  title.style.fontStretch = sizesOf(view).stretches[place];
  note.textContent = noteFor(pack);
  if (button.innerHTML !== words) button.innerHTML = words;
  button.className = look;
  if (look === 'off') button.setAttribute('aria-disabled', 'true');
  else button.removeAttribute('aria-disabled');
  markPlace(view);
  prepareSoon(pack);
}
/** The color behind the packs styles the whole screen anew, and they hide it: once the swipe is over. */
function afterSwipe(view) {
  const { place, screen, isSeen } = view;
  if (!isSeen()) return;
  screen.style.setProperty('--ink', inkColor(PACK_LOOKS[SHELF[place]].ink));
  if (navigator.connection?.saveData) return;
  for (const next of [place + 1, place - 1].filter(isOnShelf))
    inQuiet(() => {
      if (isSeen()) bringLarge(view, next);
    });
}

/* ---------- swiping and buttons ---------- */

function wireSwipes(view) {
  const { strip, arrows, isSeen } = view,
    swipeTo = place => {
      fillNeighbors(view);
      strip.scrollTo({ left: place * strip.clientWidth, behavior: calm.matches ? 'instant' : 'smooth' });
    };
  strip.onpointerdown = () => fillNeighbors(view);
  strip.scrollLeft = view.place * sizesOf(view).width;
  strip.onscroll = () => {
    const { width } = sizesOf(view);
    if (!isSeen() || strip.clientWidth !== width) return;
    const place = clamp(Math.round(strip.scrollLeft / width), 0, SHELF.length - 1);
    if (place !== view.place) {
      view.place = place;
      showPack(view);
      feel('selection');
      return;
    }
    if (Math.abs(strip.scrollLeft - place * width) > 2) fillNeighbors(view);
    prepareSoon(SHELF[place], 500);
  };
  [-1, 1].forEach((step, i) => {
    arrows[i].onclick = () => {
      feel('light', 1);
      swipeTo(view.place + step);
    };
  });
}
function wireButtons(view) {
  const { layer, strip, button } = view;
  // a tap on the pack itself looks inside, too
  strip.onclick = event => {
    if (!event.target.closest('.side>[data-n]') || shop.isPaying) return;
    feel('light', 1);
    view.lookInside();
  };
  // somebody quicker than prepareSoon()
  button.addEventListener(
    'pointerdown',
    () => {
      if (cards.can(SHELF[view.place])) prepareOpening();
    },
    { passive: true },
  );
  layer.querySelector('[data-all]').onclick = () => {
    feel('light', 1);
    zoomOut();
  };
  wireCounter(layer);
}

/* ---------- what comes after the pack in front ---------- */

const isOnShelf = place => place >= 0 && place < SHELF.length;
function fillNeighbors({ strip, place }) {
  fillPlace(strip, place - 1);
  fillPlace(strip, place + 1);
}
/** The large picture in place of the grid's. Gives the img. */
function bringLarge({ strip }, place) {
  fillPlace(strip, place);
  const picture = strip.children[place].querySelector('.w');
  if (!picture.dataset.src) return picture;
  const small = picture.src;
  picture.src = takeLargeAddress(picture);
  // offline: the grid's stays
  picture.onerror = () => {
    picture.onerror = null;
    picture.src = small;
  };
  return picture;
}
const pictureLoaded = picture =>
  picture.complete ||
  new Promise(done => {
    for (const type of ['load', 'error']) picture.addEventListener(type, done, { once: true });
  });

/** The pack in front first, then the two on each side, the nearest first, and last the grid for the way back. The opening gets ready meanwhile, so it is one thing at a time. */
async function bringTheRest(view) {
  const { place, screen, strip, layer, isSeen } = view,
    places = [place, place + 1, place - 1, place + 2, place - 2].filter(isOnShelf);
  await whenStill();
  if (isSeen()) bringLarge(view, place);
  await wait(SLID_IN);
  if (isSeen()) keepSlabOf(screen, layer);
  for (const next of places) {
    await quietMoment();
    if (!isSeen()) return;
    fillPlace(strip, next);
  }
  if ((await bringPicturesAndNames(view, places)) && !gridLayer()) await buildGridBehind(view);
}
/** Says whether the player is still here. A name in a width that was never on the screen takes longer than a frame, so each is laid out once before a finger swipes to it. */
async function bringPicturesAndNames(view, places) {
  const { title, isSeen } = view,
    first = places[0],
    unseen = Object.assign(document.createElement('b'), { ariaHidden: 'true' });
  unseen.style.cssText = 'position:absolute;top:0;visibility:hidden';
  try {
    for (const place of places) {
      if (!isSeen()) return false;
      if (place === first || !navigator.connection?.saveData) await pictureLoaded(bringLarge(view, place));
      await quietMoment();
      if (!isSeen()) return false;
      unseen.textContent = PACK_LOOKS[SHELF[place]].name;
      unseen.style.fontStretch = sizesOf(view).stretches[place];
      title.parentNode.append(unseen);
    }
  } finally {
    unseen.remove();
  }
  return true;
}
/** A pack at a time. */
async function buildGridBehind({ layer: closeUp, isSeen }) {
  const html = gridHtml(),
    layer = wireGrid(makeElement(html), html),
    grid = layer.firstChild,
    pieces = [...grid.children];
  layer.classList.add('off');
  layer.html = ''; // not whole yet
  grid.replaceChildren();
  closeUp.before(layer);
  for (const piece of pieces) {
    await quietMoment();
    if (!isSeen()) return;
    grid.append(piece);
  }
  layer.html = html;
  const slab = makeElement(
    `<div class="slab" style="visibility:hidden;padding-bottom:var(--sb)"><b>${GRID_TITLE}</b><i>${GRID_NOTE}</i></div>`,
  );
  layer.append(slab);
  await quietMoment();
  const more = slab.scrollHeight - slab.clientHeight;
  slab.remove();
  if (isSeen() && more > 1) keepSlabHeight(layer, more + 'px');
}
