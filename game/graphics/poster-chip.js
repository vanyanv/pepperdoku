// The chip behind the light on the wardrobe's poster (poster-light.js): one WebGL context, the programs of the outfits and their pictures, all kept for a while.
// Everything here is made ahead of time and in small pieces, so that an outfit moves the moment somebody taps it and no frame waits.
import { outfitPicture } from '../art.js';
import { afterFrame, wait, whenIdle } from '../lib/waiting.js';
import { releaseChip } from '../lib/webgl.js';
import { createWorkerJobs } from '../lib/worker-jobs.js';
import { OUTLINE_FRAGMENT, OUTLINE_VERTEX, POSTER_VERTEX, posterFragment } from './poster-light-shader.js';
import {
  assignSlots,
  bindTexture,
  coverWithStrip,
  failureOf,
  setPlainTextureLook,
  startProgram,
  waitUntilBuilt,
} from './webgl-programs.js';

const SLOTS = ['B', 'F', 'V'], // what is behind her, her picture, her outline made soft
  NOTHING = undefined, // the first slot stays empty: on the poster nothing is behind her
  WORK_SLOT = 3, // for filling pictures: the poster reads from the slots before it
  KEPT_PROGRAMS = 40, // all outfits in the wardrobe, and some
  KEPT_BYTES = 16e6, // of textures: eight outfits
  ROWS = 240, // how many lines of a picture go to the chip at once
  PICTURE_SIZE = [496, 624], // her picture is made this small: on the poster nobody sees more
  OUTLINE_SIZE = [384, 512],
  OUTLINE_BYTES = 384 * 512 * 4,
  /** Where her picture has the point u of the whole figure, as u * xy + zw: the same as her() in poster-light-shader.js */
  PICTURE_PLACE = [1000 / 918, 1333 / 1154, -56 / 918, 4 / 1154];

/** What is wanted right now. first: the id of the outfit somebody waits for, the others are made when the page has nothing to do. pictures: addresses; the rest stops half-way */
export const wanted = { first: '', pictures: [] };

/** canvas and gl are null while nobody needs them. */
export const chip = { canvas: null, gl: null };
let isBroken = false;
const programs = new Map(), // id -> promise
  pictures = new Map(), // address -> { bytes, texture, outline, ready }
  outlinePrograms = new WeakMap(); // gl -> { build, ready }

export const hasChip = () => !isBroken;
export const hasProgram = piece => programs.has(piece.id);

/** When nobody waits: getting ready for what may come must not get in the way of a finger. */
export const quietMoment = () => new Promise(done => whenIdle(done, 400, 30));

const gone = () => Error('gone');
const stillOn = gl => {
  if (chip.gl !== gl) throw gone();
};

/** Starts the chip. onLost: the phone took it away. False when there is none. */
export function openChip(onLost) {
  if (chip.gl) return true;
  if (isBroken) return false;
  const canvas = document.createElement('canvas');
  canvas.className = 'living';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  Object.assign(chip, { canvas, gl });
  if (!gl) {
    isBroken = true;
    return false;
  }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (chip.gl !== gl) return;
    forget();
    onLost();
  });
  coverWithStrip(gl);
  return true;
}
function forget() {
  chip.gl = null;
  programs.clear();
  pictures.clear();
}
/** Gives all of it back. */
export function closeChip() {
  const { canvas, gl } = chip;
  wanted.pictures = [];
  forget();
  cutter.stop();
  if (!gl) return;
  canvas.width = canvas.height = 1;
  releaseChip(gl);
  chip.canvas = null;
}

/* ---------- programs ---------- */
async function buildProgram(gl, piece) {
  const isHurried = () => wanted.first === piece.id,
    build = startProgram(gl, POSTER_VERTEX, posterFragment(piece, piece.kind - 10));
  await waitForBuild(gl, build, isHurried);
  if (!isHurried()) {
    await quietMoment();
    stillOn(gl);
  }
  const failure = failureOf(gl, build),
    { program } = build;
  if (failure) throw Error(failure);
  gl.useProgram(program);
  assignSlots(gl, program, SLOTS);
  return { program, tilt: gl.getUniformLocation(program, 'k'), time: gl.getUniformLocation(program, 't') };
}
async function waitForBuild(gl, build, isHurried) {
  await waitUntilBuilt(gl, [build], {
    step: () => (isHurried() ? 6 : 25),
    looks: 600,
    blind: () => (isHurried() ? 120 : 400),
    isGone: () => chip.gl !== gl,
  });
  stillOn(gl);
}
/** The newest is last: the first one goes when there are too many. */
function moveToEnd(map, key) {
  const value = map.get(key);
  if (!value) return null;
  map.delete(key);
  map.set(key, value);
  return value;
}
/** The program of an outfit, built once: a promise, the same one to everybody who asks. { program, tilt, time } */
export function programOf(piece) {
  const known = moveToEnd(programs, piece.id);
  if (known) return known;
  const { gl } = chip,
    made = buildProgram(gl, piece);
  programs.set(piece.id, made);
  made.catch(() => {
    if (programs.get(piece.id) === made) programs.delete(piece.id);
  });
  if (programs.size > KEPT_PROGRAMS) {
    const [id, oldest] = programs.entries().next().value;
    programs.delete(id);
    oldest.then(
      old => chip.gl === gl && gl.deleteProgram(old.program),
      () => {},
    );
  }
  return made;
}

/* ---------- the soft outline, which her light shines around ---------- */
function outlineProgram(gl) {
  let made = outlinePrograms.get(gl);
  if (!made) {
    const build = startProgram(gl, OUTLINE_VERTEX, OUTLINE_FRAGMENT);
    made = { build, ready: waitForBuild(gl, build, () => true) };
    made.ready.catch(() => {}); // whoever waits for it hears of it
    outlinePrograms.set(gl, made);
  }
  return made;
}
/** Once its program is built, drawOutline doesn't have to wait for the chip. */
export const outlineReady = gl => outlineProgram(gl).ready;
/** Her outline made soft, as a texture, from her picture. */
export function drawOutline(gl, picture) {
  const { program } = outlineProgram(gl).build,
    [width, height] = OUTLINE_SIZE,
    texture = gl.createTexture(),
    frame = gl.createFramebuffer();
  bindTexture(gl, WORK_SLOT, texture);
  setPlainTextureLook(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindTexture(gl.TEXTURE_2D, picture);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'F'), WORK_SLOT);
  gl.uniform4fv(gl.getUniformLocation(program, 'h'), PICTURE_PLACE);
  gl.viewport(0, 0, width, height);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  return texture;
}

/* ---------- pictures ---------- */
/** They are unpacked, made smaller and cut into strips beside the page. Gives null where that can't be done. */
const cutter = createWorkerJobs({
  start: () => new Worker(new URL('./picture-worker.js', import.meta.url)),
  answerOf: answer => answer.strips && answer,
  tryAgain: true,
});
/** A picture sent in one go, for where it can't be cut. Also for the small one that the page shows already. */
export function sendPicture(gl, image) {
  const texture = gl.createTexture();
  bindTexture(gl, WORK_SLOT, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  setPlainTextureLook(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  return texture;
}
async function unpackOnPage(blob) {
  const image = new Image(),
    address = (image.src = URL.createObjectURL(blob));
  try {
    await image.decode();
  } finally {
    URL.revokeObjectURL(address);
  }
  return image;
}
/** A strip at a time, so that no frame waits for the whole. check: throws when nobody wants it any more */
async function sendStrips(gl, entry, { W: width, H: height, strips }, isHurried, check) {
  const texture = (entry.texture = gl.createTexture()),
    bind = () => {
      bindTexture(gl, WORK_SLOT, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    };
  bind();
  setPlainTextureLook(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [i, strip] of strips.entries()) {
    if (i) {
      await (isHurried() ? (i % 2 ? wait(0) : afterFrame()) : quietMoment());
      check();
      bind();
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * ROWS, gl.RGBA, gl.UNSIGNED_BYTE, strip);
    strip.close();
  }
}
async function fillPicture(gl, entry, address, id) {
  const isHurried = () => wanted.first === id,
    check = () => {
      stillOn(gl);
      if (wanted.pictures.includes(address)) return;
      if (pictures.get(address) === entry) pictures.delete(address);
      if (entry.texture) gl.deleteTexture(entry.texture);
      throw gone();
    };
  const answer = await fetch(address);
  if (!answer.ok) throw Error(answer.status);
  const blob = await answer.blob();
  check();
  const [w, h] = PICTURE_SIZE,
    cut = await cutter.ask({ blob, w, h, strip: ROWS });
  check();
  const image = cut ? null : await unpackOnPage(blob);
  if (image) check();
  if (!isHurried()) {
    await quietMoment();
    check();
  }
  if (cut) await sendStrips(gl, entry, cut, isHurried, check);
  else entry.texture = sendPicture(gl, image);
  entry.bytes = (cut?.W || image.width) * (cut?.H || image.height) * 4;
  makeRoom(gl);
  return entry;
}
/** The oldest pictures go when there are too many, but none that is wanted. */
function makeRoom(gl) {
  const size = ({ bytes, outline }) => bytes && bytes + (outline ? OUTLINE_BYTES : 0);
  let all = 0;
  for (const entry of pictures.values()) all += size(entry);
  for (const [address, entry] of pictures) {
    if (all <= KEPT_BYTES) break;
    if (!entry.bytes || wanted.pictures.includes(address)) continue;
    pictures.delete(address);
    all -= size(entry);
    gl.deleteTexture(entry.texture);
    if (entry.outline) gl.deleteTexture(entry.outline);
  }
}
/** Her picture on the chip: a promise, the same one to everybody who asks. */
function pictureOf(piece) {
  const address = outfitPicture(piece.id),
    known = moveToEnd(pictures, address);
  if (known) return known.ready;
  const entry = { bytes: 0, texture: null, outline: null, ready: null };
  entry.ready = fillPicture(chip.gl, entry, address, piece.id);
  pictures.set(address, entry);
  entry.ready.catch(() => {
    if (pictures.get(address) === entry) pictures.delete(address);
  });
  return entry.ready;
}

/**
 * All an outfit needs to move: its program, her picture, and the light around her when it is rare enough. What is there already comes at once.
 * @returns {Promise<{ look: object, textures: WebGLTexture[] }>} look: see programOf
 */
export async function getReady(piece) {
  const { gl } = chip,
    shines = piece.kind - 10 > 1,
    outline = shines && outlineReady(gl),
    picture = pictureOf(piece),
    program = programOf(piece);
  for (const promise of [picture, program]) promise.catch(() => {});
  const entry = await picture,
    look = await program;
  if (!shines) return { look, textures: [NOTHING, entry.texture] };
  if (!entry.outline) {
    await outline;
    stillOn(gl);
    entry.outline ||= drawOutline(gl, entry.texture);
  }
  return { look, textures: [NOTHING, entry.texture, entry.outline] };
}
