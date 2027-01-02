// The small WebGL program that bends Pepper's picture: her breath, her ears, her tail, where she looks, her lids.
// It works in the dots of her pictures, which are all 500 by 629. With every value at 0 it draws the plain picture, dot for dot.
import { startShader } from '../lib/webgl.js';

// part: which part of the picture the canvas shows
const VERTEX = `
attribute vec2 corner;
uniform vec4 part;
varying vec2 P;
void main() {
  P = (part.xy + vec2(corner.x * .5 + .5, .5 - corner.y * .5) * part.zw) * vec2(500., 629.);
  gl_Position = vec4(corner, 0, 1);
}`;

// eye():  the rim of an eye stays, what is in it moves. The lid is as dark as the fur around it and ends in a line of lashes
// side(): an ear is all that lies outside the line from its tip down its inner edge. What she wears between the ears stays
const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 P;
uniform sampler2D T;
uniform vec4 leftEye, rightEye;
uniform vec3 fur;
uniform vec2 gaze, ear, tail;
uniform float breath, tilt, lid, head;
vec2 turned(vec2 p, vec2 c, float a) {
  p -= c;
  float s = sin(a), k = cos(a);
  return vec2(p.x * k - p.y * s, p.x * s + p.y * k) + c;
}
vec4 picture(vec2 p) {
  return texture2D(T, p / vec2(500., 629.));
}
vec4 eye(vec4 c, vec2 s, vec4 e) {
  vec2 d = (s - e.xy) / e.zw;
  float r = dot(d, d);
  if (r > 1.4) return c;
  if (r < 1.) c = picture(s - gaze * e.zw * vec2(.36, .22) * (1. - r));
  if (lid < .02) return c;
  float x = d.x * d.x, up = (-1.25 + 2.75 * lid - .28 * (1. - x)) - d.y;
  c = mix(c, vec4(fur * mix(1., .55, smoothstep(.22, .06, up) * (1. - smoothstep(.75, .95, lid))), 1.), smoothstep(-.05, .05, up) * smoothstep(1.34, 1.1, r));
  float top = d.y + .42 - .72 * x, low = -.02 + .42 * x - d.y, in_ = smoothstep(1., .9, abs(d.x));
  c.rgb *= 1. - .6 * smoothstep(-.22, -.05, top) * smoothstep(.05, -.05, top) * in_ * smoothstep(.86, 1., lid);
  return mix(c, vec4(.88, .93, .28, 1.), smoothstep(-.05, .05, min(top, low)) * in_ * smoothstep(.86, 1., lid));
}
float side(vec2 p) {
  return smoothstep(22., -1., dot(p - vec2(168., 96.), vec2(.8, -.6))) * smoothstep(198., 165., p.y);
}
void main() {
  vec2 s = P;
  float bell = (P.y - 345.) / 80.;
  s.y += breath * 3.2 * smoothstep(420., 190., P.y);
  s.x = 250. + (s.x - 250.) / (1. + breath * .017 * exp(-bell * bell));
  s += smoothstep(315., 395., s.x) * smoothstep(270., 345., s.y) * tail;
  float m = smoothstep(338., 262., s.y) * head;
  s = turned(s, vec2(248., 312.), -tilt * m);
  s -= m * gaze * vec2(7., 5.);
  vec2 f = s - vec2(248., 247.);
  s -= m * gaze * vec2(9., 6.) * exp(-dot(f, f) / 9000.);
  s = turned(s, vec2(190., 190.), side(s) * ear.x);
  s = turned(s, vec2(306., 190.), side(vec2(496. - s.x, s.y)) * ear.y);
  gl_FragColor = eye(eye(picture(s), s, leftEye), s, rightEye);
}`;

const VALUES = ['part', 'leftEye', 'rightEye', 'fur', 'gaze', 'ear', 'tail', 'breath', 'tilt', 'lid', 'head'];

/**
 * Makes the program and turns it on.
 * @param {WebGLRenderingContext} gl
 * @returns {{ places?: Record<string, WebGLUniformLocation>, problem?: string }} where each value goes, or why there is no program
 */
export function createPepperProgram(gl) {
  const program = gl.createProgram();
  gl.attachShader(program, startShader(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, startShader(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.bindAttribLocation(program, 0, 'corner');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return { problem: gl.getProgramInfoLog(program) || 'unknown' };
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { places: Object.fromEntries(VALUES.map(name => [name, gl.getUniformLocation(program, name)])) };
}
