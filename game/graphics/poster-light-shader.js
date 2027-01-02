// Light on what Pepper wears on the poster in the wardrobe: only what shines, on top of her picture. The poster behind her keeps its ink. For poster-light.js.
// u: 0 to 1 over the picture of an outfit, cc0: 0 to 1 over the canvas. F: her picture, V: her outline made soft, k: how the phone is tilted, t: seconds.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.
import { SHAPES } from './effect-shapes.js';
import { outfitShader } from './outfit-shader.js';

/** Two triangles over the whole canvas, 0 is at the top. */
export const POSTER_VERTEX = `attribute vec2 p;
varying vec2 cc0;
void main() {
  cc0 = vec2(p.x*.5+.5, .5-p.y*.5);
  gl_Position = vec4(p, 0, 1);
}`;

/** The light around her, for legendary outfits and better. The rarer, the more colors are in it. */
const halo = rarity => `
float aura(vec2 u, float a) {
  return a < 1. ? pow(texture2D(V, (u+.1)/1.2).a, 1.25)*(1.-a)*(.95+.3*sin(t*1.9)) : 0.;
}
vec3 halo(vec2 u) {
  return ${rarity > 3 ? `mix(gc, hue(u.x*.8+u.y*.6-t*.16)*.7+.35, ${rarity > 4 ? '.55' : '.28'})` : 'gc'};
}`;
const SHOW_HALO = `
  float ag = aura(u, f.a)*e;
  r += vec4(halo(u)*ag, ag*.75)*.8;
`;
const SHOW_MOTES = `
  float m = f.a < 1. ? mots(u*vec2(.75, 1.), 11., .07, .05, .07)*(1.-f.a)*e : 0.;
  r += vec4((halo(u)*.5+.5)*m, m);
`;

/** piece: an outfit of data/piece-list.js. rarity: 0 to 5, a halo from 2, motes in it from 4 */
export const posterFragment = (piece, rarity) => `precision highp float;
varying vec2 cc0;
uniform sampler2D B, F, V;
uniform vec2 k;
uniform float t;
${SHAPES}
vec4 her(vec2 u) {
  return texture2D(F, (u*vec2(1000., 1333.)-vec2(56., -4.))/vec2(918., 1154.));
}
${outfitShader(piece, false)}
${rarity > 1 ? halo(rarity) : ''}
void main() {
  vec2 u = (cc0*vec2(918., 1154.)+vec2(56., -4.))/vec2(1000., 1333.);
  vec4 f = her(u);
  vec3 c = f.a > 0. ? max(cloth(u, f)-f.rgb, 0.) : vec3(0.);
  float e = smoothstep(0., .06, min(min(cc0.x, 1.-cc0.x), min(cc0.y, 1.-cc0.y)));
  vec2 y0 = (cc0*vec2(500., 629.)-vec2(200., 236.))/vec2(46., 38.), y1 = (cc0*vec2(500., 629.)-vec2(286., 242.))/vec2(48., 38.);
  c *= smoothstep(.75, 1., min(dot(y0, y0), dot(y1, y1))); // not on her eyes: they move, and they are no gold (living-pepper.js)
  vec4 r = vec4(c, 0.);
  ${rarity > 1 ? SHOW_HALO : ''}
  ${rarity > 3 ? SHOW_MOTES : ''}
  gl_FragColor = min(r, 1.);
}`;

/** Her outline made soft takes 14 looks at her picture for every dot. It never changes, so it is drawn once, small, and kept as a picture. */
export const OUTLINE_VERTEX = `attribute vec2 p;
varying vec2 q;
void main() {
  q = p*.5+.5;
  gl_Position = vec4(p, 0, 1);
}`;
/** h: where F has the point u, as u * h.xy + h.zw */
export const OUTLINE_FRAGMENT = `precision highp float;
varying vec2 q;
uniform sampler2D F;
uniform vec4 h;
void main() {
  vec2 u = q*1.2-.1;
  float g = 0.;
  for (int i = 0; i < 7; i++) {
    float n = float(i)*.8976;
    vec2 o = vec2(cos(n), sin(n));
    g += texture2D(F, (u+o*.026)*h.xy+h.zw).a+texture2D(F, (u+o*.06)*h.xy+h.zw).a*.7;
  }
  gl_FragColor = vec4(g/11.9);
}`;
