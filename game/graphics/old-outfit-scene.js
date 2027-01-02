// The older outfits have no place made for the stage. They get a scene like those in outfit-scenes.js, made from their fitting picture and their own effects
// (outfit-effects.js), or, when they have no place at all, a stage in their color with one lamp.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.
import { hexOf } from '../lib/colors.js';
import { pieceById } from '../rules/piece-catalog.js';
import { SCENES } from './outfit-scenes.js';
import { outfitShader } from './outfit-shader.js';

const INK = { tomato: '#ff5a36', cobalt: '#4f7dff', marigold: '#ffbe14', pink: '#ff8fc0', leaf: '#3fbf6a' }, // the posters' inks
  PALE = '#fff2d0',
  PALE_LIGHT = [1, 0.95, 0.82];

/** A place for an outfit that has none: a round stage in her color, and one lamp. */
const STAGE = `
vec3 place(vec2 u, vec3 b) {
  vec2 s = u*vec2(.75, 1.);
  float fl = smoothstep(.80, .86, s.y);
  b *= .34+.8*exp(-dot(s-vec2(.375, .42), s-vec2(.375, .42))*5.)+fl*.12;
  vec2 q = (s-vec2(.375, .90))/vec2(.30, .055);
  b += b*1.4*smoothstep(1., .75, dot(q, q));
  b += gc*(cone(s, vec2(.375, -.25), sin(t*.4)*.05, .30)*.22+mots(s, 9., .03, .05, .05)*.35);
  return b;
}`;

/** On the stage they get the leaves and the fire of the stage (outfit-stage-shader.js), which look better large. Only the calls are renamed, not where they are made. */
const forStage = functions =>
  functions
    .replace('float fire(', 'float fire0(')
    .replace(/(float |vec3 )?\b(fl|heat)\(/g, (all, made, name) => (made ? all : name + '1('))
    .replace('smoothstep(.5, .0, u.x)', '(1.-smoothstep(0., .5, u.x))') // the other way round is not allowed here
    .replace(/petal\(/g, 'leaf1(');

function oldScene(piece) {
  const hasPlace = !!piece.world,
    functions = outfitShader(hasPlace ? piece : { world: 0, fx: piece.fx, glow: piece.glow || PALE_LIGHT });
  return {
    isOld: true,
    hasPlace,
    glow: piece.glow ? hexOf(piece.glow.map(value => value * 255)) : PALE,
    at: [-0.005, 0.115, hasPlace ? 1.02 : 0.96],
    eyes: [0.396, 0.3846, 0.572, 0.3846, 0.054, 0.043],
    ink: INK[piece.ink],
    sway: hasPlace ? 0.5 : 0.3,
    foil: piece.kind > 14 ? 3 : piece.kind > 13 ? 2 : 1,
    functions: forStage(functions) + (hasPlace ? '' : STAGE),
    bend: hasPlace ? 'return bend(s/vec2(.75, 1.))*vec2(.75, 1.);' : '',
    back: 'b = place(s/vec2(.75, 1.), b);',
    near: hasPlace ? 'vec4 n = near(s/vec2(.75, 1.)); return n*(1.-face);' : '',
    her: 'vec4 q0 = vec4(b, 1.); b = mix(b, cloth(u, q0), smoothstep(.36, .42, u.y)*.75+.25);',
  };
}

/** What outfit-stage.js shows for an outfit, null when there is no such outfit. The outfits of Nine Lives share the scenes of others, w9_storm and storm. */
export function sceneOf(id) {
  const own = SCENES[id.replace(/^w9_/, '')];
  if (own) return own;
  const piece = pieceById(id);
  return piece ? oldScene(piece) : null;
}
