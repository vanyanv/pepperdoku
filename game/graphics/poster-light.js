// Brings what Pepper wears on the poster in the wardrobe to life: her clothes shimmer, and light is around her. Only light, on top of her picture.
// There is never more than one, and it gives the chip back soon after the last one. The poster is complete without it, so whenever it can't be drawn,
// or shouldn't move, nobody misses anything.
import { outfitPicture } from '../art.js';
import { lessMotion } from '../lib/less-motion.js';
import { afterFrame, wait } from '../lib/waiting.js';
import { pacer } from './draw-pace.js';
import {
  chip,
  closeChip,
  drawOutline,
  getReady,
  hasChip,
  hasProgram,
  openChip,
  outlineReady,
  programOf,
  quietMoment,
  sendPicture,
  wanted,
} from './poster-chip.js';
import { bindTexture } from './webgl-programs.js';

const KEEP = 6000, // milliseconds the chip is kept after the last outfit
  SHORTEST_FRAME = 9, // milliseconds. 120 frames a second would be twice the work for nothing; 90 and 100 stay as they are, half of that is under 60
  MOST_DOTS = 7.5e5,
  MOST_DENSITY = 0.6,
  SMALL_PICTURE = 500; // dots wide. A picture on the page that is smaller is not the sharp one

let now = null, // the one that moves
  resting = 0, // timer
  stay = null, // () => true while the page that asked for it (see ready) is still there
  turn = 0; // counts the calls of ready: only the last one goes on

const mayMove = () => !lessMotion() && !navigator.connection?.saveData && hasChip();
const stopNow = () => now?.stop();

/** Gives everything back, unless something moves or the page that asked for it is still there. */
function restNow() {
  if (now) return;
  if (stay?.()) {
    resting = setTimeout(restNow, KEEP);
    return;
  }
  stay = null;
  turn++;
  closeChip();
}
function restLater() {
  clearTimeout(resting);
  resting = setTimeout(restNow, KEEP);
}
function warn(e) {
  if (e.message?.includes('ERROR')) console.warn(e.message); // the chip did not understand a program. That an outfit is gone is no news
}

/**
 * The wardrobe says early what it is about to show, so that it moves the moment it is there.
 * piece: the outfit somebody just asked for. near: the ones next to it, whose pictures are on the way anyway. all: every outfit it has, for their programs.
 * isHere: true while the page is there, the chip is kept that long. Only `piece` is hurried, the others wait for when(): until then something bigger is being built.
 */
export async function ready(piece, near, all, isHere, when) {
  if (!mayMove()) return;
  const mine = ++turn,
    isMine = () => mine === turn && isHere(),
    wants = other => other.world && isMine(),
    alive = [piece, ...near].filter(other => other.world);
  stay = isHere;
  wanted.first = piece.id;
  restLater();
  wanted.pictures = [...(now ? [now.piece] : []), ...alive].map(other => outfitPicture(other.id));
  try {
    if (piece.world) {
      if (!chip.gl) {
        await afterFrame();
        if (!isMine() || !openChip(stopNow)) return;
      }
      await getReady(piece).catch(() => {});
    }
    await when?.();
    if (!isMine() || !openChip(stopNow)) return;
    await quietMoment();
    for (const other of near) if (wants(other)) await getReady(other).catch(() => {});
    await buildAll(
      all.filter(other => other.world && !hasProgram(other)),
      wants,
    );
  } catch (e) {
    warn(e);
  }
}
/** Three at a time: most of it is waiting. */
async function buildAll(left, wants) {
  const work = async () => {
    while (left.length) {
      await quietMoment();
      const piece = left.shift();
      if (!piece || !wants(piece) || !chip.gl) return;
      await programOf(piece);
    }
  };
  await Promise.all([work(), work(), work()]);
}

const pace = pacer('living');

/** Draws into the chip's canvas. look and textures: see getReady */
function drawLight({ canvas, gl }, { look, textures }, [width, height], tilt, seconds) {
  const density = Math.min(pace.dots('living', MOST_DENSITY), Math.sqrt(MOST_DOTS / (width * height))),
    w = Math.max(1, Math.round(width * density)),
    h = Math.max(1, Math.round(height * density));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.useProgram(look.program);
  textures.forEach((texture, slot) => bindTexture(gl, slot, texture));
  gl.uniform2f(look.tilt, tilt[0], tilt[1]);
  gl.uniform1f(look.time, seconds % 600);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/** Tells `changed` when the host may have come into sight or left it. Under a sheet it stands still, from its first moment: the page gets inert only when the sheet lies still. */
function watchSight(host, changed, left) {
  const page = host.closest('.scr'),
    sheet = document.querySelector('#sheet');
  let isSeen = true;
  const sight = new IntersectionObserver(([entry]) => {
      isSeen = entry.isIntersecting;
      if (isSeen) changed();
    }),
    cover = new MutationObserver(() => {
      changed();
      if (page?.hidden) setTimeout(() => page.hidden && left(), KEEP);
    });
  return {
    isAway: () => !isSeen || document.hidden || page?.inert || (sheet && !sheet.hidden),
    start() {
      sight.observe(host);
      if (page) cover.observe(page, { attributes: true, attributeFilter: ['inert', 'hidden'] });
      if (sheet) cover.observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
      document.addEventListener('visibilitychange', changed);
    },
    stop() {
      sight.disconnect();
      cover.disconnect();
      document.removeEventListener('visibilitychange', changed);
    },
  };
}

/** On a slow line the page shows a small picture of her first: then that one moves until the sharp one is here. Undefined when there is none. */
const smallPicture = host =>
  [...host.querySelectorAll('img')].find(
    image => image.complete && image.naturalWidth && image.naturalWidth < SMALL_PICTURE,
  );

/**
 * Brings an outfit to life inside `host`, the poster. It stops by itself when the host leaves the page.
 * @returns {{ stop: () => void, tilt: (x: number, y: number) => void, first: Promise<void> } | null} first: it moves, or it never will. Null: there is nothing to move
 */
export function live(host, piece) {
  stopNow();
  if (!piece.world || !mayMove()) return null;
  clearTimeout(resting);
  let tellFirst;
  const first = new Promise(done => (tellFirst = done)),
    me = { piece, first, stop, tilt: (x, y) => (held = x || y ? [x, y] : null) },
    isNow = () => now === me,
    tilt = [0, 0],
    size = [0, 0];
  let held = null, // how the phone is held
    gl = null,
    shown = null, // what is drawn, see getReady
    isOn = false,
    isDrawn = false,
    timer = 0,
    last = 0;
  now = me;
  const sight = watchSight(host, wake, () => isNow() && stop()),
    sizes = new ResizeObserver(([entry]) => {
      size[0] = entry.contentRect.width;
      size[1] = entry.contentRect.height;
      if (!isOn || isDrawn || !isNow()) return;
      cancelAnimationFrame(timer);
      draw(performance.now()); // the first one, in this same frame
    });

  function wake() {
    if (isOn && !timer && isNow() && !sight.isAway()) timer = requestAnimationFrame(draw);
  }
  function stop() {
    tellFirst();
    if (isNow()) now = null;
    cancelAnimationFrame(timer);
    timer = 0;
    isOn = false;
    sizes.disconnect();
    sight.stop();
    host.classList.remove('alive');
    if (chip.canvas?.parentNode === host) chip.canvas.remove();
    if (!now) restLater();
  }
  function draw(time) {
    timer = 0;
    if (!isNow()) return;
    if (!host.isConnected || lessMotion()) return stop();
    if (sight.isAway()) return;
    timer = requestAnimationFrame(draw);
    if (time - last < SHORTEST_FRAME || !size[0]) return;
    pace.frame((last = time), 'living'); // a slow phone gets fewer dots, not fewer pictures
    const seconds = time / 1000,
      to = held || [Math.sin(seconds * 0.9) * 0.62, Math.sin(seconds * 0.63 + 1) * 0.5];
    for (const i of [0, 1]) tilt[i] += (to[i] - tilt[i]) * (held ? 0.22 : 0.06);
    drawLight(chip, shown, size, tilt, seconds);
    if (isDrawn) return;
    isDrawn = true;
    tellFirst();
    host.classList.add('alive');
    last = time + 60; // her picture is new on the screen, too: a second frame right behind it would make the page wait for it
  }
  function start() {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT); // the last outfit is still on it
    host.append(chip.canvas);
    sizes.observe(chip.canvas);
    sight.start();
    isOn = true;
    wake();
  }
  const isMine = () => isNow() && host.isConnected && chip.gl === gl;

  /** Moves the small picture that is on the page already, until `sharp` is ready. */
  async function startWithSmall(image, sharp, isSharp) {
    const look = await programOf(piece),
      shines = piece.kind - 10 > 1;
    if (shines) await outlineReady(gl);
    if (isSharp() || !isMine()) return;
    const picture = sendPicture(gl, image),
      textures = shines ? [undefined, picture, drawOutline(gl, picture)] : [undefined, picture],
      mine = gl;
    shown = { look, textures };
    start();
    sharp
      .catch(() => {})
      .then(() => {
        if (chip.gl === mine) for (const texture of textures) if (texture) mine.deleteTexture(texture);
      });
  }
  async function begin() {
    if (!chip.gl) {
      await afterFrame();
      if (!isNow()) return;
      if (!openChip(stopNow)) return stop();
    }
    gl = chip.gl;
    const sharp = getReady(piece);
    let isSharp = false;
    sharp.catch(() => {}).then(() => (isSharp = true));
    await Promise.race([sharp, afterFrame()]);
    for (let image; !isSharp && isMine(); await Promise.race([sharp, wait(50)]))
      if ((image = smallPicture(host))) {
        await startWithSmall(image, sharp, () => isSharp);
        break;
      }
    shown = await sharp;
    if (!isMine()) return stop();
    if (!isOn) start();
  }

  wanted.first = piece.id;
  const address = outfitPicture(piece.id);
  if (!wanted.pictures.includes(address)) wanted.pictures = [address];
  begin().catch(e => {
    warn(e);
    stop();
  });
  return me;
}
