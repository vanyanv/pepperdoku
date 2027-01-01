// The one WebGL2 context that all cards are drawn with, and its programs. A card draws here and copies the picture onto its own canvas.
import { lessMotion } from '../lib/less-motion.js';
import { CARD_VERTEX, cardFragment } from './card-shader.js';
import {
  assignSlots,
  buildWatcher,
  coverWithTriangle,
  failureOf,
  isBuilt,
  startProgram,
  uniformsOf,
  waitUntilBuilt,
} from './webgl-programs.js';

/** The slots of a card's pictures, in this order. */
const SLOTS = ['tArt', 'tBg', 'tGeo', 'tTex', 'tNum', 'tInk', 'tMask', 'tFilm'],
  KEPT = 6, // programs with something alive in them
  BLIND = 500; // how long a program is left alone where nobody can say when it is built

let chip = null,
  starting = null, // the chip while it still builds its first program
  broken = false;

const start = (gl, living) => ({
  ...startProgram(gl, CARD_VERTEX, cardFragment(living)),
  uniforms: null,
  startedAt: performance.now(),
});

/** Asks for the places of a program's inputs, which waits until the chip has built it. False when it can't be used. */
function open(gl, build) {
  const failure = failureOf(gl, build);
  if (failure) {
    console.warn('card: ', failure);
    build.failed = true;
    return false;
  }
  gl.useProgram(build.program);
  build.uniforms = uniformsOf(gl, build.program);
  assignSlots(gl, build.program, SLOTS);
  return true;
}

function begin() {
  if (chip || starting || broken) return;
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
  if (!gl) {
    broken = true;
    return;
  }
  // Pictures and films keep their color numbers as they are. This holds for everything that is sent to this chip.
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  coverWithTriangle(gl);
  starting = { canvas, gl, watcher: buildWatcher(gl), still: start(gl) };
}

function emptyTexture(gl) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  return texture;
}

/**
 * The chip, or null when there is none. The first call may have to wait for it: see wakeCardChip.
 * canvas, gl; still: the program without anything alive; alive: the others, by their text; textures: see card-textures.js; empty: a texture with nothing on it;
 * lost: the phone took the chip away, and the next call gives a new one.
 */
export function cardChip() {
  if (chip || broken) return chip;
  begin();
  if (!starting) return null;
  const { canvas, gl, still, watcher } = starting;
  starting = null;
  if (!open(gl, still)) {
    broken = true;
    return null;
  }
  const mine = {
    canvas,
    gl,
    watcher,
    still,
    alive: new Map(),
    empty: emptyTexture(gl),
    anisotropy: gl.getExtension('EXT_texture_filter_anisotropic'),
    textures: new Map(),
    lost: false,
  };
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    mine.lost = true;
    if (chip === mine) chip = null;
  });
  return (chip = mine);
}

/** The same without holding up the page: waits until the first program is built. Gives false when there is no chip to use. */
export async function wakeCardChip() {
  begin();
  if (starting) await waitUntilBuilt(starting.gl, [starting.still], { step: 25, blind: 400, isGone: () => !starting });
  return !!cardChip();
}

/** The program with what lives in this painting, once it is there. Until then the one without. It is built beside the page. */
export function programFor({ gl, watcher, still, alive }, living) {
  if (!living || lessMotion()) return still;
  const build = alive.get(living);
  if (!build) {
    alive.set(living, start(gl, living));
    if (alive.size > KEPT) {
      const [oldest, old] = alive.entries().next().value;
      alive.delete(oldest);
      gl.deleteProgram(old.program);
    }
    return still;
  }
  if (build.uniforms) return build;
  const waits = watcher ? !isBuilt(gl, build, watcher) : performance.now() - build.startedAt < BLIND;
  if (build.failed || waits) return still;
  return open(gl, build) ? build : still;
}
