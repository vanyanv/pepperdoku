// A finger or the arrow keys on the page of an outfit: sideways for the next one, a tap for sparks, and while it is down it is a lamp.
const SWIPE = 40, // CSS pixels
  TAP = 8;

/** open: the page, see outfit-page.js */
export function wireFingers(open) {
  const { page, outfits, stage, heads } = open;
  const step = by => {
    const at = outfits.findIndex(outfit => outfit.id === open.id);
    open.show(outfits[(at + by + outfits.length) % outfits.length].id);
  };
  let startX = null;
  page.onpointerdown = e => {
    startX = e.target.closest('button,.rail,.slab') ? null : e.clientX;
    if (startX !== null) stage.press(e, true);
  };
  page.onpointermove = e => {
    if (startX !== null) stage.press(e, true);
  };
  page.onpointerup = e => {
    if (startX === null) return;
    const way = Math.abs(e.clientX - startX),
      isToLeft = e.clientX < startX;
    startX = null;
    stage.press(e, false);
    if (way < TAP) stage.burst();
    if (way > SWIPE) step(isToLeft ? 1 : -1);
  };
  page.onpointercancel = e => {
    if (startX !== null) stage.press(e, false);
    startX = null;
  };
  page.onkeydown = e => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const wasInRow = heads.hasFocus();
    step(by);
    if (wasInRow) heads.focus(open.id);
  };
}
