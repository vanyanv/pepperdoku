// The functions that bring one outfit to life, put together from the tables in outfit-effects.js. Every outfit gets a small program of its own with only
// its own effects in it, so it is ready soon and costs little. Three programs use them: a card (living-paintings.js), the stage and the poster.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.
import { PLACE_SHAPES } from './effect-shapes.js';
import { BEND, CLOTH, GLEAM, NEAR, PLACE, SHOW_GLEAM, SWAY } from './outfit-effects.js';

const GOLDEN = [1, 0.8, 0.4],
  FIRST_CLOTH = 41; // smaller numbers of `fx` are for paintings

/** [1, 0.8, 0.4] as the chip reads it */
export const colorText = color => `vec3(${color.map(value => (+value).toFixed(3)).join(',')})`;

const clothShimmer = ({ world = 0, fx = 0 }) => `
  vec2 s = u*vec2(.75, 1.);
  float bl = clamp((b.b-b.g*.9-.03)*3.5, 0., 1.), sa = clamp((max(b.r, max(b.g, b.b))-min(b.r, min(b.g, b.b)))*2.4-.35, 0., 1.);
  {
    ${CLOTH[fx] || ''}
  }${
    world
      ? `{
    float g2;
    ${GLEAM[world % 4]}
    ${SHOW_GLEAM}
  }`
      : ''
  }`;

const placeAround = world => `
vec2 bend(vec2 u) {
  vec2 e = (u-vec2(.5, .47))*vec2(.75, 1.);
  ${BEND[world] || ''}
  return u;
}
vec3 place(vec2 u, vec3 b) {
  vec2 s = u*vec2(.75, 1.);
  vec2 e = s-vec2(.375, .45);
  float l = length(e);
  vec3 o = vec3(0.);
  ${PLACE[world]}
  return b+o;
}
vec4 near(vec2 u) {
  vec2 s = u*vec2(.75, 1.);
  float fc2 = smoothstep(.24, .33, length((u-vec2(.5, .4))*vec2(.75, 1.)));
  ${NEAR[world] || ''}
  return vec4(0.);
}`;

/**
 * sway(u): where her clothes are at this moment; cloth(u, f): how they shimmer, f is her picture there; gc: the color of her light.
 * In a place also bend(u), place(u, b) and near(u): how the painting moves, what is around her, and what drifts by in front of her.
 * u: 0 to 1 over her picture or the painting. withPlace = false leaves the last three out: less to build.
 * Needs SHAPES before it.
 */
export function outfitShader({ world = 0, fx = 0, glow }, withPlace = true) {
  const hasPlace = world && withPlace;
  return `${hasPlace ? PLACE_SHAPES : ''}
const vec3 gc = ${colorText(glow || GOLDEN)};
vec2 sway(vec2 u) {
  vec2 v = u-.5;
  float lo = smoothstep(.45, .9, u.y);
  ${SWAY[fx] || ''}
  return u;
}
vec3 cloth(vec2 u, vec4 f) {
  vec3 b = f.rgb;
  ${fx >= FIRST_CLOTH ? clothShimmer({ world, fx }) : ''}
  return min(b, vec3(f.a));
}
${hasPlace ? placeAround(world) : ''}`;
}
