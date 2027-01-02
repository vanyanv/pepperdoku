// The pictures of the cards on the graphics chip. Cards share them, and the last card that needs one gives it back.
import { loadPicture } from '../lib/pictures.js';
import { wait } from '../lib/waiting.js';
import { bindTexture, setPlainTextureLook, setTextureLook, uploadSteps } from './webgl-programs.js';

/** Nothing stays bound in this slot: it is for filling and preparing pictures, the card reads from the slots before it. */
export const WORK_SLOT = 9;
const ROWS = 128, // how many lines of a picture go to the chip at once
  PAUSE = 8, // milliseconds between two pieces of work. Not "the next frame": asking for one makes the page draw it
  LONGEST = 1.5; // milliseconds of work in one go

/** Work for the chip, a little at a time: a big picture sent in one go makes the phone miss a few frames. */
const queue = [];
let busy = false;
async function workOff() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    await wait(PAUSE);
    const started = performance.now();
    do queue.shift()();
    while (queue.length && performance.now() - started < LONGEST);
  }
  busy = false;
}
const soon = work =>
  new Promise((done, failed) => {
    queue.push(() => {
      try {
        done(work());
      } catch (e) {
        failed(e);
      }
    });
    workOff();
  });

const isBitmap = picture => window.ImageBitmap && picture instanceof ImageBitmap;

/** A canvas as an ImageBitmap, which can go to the chip in strips. Stays as it is where the browser can't do that. */
async function unpacked(picture) {
  if (!(window.HTMLCanvasElement && picture instanceof HTMLCanvasElement && window.createImageBitmap)) return picture;
  try {
    return await createImageBitmap(picture, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
  } catch {
    return picture;
  }
}

/** For a picture that can't be cut into strips. */
function sendWhole(gl, { texture }, picture, kind) {
  bindTexture(gl, WORK_SLOT, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, kind === 'a');
  const gray = kind === 'g';
  gl.texImage2D(gl.TEXTURE_2D, 0, gray ? gl.R8 : gl.RGBA8, gray ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, picture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}

/** Still wanted, and the chip is still there? */
export const isWanted = (chip, entry) => entry.users > 0 && !chip.lost;

async function fill(chip, entry, kind, make) {
  const { gl } = chip;
  /* to unpack eight at once takes a slow phone 20 ms */
  const made = await soon(() => {
    if (!isWanted(chip, entry)) return null;
    return make ? make(chip, entry) : loadPicture(entry.name, { asStored: true });
  });
  if (!isWanted(chip, entry) || !made) return;
  const picture = make ? await unpacked(made) : made;
  if (isBitmap(picture)) {
    for (const step of uploadSteps(gl, WORK_SLOT, entry.texture, picture, { rows: ROWS, gray: kind === 'g' }))
      await soon(() => isWanted(chip, entry) && step());
    if (!isWanted(chip, entry)) return;
    bindTexture(gl, WORK_SLOT, entry.texture);
  } else sendWhole(gl, entry, picture, kind);
  setTextureLook(gl, gl.MIRRORED_REPEAT, true);
  if (chip.anisotropy) gl.texParameterf(gl.TEXTURE_2D, chip.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  if (!make) picture.close?.();
}

/**
 * A picture on the chip. name: its address, or any name when `make` is given.
 * kind: 'c' color, 'a' color with see-through, 'g' gray.
 * make: (chip, entry) => a picture, or nothing when it filled the texture by itself.
 * @returns {{ name: string, texture: WebGLTexture, users: number, done: Promise<void> }} give it back with returnTexture
 */
export function takeTexture(chip, name, kind, make) {
  let entry = chip.textures.get(name);
  if (entry) {
    entry.users++;
    return entry;
  }
  entry = { name, users: 1, texture: chip.gl.createTexture() };
  chip.textures.set(name, entry);
  entry.done = fill(chip, entry, kind, make);
  return entry;
}

export function returnTexture(chip, entry) {
  if (--entry.users) return;
  chip.gl.deleteTexture(entry.texture);
  chip.textures.delete(entry.name);
}

/** Counts the pictures of a film: it has 24 a second, the screen up to 120. */
const filmFrames = new WeakMap();
/** A number that changes when the film shows another picture. */
function filmFrame(film) {
  if (!film.requestVideoFrameCallback) return film.currentTime ?? 0;
  let counted = filmFrames.get(film);
  if (!counted) {
    filmFrames.set(film, (counted = { count: 1 }));
    const next = () => {
      counted.count++;
      film.requestVideoFrameCallback(next);
    };
    film.requestVideoFrameCallback(next);
  }
  return film.paused ? -film.currentTime - 1 : counted.count;
}

/** The film that plays on one card. Every picture of it is sent once. */
export function createFilmTexture(slot) {
  let texture = null,
    shown = null; // the newest picture on the chip
  return {
    /** Binds it with the newest picture of the film. True when there is one. */
    bind(gl, film) {
      if (texture) bindTexture(gl, slot, texture);
      else {
        texture = gl.createTexture();
        bindTexture(gl, slot, texture);
        setPlainTextureLook(gl);
        shown = null;
      }
      const frame = filmFrame(film);
      if (frame !== shown)
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film);
          shown = frame;
        } catch {} // not ready yet: the picture before stays
      return shown !== null;
    },
    /** The chip it was on is gone. */
    forget() {
      texture = null;
    },
    dispose(gl) {
      if (texture) gl.deleteTexture(texture);
      texture = null;
    },
  };
}
