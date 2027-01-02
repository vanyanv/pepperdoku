// The row of heads under an outfit: every outfit, one tap away.
import { outfitPicture } from '../../art.js';
import { wait } from '../../lib/waiting.js';
import { cards } from '../../state/collection/collection.js';
import { inkColor } from '../../ui/app-element.js';
import { calm } from '../../ui/display-mode.js';
import { untilDrawn, whenZoomIsOver } from './grid-zoom.js';
import { hurryPictures } from './outfit-pictures.js';

const SEEN_AT_FIRST = 6, // heads to each side that can be seen in the first picture
  IN_ONE_FRAME = 6,
  QUIET_BEFORE_MORE = 400; // milliseconds

const headPicture = (outfit, isFar) =>
  `<img ${isFar ? 'loading="lazy"' : ''} fetchpriority="low" decoding="async" width="88" height="88" src="${outfitPicture(outfit.id, outfit.place ? 'w' : 'h')}" alt="">`;

/** The buttons, with a picture in the ones that are near the outfit in front. */
export function headsHtml(outfits, id) {
  const middle = outfits.findIndex(outfit => outfit.id === id);
  return outfits
    .map((outfit, i) => {
      const isHers = cards.own(outfit.id),
        isOn = cards.wear === outfit.id;
      return `<button class="r${outfit.r} ${isHers ? 'own' : ''} ${isOn ? 'on' : ''}" data-o="${outfit.id}" style="--c:${inkColor(outfit.ink)}" ${outfit.id === id ? 'aria-current="true"' : ''} aria-label="${outfit.name}${isOn ? ', wearing it' : isHers ? ', yours' : ', not found yet'}">${Math.abs(i - middle) > SEEN_AT_FIRST ? '' : headPicture(outfit)}</button>`;
    })
    .join('');
}

/** row: the element. heads: from headsHtml. id: the outfit the page opened with. */
export function createHeadsRow({ row, outfits, heads, id }) {
  const buttons = new Map();
  /** Nothing is in it yet when the page grows out of the grid: that would be work in the middle of the movement. */
  function fill() {
    if (!row.firstChild) row.innerHTML = heads;
    if (!buttons.size) for (const button of row.children) buttons.set(button.dataset.o, button);
  }
  /** The heads that couldn't be seen, the nearest first: a few in a frame once nothing moves, or all at once when somebody reaches for the row. */
  async function addPictures(atOnce) {
    fill();
    const middle = outfits.findIndex(outfit => outfit.id === id),
      missing = [...outfits.keys()]
        .filter(i => !row.children[i].firstChild)
        .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
    for (const [count, i] of missing.entries()) {
      if (!atOnce && count % IN_ONE_FRAME === 0) {
        await untilDrawn();
        if (!row.isConnected) return;
      }
      const button = buttons.get(outfits[i].id);
      if (!button.firstChild) button.innerHTML = headPicture(outfits[i], true);
    }
  }
  const center = (outfitId, isSmooth) => {
    const button = buttons.get(outfitId);
    row.scrollTo({
      left: button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2,
      behavior: isSmooth && !calm.matches ? 'smooth' : 'instant',
    });
  };
  function mark(oldId, newId) {
    buttons.get(oldId).removeAttribute('aria-current');
    buttons.get(newId).setAttribute('aria-current', 'true');
  }
  return {
    fill,
    center,
    mark,
    isThere: () => row.isConnected,
    hasFocus: () => row.contains(document.activeElement),
    focus: outfitId => buttons.get(outfitId).focus({ preventScroll: true }),
    /** open: the page, see outfit-page.js. isFromGrid: it grows out of the grid */
    wire(open, isFromGrid) {
      row.onclick = e => {
        const button = e.target.closest('button');
        if (button) open.show(button.dataset.o);
      };
      if (isFromGrid) showWhenGrown(open);
      // in the first picture, when the page is laid out anyway
      else
        requestAnimationFrame(() => {
          if (row.isConnected) center(open.id);
        });
      whenZoomIsOver().then(async () => {
        await open.stage.done;
        await wait(QUIET_BEFORE_MORE);
        addPictures();
      });
      row.onscroll = () => {
        if (open.id === id) return;
        row.onscroll = null;
        addPictures(true);
      };
      row.onpointerdown = e => {
        addPictures(true);
        const wanted = e.target.closest('button')?.dataset.o;
        if (wanted && wanted !== open.id) hurryPictures(wanted);
      };
    },
  };
  /** The row waits until she has grown. */
  function showWhenGrown(open) {
    let isShown = false;
    open.page.showHeads = () => {
      if (isShown || !row.isConnected) return;
      isShown = true;
      fill();
      center(open.id);
      row.animate([{ opacity: 0 }, { opacity: 1 }], 120);
    };
    whenZoomIsOver().then(() => open.page.showHeads());
  }
}
