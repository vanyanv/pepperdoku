// What Pepper notices: a finger, a key, a stroke, a win. And after a while without any of it she dozes off.
import { BLACK } from '../data/inks.js';
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { rig } from './living-pepper.js';
import { flickEars, mood } from './pepper-mood.js';
import { boxOf } from './places.js';
import { sky } from './sky-canvas.js';

const SHE_LOOKS = 1400, // ms after a touch
  DOZES_AFTER = 14000,
  SNORE = 900; // from one Z to the next

/* ---------- what she notices ---------- */
let isHeld = false; // a finger that rests on the glass keeps her eyes on it
function notice(event) {
  if (!moves.on) return;
  rig.makeWay();
  rig.look(event.clientX, event.clientY, isHeld ? 60000 : SHE_LOOKS, false);
  awake();
}
function letGo() {
  if (!isHeld) return;
  isHeld = false;
  mood.heldUntil = Math.min(mood.heldUntil, performance.now() + SHE_LOOKS);
}
addEventListener('pointermove', notice, { passive: true });
addEventListener(
  'pointerdown',
  event => {
    isHeld = true;
    notice(event);
  },
  { passive: true },
);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, letGo, { capture: true, passive: true });
addEventListener('keydown', () => moves.on && awake(), { passive: true });
new MutationObserver(() => {
  mood.isHappy = !!$('.petted');
}).observe($('#pager'), { subtree: true, attributes: true, attributeFilter: ['class'] });
E.on('win', awake);

/* ---------- dozing off ---------- */
let touchedAt = 0,
  dozeTimer = 0,
  snoring = 0;
/** Gives whether she was asleep. */
function stopSleeping() {
  clearInterval(snoring);
  snoring = 0;
  const wasSleepy = mood.isSleepy;
  mood.isSleepy = false;
  return wasSleepy;
}
/** Somebody is there. One timer for however many moves of a finger. */
export function awake() {
  touchedAt = performance.now();
  if (stopSleeping()) flickEars(0.2);
  dozeTimer ||= setTimeout(tired, DOZES_AFTER);
}
function tired() {
  dozeTimer = 0;
  const left = DOZES_AFTER - (performance.now() - touchedAt);
  if (isHeld && moves.on) {
    awake();
    return;
  }
  if (!moves.on || !rig.isRunning || !/^(play|home)$/.test(currentScreen.id)) return;
  if (left > 30) {
    dozeTimer = setTimeout(tired, left);
    return;
  }
  mood.isSleepy = true;
  snoring = setInterval(snore, SNORE);
}
/** A Z rises from her head. */
function snore() {
  if (!rig.isRunning || !mood.isSleepy) {
    stopSleeping();
    return;
  }
  const box = boxOf(rig.host),
    x = box.x + box.w * 0.66,
    y = box.y + box.h * 0.24;
  sky.add(1900, (context, part) => {
    if (!rig.isRunning) return;
    context.globalAlpha = part > 0.75 ? (1 - part) * 4 : 1;
    context.translate(x + Math.sin(part * 7) * 9 + part * 24, y - 66 * part);
    context.rotate(-0.15);
    context.font = `900 ${18 + 16 * part}px Anybody,sans-serif`;
    context.lineWidth = 6;
    context.lineJoin = 'round';
    context.strokeStyle = BLACK;
    context.fillStyle = '#fff';
    context.strokeText('Z', 0, 0);
    context.fillText('Z', 0, 0);
  });
}
rig.watch({ runs: awake, rests: stopSleeping });
