// The quilt is sewn together: every patch drops into its place, under the marks that are already there. A finger on the board ends it at once.
import { $, $$ } from '../lib/dom.js';
import { whenIdle } from '../lib/waiting.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { forgetPlace, landingNow } from './board-now.js';
import { app } from './places.js';
import { cutPatches } from './quilt-patches.js';
import { BOUNCY, HAS_SPRINGS, withoutSprings } from './springs.js';

const { moves } = ui,
  /** ms. spread: between the first patch and the last. drop: how long one falls */
  USUAL = { spread: 120, drop: 260 },
  QUICK = { spread: 80, drop: 170 },
  FADE = 160;

/** How a patch drops into its place: it swings past it once. */
const swing = part => 1 - Math.exp(-6.2 * part) * Math.cos(9.5 * part),
  DROP = HAS_SPRINGS
    ? `linear(${Array.from({ length: 33 }, (_, i) => (i > 31 ? 1 : +swing(i / 32).toFixed(4))).join()})`
    : BOUNCY;

/* ---------- cutting them, ahead of time ---------- */
let ready = null; // the patches of the drawing that is there now, lying on the board unseen
function patchesOf(n) {
  const drawing = $('#art').firstElementChild;
  if (ready?.drawing !== drawing || ready.n !== n) {
    ready?.element.remove();
    ready = { drawing, n, ...cutPatches(n) };
    $('#art').after(ready.element);
  }
  return ready;
}
// board-view.js draws the next board while home, or the poster after a board, is quiet. Then this is cut too, so the tap on Play finds it ready.
let cutting = 0;
function cutAhead() {
  cutting ||= whenIdle(cutNow, 2000, 200);
}
function cutNow() {
  cutting = 0;
  const n = Math.sqrt($$('#cells .c').length);
  if (!moves.on || !$('#play').hidden || !n || !$('#lines').firstElementChild) return;
  try {
    void patchesOf(n).element.clientWidth; // asking lays them out, which then is done, too
  } catch {
    ready = null;
  }
}
// The drawing is made by board-view.js. When that one couldn't be loaded there is none, and everything else has to move all the same: so it is looked for again later.
let isWatching = false;
function watchDrawing() {
  const drawing = !isWatching && $('#art');
  if (!drawing) return;
  isWatching = true;
  new MutationObserver(cutAhead).observe(drawing, { childList: true });
  cutAhead();
}
watchDrawing();
ui.onShow(id => {
  watchDrawing();
  if (id === 'home') setTimeout(cutAhead, 900); // the same board again: nothing is drawn, but the patches were used up
});

/* ---------- sewing ---------- */
let sewing = null; // ends it, within so many ms
export const isSewing = () => !!sewing;
/** Ends it at once, or within so many ms. */
export const finishSewing = (duration = 0) => sewing?.(duration);

/**
 * All of it starts and ends together, and in between the browser does it alone.
 * @param {number} [wait]    ms before the first patch
 * @param {boolean} [quick]  between two boards of a rush, where it is done as soon as the wipe is gone
 * @param {number} [end]     when what moves around it ends, in ms from now
 */
export function sew(wait = 0, quick = false, end = 0) {
  finishSewing();
  if (!moves.on || !E.G || E.G.won || landingNow()) return; // somebody was quicker
  forgetPlace();
  const { patches, element } = patchesOf(E.G.n),
    { spread, drop } = quick ? QUICK : USUAL,
    sewn = wait + Math.max(...patches.map(patch => patch.far)) * spread + drop,
    all = Math.max(end, sewn + FADE);
  ready = null;
  element.style.visibility = '';
  const lines = $('#lines').animate(
    // the patches bring their own lines
    [{ opacity: 0 }, { opacity: 0, offset: sewn / all }, { opacity: 1, offset: sewn / all }, { opacity: 1 }],
    all,
  );
  const drops = patches.map((patch, i) =>
    dropPatch(element.children[i], patch, (wait + patch.far * spread) / all, drop / all, all),
  );
  let fade = element.animate(
    [{ opacity: 1 }, { opacity: 1, offset: sewn / all }, { opacity: 0, offset: (sewn + FADE) / all }, { opacity: 0 }],
    { duration: all, fill: 'forwards' },
  );
  const finish = duration => {
    sewing = null;
    lines.cancel();
    fade.onfinish = null;
    if (!duration) {
      takeAway();
      return;
    }
    fade.cancel();
    fade = element.animate([{ opacity: 1 }, { opacity: 0 }], { duration, fill: 'forwards' });
    fade.onfinish = takeAway;
  };
  const takeAway = () => {
    if (sewing === finish) sewing = null;
    element.remove();
    drops.forEach(animation => animation.cancel());
  };
  sewing = finish;
  fade.onfinish = takeAway;
}
/** start, length: parts of the whole time. */
function dropPatch(element, patch, start, length, duration) {
  const from = `rotate(${patch.turn.toFixed(3)}rad) scale(.25) translateY(${(-4000 / patch.height).toFixed(2)}%)`,
    to = 'rotate(0rad) scale(1) translateY(0%)';
  return element.animate(
    withoutSprings([
      { transform: from, opacity: 0 },
      { transform: from, opacity: 0, offset: start },
      { transform: from, opacity: 1, offset: start, easing: DROP },
      { transform: to, opacity: 1, offset: start + length },
      { transform: to, opacity: 1 },
    ]),
    duration,
  );
}
app.addEventListener(
  'pointerdown',
  event => {
    if (event.target.closest('#board')) finishSewing(90);
  },
  true,
);
