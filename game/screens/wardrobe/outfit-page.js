// One outfit up close: she wears it, in the place it belongs to, with all the others in a row below.
import { POSTER } from '../../data/numbered-places.js';
import { wait } from '../../lib/waiting.js';
import { cards } from '../../state/collection/collection.js';
import { feel } from '../../ui/touch-feel.js';
import { goHome, isOnTrail, nowShows, openScreen } from '../../ui/open-screen.js';
import { pepperInOutfit } from '../../parts/pepper-pictures.js';
import { currentScreen } from '../../ui/current-screen.js';
import { calm } from '../../ui/display-mode.js';
import { backToGrid, isZooming, untilDrawn, waitUntil, whenZoomIsOver } from './grid-zoom.js';
import { createHeadsRow, headsHtml } from './heads-row.js';
import { changeOutfit } from './outfit-change.js';
import { wireFingers } from './outfit-fingers.js';
import { offerOf } from './outfit-offer.js';
import { LONG_WARDROBE, outfitsInOrder } from './outfit-order.js';
import { ALL_BUTTON, cardButton } from './outfit-page-parts.js';
import { smallPicture } from './outfit-pictures.js';
import { createReadAhead } from './outfit-read-ahead.js';
import { loadPosterLight, startPosterLight } from './poster-life.js';
import { createStageHost } from './stage-host.js';

const COMES_UP = 720, // milliseconds until a page that comes from below, and what is on it, lie still
  OTHERS_LATER = 900, // milliseconds until the light of the other outfits is made ready
  AROUND = 20; // in a long wardrobe: outfits to each side whose light is made ready

/**
 * The open page, which the files beside this one share.
 *   page, outfits    its element, and every outfit in the order of the row
 *   id               the outfit in front.   turn: counts the changes, so what belongs to an older one can stop
 *   show(id)         puts another outfit there
 *   heads, readAhead, stage    the row, the pictures that come next, and Pepper alive: see their files
 */
function createOpenPage({ page, outfits, id, heads }) {
  const open = {
    page,
    outfits,
    id,
    turn: 0,
    heads: createHeadsRow({ row: page.querySelector('.rail'), outfits, heads, id }),
    stage: createStageHost(page),
    isInFront: () => currentScreen === page && open.heads.isThere(),
    show: newId => {
      nowShows('wardrobe', newId);
      return changeOutfit(open, newId);
    },
    wireCardButton,
    bringToLife,
    prepareLight,
  };
  open.readAhead = createReadAhead(open);

  function wireCardButton() {
    const button = page.querySelector('.mini');
    if (!button) return;
    button.onclick = () => {
      feel('light', 1);
      const shownId = open.id;
      openScreen(
        'one',
        shownId,
        () => openScreen('wardrobe', shownId),
        outfits.filter(outfit => outfit.id !== 'none' && cards.own(outfit.id)).map(outfit => outfit.id),
      );
    };
  }
  /** The light on the poster, until Pepper herself is alive. The poster's ink stays as it is. */
  async function lightPoster(outfit) {
    await whenZoomIsOver();
    const isWanted = () =>
      page.querySelector('.pep')?.isConnected &&
      open.isInFront() &&
      open.id === outfit.id &&
      !page.classList.contains('alive');
    await startPosterLight(() => page.querySelector('.pep'), outfit, isWanted);
  }
  function bringToLife() {
    const outfit = outfits.find(other => other.id === open.id),
      hasLight = !page.classList.contains('alive') && outfit.world && !calm.matches,
      light = hasLight ? lightPoster(outfit).catch(() => {}) : null;
    open.stage.show(outfit.id, () => light);
  }
  /** Called with the tap, before her picture is there: what moves gets ready next to it. */
  async function prepareLight() {
    if (calm.matches) return;
    const { id: wanted } = open,
      at = outfits.findIndex(outfit => outfit.id === wanted),
      neighbors = [1, -1].map(by => outfits[(at + by + outfits.length) % outfits.length]),
      others = outfits.length > LONG_WARDROBE ? outfits.slice(Math.max(0, at - AROUND), at + AROUND) : outfits,
      whenCalm = async () => {
        await wait(OTHERS_LATER);
        await open.stage.done;
      };
    try {
      await whenZoomIsOver();
      const { ready } = await loadPosterLight();
      if (open.isInFront() && open.id === wanted)
        await ready(outfits[at], neighbors, others, () => currentScreen === page && page.isConnected, whenCalm);
    } catch {
      // the poster is complete without it
    }
  }
  return open;
}

/** The first picture comes with the page's own HTML. Until it is there, the small one stands in for it. */
function showFirstPicture(open) {
  const image = open.page.querySelector('.pep img'),
    small = smallPicture(open.id, true);
  if (!image.complete)
    small.wait.then(canBeDrawn => {
      if (canBeDrawn && !open.turn && !image.complete) image.before(small.image);
    });
  image
    .decode()
    .catch(() => {})
    .then(() => {
      if (open.turn) return;
      small.image.remove();
      open.readAhead.start();
    });
}

let isFirstPage = false; // no grid came before it: another page opened this very outfit, and back leads there
/** The view for go('wardrobe', id). now: a class for her picture: 'now' when the outfit has just come. */
export function outfitPage(wantedId, now = '') {
  const outfits = outfitsInOrder(),
    id = outfits.some(outfit => outfit.id === wantedId) ? wantedId : 'none',
    offer = offerOf(id),
    isFromGrid = isZooming(),
    comesUp = !isFromGrid && !calm.matches && currentScreen.id !== 'wardrobe',
    heads = headsHtml(outfits, id),
    body = `<span class="fit"><span>${offer.outfit.name}</span></span>${pepperInOutfit(id, now)}${cardButton(offer.outfit)}${ALL_BUTTON}<div class="rail" role="group" aria-label="Outfits">${isFromGrid ? '' : heads}</div>`;
  let open = null;
  cards.look(id);
  if (isFromGrid || currentScreen.matches('#wardrobe.grid')) isFirstPage = false;
  else if (!isOnTrail('wardrobe')) isFirstPage = true;
  if (isFromGrid) {
    // the grid stays in the page until she covers it: moved, it would be laid out and drawn anew
    const grid = currentScreen.querySelector('.in');
    grid.classList.add('under');
    grid.insertAdjacentHTML('beforebegin', `<div class="in">${body}</div>`);
  }
  return {
    keep: isFromGrid,
    ink: offer.ink,
    cls: offer.isHers ? '' : 'try',
    title: offer.title,
    note: offer.note,
    back: isFirstPage ? undefined : () => backToGrid(open ? open.id : id),
    start: () => goHome(POSTER.outfits),
    body,
    acts: offer.acts.map(([label, run, cls]) => [label, () => run(open), cls]),
    wire: page => {
      const buttons = page.querySelectorAll('.acts button');
      offer.acts.forEach(([, , , ahead], i) => ahead?.(buttons[i]));
      open = createOpenPage({ page, outfits, id, heads });
      if (!isFromGrid) {
        open.heads.fill();
        waitUntil(comesUp ? wait(COMES_UP) : untilDrawn());
      }
      open.wireCardButton();
      page.querySelector('[data-all]').onclick = () => {
        feel('light', 1);
        backToGrid(open.id);
      };
      open.bringToLife();
      open.prepareLight();
      open.heads.wire(open, isFromGrid);
      showFirstPicture(open);
      wireFingers(open);
    },
  };
}
