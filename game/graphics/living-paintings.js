// What lives in a painting: snow, rain, fire, petals, sparks, and cloth that moves. Only light and motion, on top of the picture, for card-shader.js.
// Every card gets just its own, so what the graphics chip has to build for it stays small.
import { SHAPES } from './effect-shapes.js';
import { outfitShader } from './outfit-shader.js';
import { PAINTING_EFFECTS, RARE_SHAPES } from './painting-effects.js';

const START = '#define LIVE\nvec2 k;\nfloat t, mk;\n';

/** Some names are taken in the card's own program. */
const renamed = text =>
  text
    .replace(/\b(h2|vn|ring)\b/g, 'lv_$1')
    .replace(/\blv\b/g, '0.')
    .replace(/\bnear\b/g, 'lv_near');

function livingOutfit(piece) {
  return `${renamed(`${START}#define SWAY\n${SHAPES}\n${outfitShader(piece)}`)}
vec3 lv_far(vec2 u, vec3 b) {
  return place(u, b);
}`;
}

/** The program text for one card or outfit of data/piece-list.js, '' when nothing in it moves. */
export function living(piece) {
  if (piece.outfit) return piece.world ? livingOutfit(piece) : '';
  const effect = PAINTING_EFFECTS[piece.fx];
  if (!effect) return '';
  const rare = Object.entries(RARE_SHAPES)
    .filter(([name]) => effect.includes(name + '('))
    .map(([, shape]) => shape);
  return renamed(`${START}${SHAPES}${rare.join('')}
vec3 lv_far(vec2 u, vec3 b) {
  vec2 s = u*vec2(.75, 1.);
  float L = dot(b, vec3(.33)), bk = 1.-.88*mk;
  vec3 o = vec3(0.);
  {
    ${effect}
  }
  return b+o*bk;
}`);
}
