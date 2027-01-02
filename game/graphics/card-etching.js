// Works out on the chip what the foil of a card answers to: how deep everything in its painting is, which way the brush ran, and fine lines etched along it.
// Three steps, each drawn into a picture. Cards that were printed ahead bring these pictures along.
import { wait } from '../lib/waiting.js';
import { makeDrawing } from '../lib/pictures.js';
import { WORK_SLOT } from './card-textures.js';
import { DEPTH_AND_DIRECTION, ETCHING, ETCHING_VERTEX, STROKES } from './etching-shaders.js';
import {
  assignSlots,
  bindTexture,
  failureOf,
  reserveTexture,
  setTextureLook,
  startProgram,
  waitUntilBuilt,
} from './webgl-programs.js';

const STROKES_SIZE = [256, 358],
  DEPTH_SIZE = [1600, 560],
  ETCHING_SIZE = [1400, 980];

const tools = new WeakMap(); // chip -> a promise of its programs
async function makeTools(chip) {
  const { gl } = chip,
    builds = [STROKES, DEPTH_AND_DIRECTION, ETCHING].map(text => startProgram(gl, ETCHING_VERTEX, text));
  await waitUntilBuilt(gl, builds, { step: 25, looks: 200, blind: 225, isGone: () => chip.lost });
  const [strokes, depth, etching] = builds.map(build => {
    const failure = failureOf(gl, build);
    if (failure) throw Error('card: ' + failure);
    gl.useProgram(build.program);
    assignSlots(gl, build.program, ['a', 'b', 'c']);
    return { program: build.program, size: gl.getUniformLocation(build.program, 's') };
  });
  const made = { strokes, depth, etching, frame: gl.createFramebuffer() };
  await wait(0);
  return made;
}
/** The programs, without holding up the page: asking one that isn't built yet waits for the chip. */
export function etchingTools(chip) {
  let made = tools.get(chip);
  if (!made) tools.set(chip, (made = makeTools(chip)));
  return made;
}

/** Draws one step into `texture`. color: it holds more than one gray value; pictures: what it reads from; size: what the shader calls s */
function draw(chip, frame, step, texture, [width, height], { color = false, pictures, size }) {
  const { gl } = chip;
  bindTexture(gl, WORK_SLOT, texture);
  reserveTexture(gl, width, height, color ? gl.RGBA8 : gl.R8);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.viewport(0, 0, width, height);
  gl.disable(gl.BLEND);
  gl.useProgram(step.program);
  pictures.forEach((picture, slot) => bindTexture(gl, slot, picture || chip.empty));
  gl.uniform2f(step.size, ...size);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(chip.still.program);
  bindTexture(gl, WORK_SLOT, texture);
  setTextureLook(gl, gl.MIRRORED_REPEAT, true);
}

/** A small picture, sent in one go. */
export function sendSheet(gl, picture) {
  const texture = gl.createTexture();
  bindTexture(gl, WORK_SLOT, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  setTextureLook(gl, gl.MIRRORED_REPEAT, false);
  return texture;
}

/** Steps one and two. painting: a texture; sheets: how near and how far, from card-layers.js, as a texture */
export async function drawDepth(chip, texture, painting, sheets) {
  const { gl } = chip,
    { frame, strokes, depth } = await etchingTools(chip),
    raw = gl.createTexture();
  draw(chip, frame, strokes, raw, STROKES_SIZE, {
    color: true,
    pictures: [painting, null, null],
    size: [1 / 420, 1 / 588],
  });
  draw(chip, frame, depth, texture, DEPTH_SIZE, { pictures: [null, sheets, raw], size: [1, 1] });
  gl.deleteTexture(raw);
}

/** Her outline, white on black. */
function outlineOf(her) {
  const [white, whitePen] = makeDrawing(her.width, her.height);
  whitePen.drawImage(her, 0, 0);
  whitePen.globalCompositeOperation = 'source-in';
  whitePen.fillStyle = '#fff';
  whitePen.fillRect(0, 0, her.width, her.height);
  const [onBlack, pen] = makeDrawing(500, 700);
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, 500, 700);
  pen.drawImage(white, 0, 0);
  return onBlack;
}

/** Step three. depth: the texture that drawDepth made; her: her picture, cut out, where there is one: it shows better where she is than the sheets do */
export async function drawEtching(chip, texture, painting, sheets, depth, her) {
  const { gl } = chip,
    { frame, etching } = await etchingTools(chip),
    where = her ? sendSheet(gl, outlineOf(her)) : sheets;
  draw(chip, frame, etching, texture, ETCHING_SIZE, { pictures: [painting, where, depth], size: [700, 980] });
  if (where !== sheets) gl.deleteTexture(where);
}
