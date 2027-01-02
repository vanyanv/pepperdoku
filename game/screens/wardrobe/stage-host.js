// Pepper alive, in the place her outfit belongs to: one picture made by the graphics chip, behind everything else on the page of an outfit.
// Where that can't be done the poster stays.
import { pacer } from '../../graphics/draw-pace.js';
import { $ } from '../../lib/dom.js';
import { wait, within } from '../../lib/waiting.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { currentScreen } from '../../ui/current-screen.js';
import { calm } from '../../ui/display-mode.js';
import { afterPaint } from '../../ui/after-paint.js';
import { moves } from '../../ui/motion-slot.js';
import { untilDrawn, whenZoomIsOver } from './grid-zoom.js';
import { loadStage, stopPosterLight } from './poster-life.js';

const FADE_IN = 900, // milliseconds
  POSTER_FIRST = 150, // the light on the poster gets so long to begin before the chip has other work
  // When the page was left the chip gets its memory back a moment later, not while the next page moves
  GIVE_BACK_AFTER = 1000,
  GIVE_BACK_WHEN_REMOVED = 450;

const removePictures = pictures =>
  pictures.then(
    list => list.forEach(bitmap => bitmap.close?.()),
    () => {},
  );

/**
 * @param {HTMLElement} page the screen of an outfit
 * @returns {{ show: (id: string, startLight: () => Promise) => Promise, press: (event: PointerEvent, isDown: boolean) => void, burst: () => void, done: Promise | null }}
 *   show puts an outfit there and takes the old one away when the new one is drawn. done: over when she stands there, or never will
 */
export function createStageHost(page) {
  const room = document.createElement('div'),
    pace = pacer('stage'),
    sheet = $('#sheet');
  room.className = 'scene';
  room.setAttribute('aria-hidden', 'true');
  page.querySelector('.in').prepend(room);
  let now = null, // { stage, id }: who stands there
    turn = 0, // counts the calls of show: only the last one goes on
    timer = 0,
    fadeStart = 0,
    shown = 0, // how much of her is there, 0 to 1
    width = 0,
    height = 0,
    leaving = 0;

  const isHere = () => room.isConnected && currentScreen === page,
    isCovered = () => document.hidden || page.inert || !sheet.hidden,
    fitTo = stage => stage.size(width, height, pace.dots('stage'));
  function measure() {
    width = room.clientWidth;
    height = room.clientHeight;
    if (now) fitTo(now.stage);
  }
  const sizes = new ResizeObserver(measure),
    cover = new MutationObserver(wake);

  function end() {
    cancelAnimationFrame(timer);
    timer = 0;
    turn++;
    now?.stage.dispose();
    now = null;
    sizes.disconnect();
    cover.disconnect();
    document.removeEventListener('visibilitychange', wake);
    room.remove();
  }
  /** While nobody sees it not even a frame is asked for, and here it is told when to go on. She's built anew when somebody comes back. */
  function wake() {
    if (!isHere()) {
      leaving ||= setTimeout(end, room.isConnected ? GIVE_BACK_AFTER : GIVE_BACK_WHEN_REMOVED);
      return;
    }
    if (now && !timer && !isCovered()) {
      fadeStart = 0;
      timer = requestAnimationFrame(draw);
    }
  }
  function fadeIn(time) {
    fadeStart ||= time - shown * FADE_IN;
    shown = Math.min(1, (time - fadeStart) / FADE_IN);
    now.stage.reveal(1 - (1 - shown) ** 2);
    if (shown === 1 && pieceById(now.id).r) now.stage.burst();
  }
  function draw(time) {
    timer = 0;
    if (!isHere()) return wake();
    if (isCovered() || !now) return undefined;
    timer = requestAnimationFrame(draw);
    if (shown < 1) fadeIn(time);
    if (!calm.matches) {
      pace.frame(time, 'stage');
      fitTo(now.stage);
    }
    now.stage.render(time);
    return undefined;
  }

  /** The chip could not draw this one: the poster is back. */
  function showPoster() {
    now?.stage.dispose();
    now = null;
    room.replaceChildren();
    page.classList.remove('alive');
  }
  function changeTo(stage, id, canvas) {
    const old = now;
    now = { stage, id };
    measure();
    shown = calm.matches ? 1 : 0;
    fadeStart = 0;
    stage.render(performance.now());
    room.append(canvas);
    page.classList.add('alive');
    for (const other of [...room.children]) if (other !== canvas) other.remove();
    wake();
    afterPaint(() => {
      moves.rest?.();
      stopPosterLight();
      old?.stage.dispose();
    });
  }

  /** The pictures come at once. What the page itself has to do waits until everything lies still, one piece in a frame. */
  async function show(id, startLight) {
    const mine = ++turn,
      isMine = () => mine === turn && isHere();
    let pictures = null,
      stage = null,
      tellDone;
    me.done = new Promise(done => (tellDone = done));
    try {
      const { ahead, mountOutfit } = await loadStage();
      if (!isMine()) return;
      pictures = ahead(id);
      await whenZoomIsOver();
      await within(startLight(), POSTER_FIRST);
      await untilDrawn();
      if (!isMine()) return;
      const canvas = document.createElement('canvas');
      stage = mountOutfit(canvas, id, {
        pics: pictures,
        pause: () => wait(0),
        revealed: calm.matches ? 1 : 0,
      });
      pictures = null; // they are the stage's now
      const canDraw = await stage.ready;
      if (!canDraw && mine === turn) showPoster();
      if (!canDraw || !isMine()) return;
      fitTo(stage);
      stage.render(performance.now());
      await untilDrawn(); // the first look takes longest, so nothing else happens in that frame
      if (!isMine()) return;
      const ready = stage;
      stage = null;
      changeTo(ready, id, canvas);
    } catch {
      if (mine === turn) page.classList.remove('alive');
    } finally {
      stage?.dispose();
      if (pictures) removePictures(pictures);
      tellDone();
    }
  }
  /** The finger is a lamp, and she leans towards it. */
  function press(event, isDown) {
    const box = room.getBoundingClientRect(),
      x = (event.clientX - box.left) / box.width,
      y = (event.clientY - box.top) / box.height;
    now?.stage.press(x, y, isDown);
    if (isDown) now?.stage.tilt(x * 2 - 1, y * 2 - 1);
    else now?.stage.tilt(null);
  }

  sizes.observe(room);
  cover.observe(page, { attributes: true, attributeFilter: ['inert', 'hidden'] });
  cover.observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', wake);
  const me = { done: null, show, press, burst: () => now?.stage.burst() };
  return me;
}
