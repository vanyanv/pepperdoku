// Programs and textures for the graphics chip: what every drawing here needs in the same way. Nothing about cards or outfits.
import { startShader } from '../lib/webgl.js';
import { wait } from '../lib/waiting.js';

/**
 * Starts to build a program. Nothing here waits for the chip: ask waitUntilBuilt or isBuilt first, then failureOf.
 * corners: the input that holds the corners of what is drawn. It gets place 0, where coverWithTriangle and coverWithStrip put them.
 * @returns {{ program: WebGLProgram, fragment: WebGLShader }}
 */
export function startProgram(gl, vertexText, fragmentText, corners = 'p') {
  const program = gl.createProgram(),
    vertex = startShader(gl, gl.VERTEX_SHADER, vertexText),
    fragment = startShader(gl, gl.FRAGMENT_SHADER, fragmentText);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, corners);
  gl.linkProgram(program);
  gl.deleteShader(vertex); // they stay as long as the program does
  gl.deleteShader(fragment);
  return { program, fragment };
}

/** What can tell whether a program is built without waiting for it. Null where the browser has no such thing. */
export const buildWatcher = gl => gl.getExtension('KHR_parallel_shader_compile');

/** Only with a watcher. Any other question about a program stops the page until the chip is done. */
export const isBuilt = (gl, { program }, watcher) => gl.getProgramParameter(program, watcher.COMPLETION_STATUS_KHR);

/**
 * Waits beside the page until all these programs are built.
 * step: milliseconds between two looks. looks: how often at most, then the next question has to wait for the chip.
 * blind: how long to wait where nobody can say when it is done: asking too early would hold up the page.
 * isGone: true when nobody wants them any more. step and blind may be functions, for when somebody starts to wait meanwhile.
 */
export async function waitUntilBuilt(gl, builds, { step, looks = 400, blind = 0, isGone = () => false }) {
  const watcher = buildWatcher(gl),
    now = value => (typeof value === 'function' ? value() : value),
    started = performance.now();
  for (let i = 0; i < looks && !isGone(); i++) {
    if (watcher ? builds.every(build => isBuilt(gl, build, watcher)) : performance.now() - started >= now(blind))
      return;
    await wait(now(step));
  }
}

/** Why a program could not be built, '' when it was. */
export const failureOf = (gl, { program, fragment }) =>
  gl.getProgramParameter(program, gl.LINK_STATUS)
    ? ''
    : gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program) || 'no program';

/** The places of all its inputs, by name. */
export function uniformsOf(gl, program) {
  const places = {};
  for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--;) {
    const { name } = gl.getActiveUniform(program, i);
    places[name] = gl.getUniformLocation(program, name);
  }
  return places;
}

/** Says once which picture lies in which slot: the first name in slot 0, and so on. The program has to be in use. */
export const assignSlots = (gl, program, names) =>
  names.forEach((name, slot) => gl.uniform1i(gl.getUniformLocation(program, name), slot));

function sendCorners(gl, corners) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}
/** One triangle that is larger than the canvas and covers all of it: drawArrays(gl.TRIANGLES, 0, 3) */
export const coverWithTriangle = gl => sendCorners(gl, [-1, -1, 3, -1, -1, 3]);
/** The same with two: drawArrays(gl.TRIANGLE_STRIP, 0, 4) */
export const coverWithStrip = gl => sendCorners(gl, [-1, -1, 1, -1, -1, 1, 1, 1]);

/** The texture in this slot is the one that the next calls are about. */
export function bindTexture(gl, slot, texture) {
  gl.activeTexture(gl.TEXTURE0 + slot);
  gl.bindTexture(gl.TEXTURE_2D, texture);
}

/** How the bound texture goes on past its edge (gl.CLAMP_TO_EDGE, gl.MIRRORED_REPEAT), and whether it gets smaller copies of itself, for looks from far away. */
export function setTextureLook(gl, edge, smallerCopies) {
  if (smallerCopies) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smallerCopies ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
}

/** For a texture of any size, which old chips only read without smaller copies and without going on past the edge. */
export function setPlainTextureLook(gl) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/** Room for a texture and all its smaller copies. format: gl.RGBA8 or gl.R8 (one gray value) */
export const reserveTexture = (gl, width, height, format = gl.RGBA8) =>
  gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(width, height))), format, width, height);

/**
 * Sends an ImageBitmap to the chip in strips, because a large one in one go makes the page miss a few frames.
 * Gives a list of steps: run them one after the other, each in a moment of its own. Between them others may use the slot.
 * rows: how high a strip is. gray: only its red part is kept.
 */
export function uploadSteps(gl, slot, texture, picture, { rows, gray = false }) {
  const { width, height } = picture,
    bind = () => {
      bindTexture(gl, slot, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); // it is multiplied in already
    },
    steps = [
      () => {
        bind();
        reserveTexture(gl, width, height, gray ? gl.R8 : gl.RGBA8);
      },
    ];
  // Color goes as it is, with its unused fourth part: taking that out costs the page more than it saves.
  const parts = gray ? gl.RED : gl.RGBA;
  for (let y = 0; y < height; y += rows)
    steps.push(() => {
      bind();
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, width, Math.min(rows, height - y), parts, gl.UNSIGNED_BYTE, picture);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    });
  return steps;
}
