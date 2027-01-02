// All outfits on one screen, in two parts. Hers: large, in full color, and what she wears comes first and is as wide as it takes to fill the last row.
// Still to find: smaller, on charcoal, only her outline in the outfit's ink. Each has its whole name under it.
import { POSTER } from '../../data/numbered-places.js';
import { cards } from '../../state/collection/collection.js';
import { inkColor } from '../../ui/app-element.js';
import { feel } from '../../ui/touch-feel.js';
import { goHome } from '../../ui/open-screen.js';
import { onEach } from '../../ui/buttons.js';
import { hangPictures } from './grid-pictures.js';
import { openFromGrid } from './grid-zoom.js';
import { outfitsInOrder } from './outfit-order.js';
import { hurryPictures } from './outfit-pictures.js';

const COLUMNS = 120; // of the grid in wardrobe.css: every number of outfits in a row divides it

/** How many stand in a row: for hers and for the ones to find, each [upright, on its side]. */
function rowLengths(hers, toFind) {
  const few = hers < 4 ? 3 : hers < 13 ? 4 : 5;
  return [toFind ? [few, hers < 7 ? 6 : 10] : [5, 10], [toFind > 18 ? 6 : toFind > 8 ? 5 : 4, 10]];
}
const rowsOf = (count, inRow) => Math.ceil(count / inRow);

const LONG_NAME = 16; // letters. A longer one is written smaller beside her, and has the place of the tick, too

function tile(outfit, { isOn, inRow: [upright, onSide], wide = [1, 1] }) {
  const isHers = cards.own(outfit.id),
    isNew = cards.isNew(outfit.id),
    [width, widthOnSide] = wide,
    state = isOn ? ', wearing it' : isNew ? ', new' : isHers ? ', yours' : ', not found yet',
    classes = [
      isHers ? 'own' : 'no',
      width > 1 && 'wide',
      widthOnSide > 1 && 'wide2',
      isOn && 'on',
      outfit.name.length > LONG_NAME && 'long',
    ].filter(Boolean),
    worn = isOn ? `<em>Wearing<b>${outfit.id === 'none' ? 'nothing' : outfit.name}</b></em>` : '';
  return `<button class="${classes.join(' ')}" data-o="${outfit.id}" style="--c:${inkColor(outfit.ink)};--a:${(COLUMNS / upright) * width};--b:${(COLUMNS / onSide) * widthOnSide}" aria-label="${outfit.name}${state}">${worn}${isNew ? '<strong>New</strong>' : ''}<small>${outfit.name}</small></button>`;
}
const heading = (text, count) => `<h2>${text}<b>${count}</b></h2>`;

function gridHtml(hers, toFind) {
  const [hersInRow, toFindInRow] = rowLengths(hers.length, toFind.length),
    fillsRow = inRow => inRow - ((hers.length - 1) % inRow),
    rows = [
      `--ra:${rowsOf(hers.length, hersInRow[0])}`,
      `--rb:${rowsOf(hers.length, hersInRow[1])}`,
      `--ma:${rowsOf(toFind.length, toFindInRow[0]) || 1}`,
      `--mb:${rowsOf(toFind.length, toFindInRow[1]) || 1}`,
      `--md:${rowsOf(toFind.length, 5) || 1}`,
    ].join(';'),
    hersHtml = hers
      .map((outfit, i) =>
        tile(outfit, i ? { inRow: hersInRow } : { isOn: true, inRow: hersInRow, wide: hersInRow.map(fillsRow) }),
      )
      .join(''),
    toFindHtml = toFind.map(outfit => tile(outfit, { inRow: toFindInRow })).join('');
  return `<div class="suits ${toFind.length ? '' : 'full'}" role="group" aria-label="Outfits" style="${rows}">${heading('Found', hers.length - 1)}${hersHtml}${toFind.length ? heading('Still to find', toFind.length) + toFindHtml : ''}</div>`;
}

/** The view for go('wardrobe'). */
export function outfitGrid() {
  const outfits = outfitsInOrder(),
    hers = outfits.filter(outfit => cards.own(outfit.id)),
    toFind = outfits.filter(outfit => !cards.own(outfit.id)),
    all = outfits.length - 1; // Pepper as she is isn't counted
  return {
    ink: 'k',
    cls: 'grid',
    title: toFind.length ? `${hers.length - 1} of ${all} outfits` : `All ${all} outfits`,
    note: toFind.length
      ? 'Tap one to try it on and see how to get it.'
      : 'She has every single one. Tap one to try it on.',
    start: () => goHome(POSTER.outfits),
    body: gridHtml(hers, toFind),
    wire: page => {
      hangPictures(page.querySelector('.suits'));
      onEach(page, '[data-o]', button => {
        feel('light', 1);
        openFromGrid(button);
      });
      page.querySelectorAll('[data-o]').forEach(button => {
        button.onpointerdown = () => hurryPictures(button.dataset.o);
      });
    },
  };
}
