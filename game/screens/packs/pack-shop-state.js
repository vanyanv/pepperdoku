// What the files of the pack shop have to know of each other: which pack is seen, which one is being opened, and where the player goes from here.
//
// The screen #packs has two layers: the grid with every pack (.pk-all), and one pack up close (.pk-one). Whichever isn't seen is built while nothing else
// is going on, laid out and moved aside (.off), so a tap only swaps them: building the other one in the tap took a tenth of a second on a slow phone.
// Both set the sizes for themselves (pack-close-up.css), so the change of screen doesn't reach what is in them.
import { $ } from '../../lib/dom.js';
import { whenIdle } from '../../lib/waiting.js';
import { currentScreen } from '../../ui/current-screen.js';
import { goHome } from '../../ui/open-screen.js';

/**
 *   pack        the number of the pack that was seen up close or opened last
 *   isCloseUp   one pack fills the screen, not the grid
 *   visit       a new number each time #packs shows something else: what was still being built for the one before stops
 *   counts      goes up whenever treats, stars or cards change: a layer that isn't seen may be older
 *   leaveTo     where the X on the grid leads when that isn't Cards: a function. With isRow, a row of treats sent the player here, and main is the big button after the pack
 *   next        how it goes on after this pack, for whoever sent the player here: { main: [words, fn], back: fn }, or null
 *   isPaying    the pack is being paid for this moment: #packs doesn't count again while it is being left
 *   opening     the pack on its way or in the frame, or null. Before the server has answered: { pack, isAsked, isSkipped }, then the same as haul
 *   haul        what the last pack held: { pack, got, stars, back }
 */
export const shop = {
  pack: 0,
  isCloseUp: false,
  visit: 0,
  counts: 0,
  leaveTo: null,
  next: null,
  isPaying: false,
  opening: null,
  haul: null,
};

/** Screens around a pack: on them the frame for the opening stays, and coming from one of them the X on the grid leads where it did. 'one' is a single card. */
export const NEAR_PACKS = new Set(['gift', 'packs', 'open', 'haul', 'treats', 'stars', 'one']);

/** To the home screen with the cards in front. */
const CARDS_PAGE = 3;
export const goToCards = () => goHome(CARDS_PAGE);

export const gridLayer = () => $('#packs>.in>.pk-all');
export const closeUpLayer = () => $('#packs>.in>.pk-one');
/** Is #packs on the screen with a layer in it, so that the next one only has to take its place? */
export const hasLayers = () => currentScreen.id === 'packs' && !!(gridLayer() || closeUpLayer());

/** One element from its html. */
export function makeElement(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild;
}

/** The slab grows with its note. A layer remembers by how much while the other one is seen: another height would style and lay out all of it anew. */
export function keepSlabHeight(layer, more) {
  if (layer.more === more) return;
  layer.more = more;
  layer.style.setProperty('--more', more);
}
/** The height the slab has now is the one this layer keeps. */
export const keepSlabOf = (screen, layer) => keepSlabHeight(layer, screen.style.getPropertyValue('--more') || '0px');

/** In a quiet moment. */
export const inQuiet = work => whenIdle(work, 1500, 60);
/** Before each small piece of work that is done ahead. The pause leaves the frame of the opening time to get ready, too. */
export const quietMoment = () => new Promise(done => setTimeout(() => inQuiet(done), 90));
