// Programs and textures of the opening. They are small, so each is built and checked at once, unlike those of a card (graphics/webgl-programs.js).
import { uniformsOf } from '../../../graphics/webgl-programs.js';
import { startShader } from '../../../lib/webgl.js';

/**
 * A program that is ready, and the places of its inputs by name. Throws when the chip cannot build it.
 * @returns {{ program: WebGLProgram, inputs: Object<string, WebGLUniformLocation> }}
 */
export function buildProgram(gl, pointsText, colorsText) {
  const program = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, pointsText],
    [gl.FRAGMENT_SHADER, colorsText],
  ]) {
    const shader = startShader(gl, type, text);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return { program, inputs: uniformsOf(gl, program) };
}

/** A new texture, left bound: with a picture, or with empty room of this size. */
export function makeTexture(gl, { picture, width, height }) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (picture) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return texture;
}
