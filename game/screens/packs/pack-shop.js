// The pack shop: where its parts come together. start/test-names.js loads this file the first time somebody needs a pack.
//
//   the screens            pack-grid.js, pack-close-up.js (the two layers of #packs, with pack-zoom.js between them and pack-strip.js for the swiping),
//                          treats-and-stars.js, haul-page.js, and odds-sheet.js
//   opening a pack         open-pack.js, in the frame of opening-iframe.js, which opening-ahead.js gets ready before the tap
//   what all of them know  pack-shop-state.js. What they say about a pack: pack-words.js
//
// Here is only what listens to the whole page.
import { E } from '../../state/game.js';
import { $ } from '../../lib/dom.js';
import { whenIdle } from '../../lib/waiting.js';
import { VIEW } from '../../ui/open-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onResize } from '../../ui/window-size.js';
import { onShow } from '../../ui/show-screen.js';
import './haul-page.js';
import './treats-and-stars.js';
import { leaveFrame, prepareSoon } from './opening-ahead.js';
import { frameInsets, holdFrame, tellFrame } from './opening-iframe.js';
import { closeUpView } from './pack-close-up.js';
import { gridView, loadGridFronts } from './pack-grid.js';
import { NEAR_PACKS, shop } from './pack-shop-state.js';

// What others ask this module for, once it has loaded: a pack from the row of treats, and the present of a new player.
export { openFromRow, openPresent } from './open-pack.js';

/** Every pack at once: go('packs'). One of them up close: go('packs', 4). from: what the X does there, for whoever sent the player. */
VIEW.packs = (pack, from) => (pack == null ? gridView(from) : closeUpView(pack, from));

// Fetched while nothing else is going on, so the grid is whole in its first frame.
whenIdle(loadGridFronts, 2500, 400);

/* ---------- something changed while the packs are seen ---------- */

const countAgain = () => {
  if (currentScreen.id === 'packs') $('#packs').again?.();
};
E.on('cards', () => {
  shop.counts++;
  if (!shop.isPaying) countAgain();
});
E.on('people', countAgain);
addEventListener('online', countAgain);
addEventListener('offline', countAgain);

onResize(() => {
  if (currentScreen.id === 'packs') $('#packs').sized?.();
  else if (currentScreen.id === 'open') {
    const { st, sb } = frameInsets(); // turned: the notch is somewhere else now
    tellFrame({ do: 'fit', st, sb });
  }
});

/* ---------- when the frame for the opening comes, waits and goes ---------- */

for (const type of ['scroll', 'touchmove', 'pointermove', 'pointerdown'])
  document.addEventListener(type, holdFrame, { capture: true, passive: true });

onShow(id => {
  holdFrame();
  if (!NEAR_PACKS.has(id)) {
    if (!shop.opening) leaveFrame();
  } else if (id !== 'open') prepareSoon(shop.pack, id === 'packs' ? 350 : 700); // another screen moves longer
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!shop.opening) leaveFrame();
    return;
  }
  if (!NEAR_PACKS.has(currentScreen.id)) return;
  if (!shop.isCloseUp) countAgain(); // it may be another day
  prepareSoon(shop.pack);
});
