// What all cards that answer to a finger have in common (finger-card.js), for the graphics chip: the ray, the frame with its depth, the words, Pepper, the back, and
// the light that goes on when she wakes. Each look (far-dinner-shader.js) adds what is on its front.
// All lengths are card widths, the middle of the card is 0, 0. The names of what is set from outside begin with u, pictures with t.
import { LAYER_TOOLS } from './layered-shader-tools.js';

/* uWin: the hole in the frame, [x, y, half its width, half its height]. uSky: [how far behind the card, size, x, y]. uHer: [x, y, size, how far before the card].
   uFinger: [x, y, 1 while it is down]. uAct: [light, a line of light that goes up, flash, -], see layered-entrance.js. uS, uS2: whatever a look needs */
const INPUTS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec3 uView, uKey;
uniform mat3 uM;
uniform vec4 uWin, uSky, uHer, uFinger, uAct, uS, uS2;
uniform vec3 uInk, uInk2;
uniform float uT, uBack, uLamp;
uniform sampler2D tSky, tHer, tFrame, tText, tBack, tX, tWin;
out vec4 o;`;

const TOOLS = `float fbm(vec2 p) {
  return vn(p) * .5 + vn(p * 2.03 + 7.1) * .27 + vn(p * 4.1 + 3.3) * .15 + vn(p * 8.3) * .08;
}
/* bright colors that don't burn out */
vec3 soft(vec3 c) {
  return sat(c / (1. + max(vec3(0.), c - .82) * .5));
}
float near; /* how near the lamp of the finger is */
vec3 V, Lk; /* where the eye and the lamp are */
void over(inout vec4 c, vec4 s) {
  c = c * (1. - s.a) + s;
}
vec2 turned(vec2 q, float r) {
  float s = sin(r), c = cos(r);
  return mat2(c, -s, s, c) * q;
}
/* the shadow of the frame on what is behind it */
float inFrame(vec2 p) {
  return 1. - .6 * textureLod(tFrame, uv(p + vec2(.018, .030)), 4.5).a;
}
/* the frame: its sides, then its face. glow: light that falls on it from inside */
void frame(inout vec4 col, vec2 p, vec3 glow) {
  float side = 0.;
  for (int i = 7; i > 0; i--) {
    vec2 q = uv(hit(-float(i) * .0075));
    if (T(tFrame, q, 1.).a * in1(q) > .5)
      side = 1. - float(i) / 9.;
  }
  if (side > 0.)
    col = mix(col, vec4(mix(vec3(.05, .045, .06), uInk2 * .55, side * .6) * (.35 + side * .8) + glow * .35 * side, 1.),
              .96);
  vec2 u = uv(p);
  vec4 F = T(tFrame, u, 1.) * in1(u);
  if (F.a < .004)
    return;
  vec3 f = F.rgb / max(F.a, .004);
  float l = L(f), e = .0022;
  vec2 g = vec2(L(T(tFrame, u + vec2(e, 0.), 1.).rgb) - l * F.a, L(T(tFrame, u + vec2(0., e / 1.4), 1.).rgb) - l * F.a);
  vec3 n = normalize(vec3(-g.x * 1.5, g.y * 1.5, 1.)), R = uM * reflect(rd, n);
  float r1 = room(R, .09), r2 = room(R, .025), lit = pow(sat(dot(reflect(-Lk, n), V)), 18.);
  vec3 m = f * (.50 + .62 * r1) +
           mix(f, vec3(1.), .35) * (r2 * r2 * .09 + lit * (.25 + uLamp) * (.2 + near)) * (.25 + l) +
           hue(u.x * 1.2 + R.x * 2.2 + R.y * 1.4) * l * r1 * .13;
  m += glow * exp(-max(0., box(p, uWin.xy, uWin.zw, .03)) * 16.) * (.25 + l) * .9;
  over(col, vec4(soft(m) * F.a, F.a));
}
/* her name and what she says, this far before the card */
void words(inout vec4 col, float z) {
  vec2 u = uv(hit(z));
  vec4 t = T(tText, u, 1.) * in1(u);
  col.rgb *= 1. - .5 * textureLod(tText, u + vec2(-.004, -.006), 2.).a * in1(u) * (1. - t.a);
  over(col, vec4(t.rgb * (1. + near * .15), t.a));
}
/* Pepper, where a ray meets her at q, and her shadow on what is behind her. False when it misses her. u: where that is in her picture, h: what is there, f: its color.
   Without a frame she only leaves the card at its top. Then the look may put its light on f, and putPepper puts her on the card. */
bool pepper(inout vec4 col, vec2 q, float edge, out vec2 u, out vec4 h, out vec3 f) {
  u = herUV(q);
  vec2 s = u + vec2(.025, -.028);
  col.rgb *= 1. - .42 * edge * textureLod(tHer, s, 4.5).a * in1(s);
  h = T(tHer, u, 1. / uHer.z) * in1(u);
  if (uWin.z > .49)
    h *= max(edge, step(.30, q.y));
  f = h.rgb / max(h.a, .003) * (.95 + .32 * near);
  return h.a > .003;
}
void putPepper(inout vec4 col, vec4 h, vec3 f) {
  over(col, vec4(soft(f) * h.a, h.a));
}`;

/** The back of the card: the pack's own picture, with its lines raised. */
const BACK_PART = `  if (bk) {
    for (int i = 1; i < 6; i++)
      col = mix(col, vec4(vec3(.62, .5, .3) * (.5 + .1 * float(i)), 1.),
                sat(.5 - box(hit(float(i) * .0045), vec2(0.), vec2(.5, .7), .034) / aa));
    vec2 u = vec2(.5 - p.x, .5 - p.y / 1.4);
    vec3 b = T(tBack, u, 1.).rgb;
    float l = L(b);
    vec3 n = normalize(vec3((L(T(tBack, u + vec2(.0015, 0.), 1.).rgb) - l) * -3.,
                            (L(T(tBack, u + vec2(0., .0011), 1.).rgb) - l) * 3., -1.)),
         R = uM * reflect(rd, n);
    R.x = -R.x;
    o = mix(col, vec4(b * .9 + b * room(R, .12) * .85 + uLamp * near * b * .6, 1.), edge);
    return;
  }`;

/** She wakes: a line of light goes up, and behind it the card is lit. */
const WAKE_PART = `  float up = p.y / 1.4 + .5 - uAct.y * 1.1, seen = uAct.x * smoothstep(.06, -.06, up);
  col.rgb *= mix(.08, 1., seen);
  col.rgb += (uInk * exp(-up * up * 900.) * step(uAct.y, 1.19) * edge + uInk * uAct.z * .25) * col.a;`;

/**
 * The whole text for one look. { tools: functions of its own, warp: bends the ray before anything is met, and may cover the card with W, as much as wa says,
 * scene: puts everything on its front into col }. What a scene finds: p, the place on the card; aa, the size of a dot; edge, 1 on the card; w, 1 in the hole of the frame; c, for a color.
 */
export const fingerFragment = ({ tools = '', warp = '', scene }) => `${INPUTS}
${LAYER_TOOLS}
${TOOLS}
${tools}
void main() {
  vec2 px = (gl_FragCoord.xy - .5 * uRes) * uView.x;
  ro = vec3(0, 0, uView.y) * uM;
  rd = normalize(vec3(px, -uView.y)) * uM;
  float aa = uView.x;
  bool bk = uBack > .5;
  vec3 W = vec3(0.);
  float wa = 0.;
  if (!bk) {
${warp}
  }
  vec2 p = hit(0.);
  {
    vec2 k = vec2(1., -1. / 1.4);
    gx = clamp(dFdx(p) * k, -.02, .02);
    gy = clamp(dFdy(p) * k, -.02, .02);
  }
  V = -rd;
  Lk = normalize(vec3(uKey.xy, mix(.7, .42, uLamp)) - vec3(p, 0.));
  near = exp(-dot(uKey.xy - p, uKey.xy - p) * 5.);
  float edge = sat(.5 - box(p, vec2(0.), vec2(.5, .7), .034) / aa);
  vec4 col = vec4(0.);
  { /* a soft shadow under it */
    vec2 s = (ro + rd * ((-.12 - ro.z) / rd.z)).xy;
    col.a = .42 * (1. - smoothstep(-.08, .09, box(s * .985 - vec2(.016, -.034), vec2(0.), vec2(.5, .7), .05)));
  }
${BACK_PART}
  float w = uWin.z < .49 ? T(tWin, uv(p), 1.).r * in1(uv(p)) : 1.;
  vec3 c;
${scene}
${WAKE_PART}
  col = mix(col, vec4(W, 1.), wa);
  o = clamp(col, 0., 1.);
}`;
