// The layer with every pack at once, in the order of the shelf. It is always whole: when a row would have a gap, its first pack is wide.
import { packFrontSmall } from '../../art.js';
import { cards } from '../../state/collection/collection.js';
import { $ } from '../../lib/dom.js';
import { wait } from '../../lib/waiting.js';
import { PACK_PRICE } from '../../rules/packs/prices.js';
import { PACK_LOOKS, SHELF } from '../../rules/piece-catalog.js';
import { inkColor } from '../../ui/app-element.js';
import { buttonRow, onEach } from '../../ui/buttons.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { prepareSoon } from './opening-ahead.js';
import {
  NEAR_PACKS,
  closeUpLayer,
  goToCards,
  gridLayer,
  hasLayers,
  keepSlabOf,
  makeElement,
  quietMoment,
  shop,
} from './pack-shop-state.js';
import { fetchFront, fillPlace, measureStrip, needStrip } from './pack-strip.js';
import { enoughWords, foundIn, noteFor, offerFor } from './pack-words.js';
import { isZooming, whenStill, zoomIn } from './pack-zoom.js';
import { treatsCounter, wireCounter } from './treats-counter.js';

/** What the slab says under the grid. */
export const GRID_TITLE = 'Pick a pack',
  GRID_NOTE = 'Tap a pack to see it up close. All have the same chances.';

/* ---------- html ---------- */

/** The grid has six columns and three packs in a row. How many columns this pack takes, so that no gap is left. */
function columnsFor(place, count) {
  const left = count % 3;
  if (count === 2) return 3;
  if (place > 0 || left === 0) return 2;
  return left === 2 ? 4 : 6;
}
function packButton(pack, place) {
  const columns = columnsFor(place, SHELF.length),
    isWide = columns > 2,
    { file, ink, name, when } = PACK_LOOKS[pack],
    found = foundIn(pack),
    badge = isWide ? `<em>${when.replace(/ (\d+)$/, '\u00a0$1')}</em>` : ''; // a day stays with its month
  return `<button class="${isWide ? 'wide' : ''} ${columns === 4 ? 'first' : ''}" style="--c:${inkColor(ink)};grid-column:span ${columns}" data-p="${pack}" aria-label="${name}, ${PACK_PRICE} treats. ${when}. ${found}"><span class="art"><img decoding="async" width="400" height="690" src="${packFrontSmall(file)}" alt="">${badge}</span><b>${name}</b><small>${isWide ? found : found.replace(' found', '')}</small></button>`;
}
/** The fronts as the grid shows them, kept so that they are there in its first frame. */
const fronts = [];
export async function loadGridFronts() {
  if (fronts.length || navigator.connection?.saveData) return;
  for (const pack of SHELF) {
    const image = new Image();
    image.src = packFrontSmall(PACK_LOOKS[pack].file);
    fronts.push(image);
    await image.decode().catch(() => {});
  }
}
/** The layer as it has to be now. */
export function gridHtml() {
  const rows = Math.ceil(SHELF.length / 3);
  return `<div class="pk-all"><div class="pick" style="--rows:48px auto repeat(${rows},minmax(var(--row),1fr))"><div class="top">${treatsCounter()}<button class="btn small" data-album>My cards</button></div><h2>${PACK_PRICE} treats each<small>${enoughWords()}</small></h2>${SHELF.map(packButton).join('')}</div></div>`;
}

/** Gives every button its job. html: what the layer was made of, to see later whether it is still right. */
export function wireGrid(layer, html) {
  layer.html = html;
  layer.querySelector('[data-album]').onclick = () => {
    feel('light', 1);
    openScreen('album');
  };
  wireCounter(layer);
  onEach(layer, '[data-p]', button => {
    feel('light', 1);
    zoomIn(button);
  });
  for (const button of layer.querySelectorAll('[data-p]')) button.onpointerdown = () => fetchFront(+button.dataset.p);
  return layer;
}

/* ---------- the view ---------- */

/** go('packs'). from: where the X leads, when that isn't Cards. */
export function gridView(from) {
  if (from || !NEAR_PACKS.has(currentScreen.id)) shop.leaveTo = from || null;
  const isHere = hasLayers(),
    html = gridHtml();
  shop.isCloseUp = false;
  const visit = ++shop.visit;
  if (isHere) putGridInFront(html);
  return {
    ink: 'k',
    cls: 'grid',
    title: GRID_TITLE,
    note: GRID_NOTE,
    back: shop.leaveTo ? () => shop.leaveTo() : undefined,
    start: goToCards,
    keep: isHere,
    body: html,
    wire(screen) {
      if (isHere) keepSlabOf(screen, gridLayer());
      else wireGrid(gridLayer(), html);
      const next = SHELF.find(pack => cards.can(pack));
      if (next != null) prepareSoon(next, 900);
      const isSeen = () => visit === shop.visit && currentScreen === screen;
      setTimeout(() => {
        if (isSeen()) screen.classList.add('lit');
      }, 600);
      screen.sized = null;
      screen.again = countAgain;
      buildCloseUpAhead(screen, isSeen);
    },
  };
}
/** The grid takes the place of the pack up close. It is only built anew when something on it changed. */
function putGridInFront(html) {
  const old = gridLayer(),
    closeUp = closeUpLayer();
  if (old?.html === html) old.classList.remove('off');
  else {
    const layer = wireGrid(makeElement(html), html);
    if (old) old.replaceWith(layer);
    else closeUp.before(layer);
  }
  if (!isZooming()) closeUp?.classList.add('off');
}
/** Something changed while the grid is seen: it stays where it was scrolled to, and the focus where it was. */
function countAgain() {
  if (isZooming()) return;
  const grid = () => $('#packs .pick'),
    { scrollTop } = grid(),
    focused = document.activeElement?.dataset?.p;
  openScreen('packs');
  grid().scrollTop = scrollTop;
  if (focused) grid().querySelector(`[data-p="${focused}"]`)?.focus({ preventScroll: true });
}

/* ---------- ahead of the next tap ---------- */

/** Builds the packs up close, one small piece at a time, so that a tap finds them there. isSeen: whether the player is still here. */
async function buildCloseUpAhead(screen, isSeen) {
  await whenStill();
  await wait(1000);
  await quietMoment();
  if (!isSeen()) return;
  keepSlabOf(screen, gridLayer());
  const strip = needStrip(screen);
  for (const place of SHELF.keys()) {
    await quietMoment();
    if (!isSeen()) return;
    fillPlace(strip, place);
  }
  await quietMoment();
  if (isSeen()) await layOutWords(screen, strip, isSeen);
}
/** Words that were never on the screen take longer than a frame, so each of them is laid out once here, unseen. */
async function layOutWords(screen, strip, isSeen) {
  const { stretches } = measureStrip(strip, screen.querySelector('.slab b')),
    done = new Set();
  for (const [place, pack] of SHELF.entries()) {
    await quietMoment();
    if (!isSeen()) return;
    const { name } = PACK_LOOKS[pack],
      [words, look] = offerFor(pack),
      unseen = document.createElement('div');
    unseen.className = 'dry';
    unseen.ariaHidden = 'true';
    unseen.innerHTML = `<div class="slab"><b>${name}</b><b style="font-stretch:${stretches[place]}">${name}</b><i>${noteFor(pack)}</i></div>${done.has(words) ? '' : buttonRow([[words, 0, look], ['See inside'], ['Odds']])}`;
    done.add(words);
    screen.append(unseen);
    await quietMoment();
    unseen.remove();
  }
}
