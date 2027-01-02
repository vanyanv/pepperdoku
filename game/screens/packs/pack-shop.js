// The pack shop: where its parts come together. ui/screens.js loads this file the first time somebody needs a pack.
//
//   the screens            pack-grid.js, pack-close-up.js (the two layers of #packs, with pack-zoom.js between them and pack-strip.js for the swiping),
//                          treats-and-stars.js, haul-page.js, and odds-sheet.js
//   opening a pack         open-pack.js, in the frame of opening-iframe.js, which opening-ahead.js gets ready before the tap
//   what all of them know  pack-shop-state.js. What they say about a pack: pack-words.js
//
// Here is only what listens to the whole page.
import { E } from '../../state/game.js';
import { $ } from '../../lib/dom.js';
import { VIEW, cur, onResize, onShow } from '../../ui/screens.js';
import './haul-page.js';
import './treats-and-stars.js';
import { leaveFrame, prepareSoon } from './opening-ahead.js';
import { frameInsets, holdFrame, tellFrame } from './opening-iframe.js';
import { closeUpView } from './pack-close-up.js';
import { gridView } from './pack-grid.js';
import { NEAR_PACKS, shop } from './pack-shop-state.js';

// Old names, until welcome.js and treat-row.js use the new ones.
export { openFromRow as pickNow, openPresent as present, prepareOpening as wrap } from './open-pack.js';

/** Every pack at once: go('packs'). One of them up close: go('packs', 4). from: what the X does there, for whoever sent the player. */
VIEW.packs = (pack, from) => (pack == null ? gridView(from) : closeUpView(pack, from));

/* ---------- something changed while the packs are seen ---------- */

const countAgain = () => {
  if (cur.id === 'packs') $('#packs').again?.();
};
E.on('cards', () => {
  shop.counts++;
  if (!shop.isPaying) countAgain();
});
E.on('people', countAgain);
addEventListener('online', countAgain);
addEventListener('offline', countAgain);

onResize(() => {
  if (cur.id === 'packs') $('#packs').sized?.();
  else if (cur.id === 'open') {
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
  if (!NEAR_PACKS.has(cur.id)) return;
  if (!shop.isCloseUp) countAgain(); // it may be another day
  prepareSoon(shop.pack);
});
