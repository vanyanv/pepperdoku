// How many cards a page takes. Each screen with such a page asks here, and is built anew when another number fits: a turned phone, or a window of another size.
import { roomOnScreen } from '../../ui/pages.js';
import { currentScreen } from '../../ui/current-screen.js';
import { scaled } from '../../ui/text-size.js';
import { onResize } from '../../ui/window-size.js';

/** What lies above the cards. The same heights are in ui/styles/pages.css and belong together: the tabs, and the buttons for the order. */
export const TABS_HEIGHT = () => scaled(16) + 40,
  ORDER_HEIGHT = () => Math.max(48, scaled(17) * 1.3) + 5;

const EDGES = 20, // px around a page, and between two cards. Also in pages.css
  GAP = 8,
  CARD_SHAPE = 1.42, // height for each px of width
  SQUAREST = 1.12, // flatter than that, and the name is cut off
  TALLEST = 1.45,
  NARROWEST = 78,
  GOOD_WIDTH = 125,
  SMALL_WIDTH = 88, // for everything at once: on a phone, and where there is more room
  SMALL_WIDTH_WIDE = 118,
  WIDE_PAGE = 700,
  MOST = { columns: 7, rows: 5 },
  MOST_SMALL = { columns: 11, rows: 6 },
  TOO_SMALL_FOR_ALL = { columns: 3, rows: 1, height: 150 };

/** The pair of columns and rows that comes closest to a card of the right shape and width, and leaves the least empty. */
function bestGrid([width, height], isSmall) {
  const smallWidth = width < WIDE_PAGE ? SMALL_WIDTH : SMALL_WIDTH_WIDE,
    wanted = isSmall ? smallWidth : GOOD_WIDTH,
    most = isSmall ? MOST_SMALL : MOST;
  let best = null;
  for (let columns = 3; columns <= most.columns; columns++)
    for (let rows = 1; rows <= most.rows; rows++) {
      const cardWidth = (width - EDGES - GAP * (columns - 1)) / columns,
        cardHeight = (height - EDGES - GAP * (rows - 1)) / rows,
        shape = cardHeight / cardWidth;
      if (cardWidth < NARROWEST || shape < SQUAREST) continue;
      const faults =
        Math.abs(Math.log(shape / CARD_SHAPE)) +
        0.6 * Math.abs(Math.log(cardWidth / wanted)) -
        0.12 * Math.log(columns * rows);
      if (!best || faults < best.faults)
        best = { faults, columns, rows, height: Math.round(Math.min(cardHeight, cardWidth * TALLEST)) };
    }
  return best || TOO_SMALL_FOR_ALL;
}

/** Screen id -> { key, measure, rebuild } for the screens that were built with a grid that still fits. */
const built = new Map();

/**
 * The grid for a screen that is being built: { columns, rows, height, perPage }.
 * above(): px over the cards. isSmall: smaller cards, for everything at once. rebuild(): builds the screen anew
 */
export function gridFor(screenId, { above = () => 0, isSmall = false, rebuild }) {
  const measure = () => {
    const room = roomOnScreen(above()),
      grid = bestGrid(room, isSmall),
      perPage = grid.columns * grid.rows;
    return { ...grid, perPage, key: `${perPage}|${room}` };
  };
  const grid = measure();
  built.set(screenId, { key: grid.key, measure, rebuild });
  return grid;
}
/** Does the page a screen was left with still fit the window? */
export const isGridCurrent = screenId => built.has(screenId);

onResize(() => {
  const here = built.get(currentScreen.id);
  built.clear(); // whatever lies behind this screen is built anew when somebody comes back
  if (!here) return;
  built.set(currentScreen.id, here);
  if (here.measure().key !== here.key) here.rebuild();
});

const BARE_BELOW = 150, // px of height: no room for the marks on an empty place
  LOW_BELOW = 178;
function sizeClass(height) {
  if (height < BARE_BELOW) return ' bare';
  return height < LOW_BELOW ? ' low' : '';
}
/** One page of cards. tiles: html of each */
export const gridPage = ({ columns, rows, height }, tiles) =>
  `<div class="pg-grid${sizeClass(height)}" style="--n:${columns};--r:${rows};--h:${height}px">${tiles.join('')}</div>`;
