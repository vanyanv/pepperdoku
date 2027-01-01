// Pepper in an outfit, alive, in the place it belongs to: the program for outfit-stage.js, built from one scene of outfit-scenes.js.
// R: the place, H: she, cut out, D: how near everything is (left she, right the place), L: the soft light around her (outfit-glow.js).
// A: how much of the picture the canvas shows, B: where she stands and how tall she is, X: [width of her picture, her light going off, a random number],
// P: the finger [x, y, how bright], Z: where she looks, and how far her eyes are closed, V: how much of her is revealed, k: how it is tilted, t: seconds.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.
import { glColorOf } from '../lib/colors.js';
import { BEAM, SHAPES } from './effect-shapes.js';
import { colorText } from './outfit-shader.js';

/** One triangle over the whole canvas, 0 is at the top. */
export const STAGE_VERTEX = `#version 300 es
layout(location = 0) in vec2 p;
out vec2 c;
void main() {
  c = vec2(p.x*.5+.5, .5-p.y*.5);
  gl_Position = vec4(p, 0., 1.);
}`;

/** Leaves that turn in the air, and a softer fire than the small one on the cards. face: 1 in front of her face, where nothing may fly by */
const LEAVES_AND_FIRE = `float face;
vec3 leaf(vec2 p, float s, float v) {
  p.x += sin(p.y*3.+t*.7)*.06+t*.03;
  p.y -= t*v;
  vec2 g = floor(p*s), f = fract(p*s)-.5, h = h2(g);
  if (h.y < .5)return vec3(0.);
  f -= (h-.5)*.5;
  float a = t*(h.x+.4)*1.7+h.y*6.;
  f = mat2(cos(a), -sin(a), sin(a), cos(a))*f;
  f.y *= 1.55+.65*sin(t*2.+h.x*9.);
  float e = .095*(1.-.30*smoothstep(.035, 0., abs(f.y))*smoothstep(.02, .09, f.x));
  float w = mix(1., .45, smoothstep(.02, -.10, f.x));
  float l = length(vec2(f.x, f.y/w));
  return vec3(smoothstep(e, e-.014, l), clamp(.62+f.x*3.4-abs(f.y)*3., 0., 1.), h.x);
}
vec4 leaves(vec2 s, vec3 d, vec3 l) {
  vec4 c = vec4(0.);
  for (float i = 0.; i < 3.; i++) {
    vec3 q = leaf(s+i*3.7, 4.6+i*2.3, .07+i*.035);
    q.x *= 1.-face;
    c = mix(c, vec4(mix(d, l, q.y)*(.8+.35*q.z), 1.), q.x);
  }
  return c;
}
float leaf1(vec2 p, float s, float v) {
  return leaf(p, s*1.05, v).x;
}
float fire(vec2 s, float h) {
  float y = max(0., .94-s.y);
  if (h < .001 || y > h*1.6)return 0.;
  vec2 p = vec2(s.x*8.5, s.y*2.3+t*1.35);
  p.x += (vn(vec2(s.x*4., s.y*5.+t*1.7))-.5)*1.5;
  float n = vn(p)*.62+vn(p*vec2(2.3, 2.1)+vec2(3., t*.9))*.38;
  float f = n*1.5-.28-y/h*.78-.6*(1.-smoothstep(0., .3, h));
  return clamp(f, 0., 1.)*.8;
}
float fl1(float f) {
  return smoothstep(.0, .45, f)*.9;
}
vec3 heat1(float f) {
  return mix(mix(vec3(.75, .08, .01), vec3(1., .42, .05), smoothstep(0., .3, f)), vec3(1., .86, .45), smoothstep(.3, .7, f));
}`;

/** What color her clothes shine in, by `foil`: their own, a little colorful, all colors. */
const FOIL = {
  1: 'mix(vec3(1.), b/max(hi, .05), .5)',
  2: 'mix(b/max(hi, .05), hue(dot(N.xy, vec2(1.6, 1.1))+u.y*.8+k.x*.5), .35)*1.15',
  3: 'hue(dot(N.xy, vec2(2.2, 1.5))+u.y*1.4+k.x*.7)*1.2',
};

const numbers = list => list.map(value => value.toFixed(4));

/** scene: see outfit-scenes.js. An older outfit brings its own functions, and its own beam when it has a place: see old-outfit-scene.js */
export const stageFragment = scene => `#version 300 es
precision highp float;
precision highp int;
in vec2 c;
out vec4 O;
uniform sampler2D R, H, D, L;
uniform vec2 k, A;
uniform vec3 P, B, X;
uniform float t, V;
uniform vec3 Z;
#define K k
const vec4 EY = vec4(${numbers(scene.eyes.slice(0, 4))});
const vec2 ER = vec2(${numbers(scene.eyes.slice(4))});
${SHAPES}
${LEAVES_AND_FIRE}
${scene.hasPlace ? '' : BEAM}
${scene.functions || `const vec3 gc = ${colorText(glColorOf(scene.glow))};`}
vec2 bend_(vec2 s) {
  ${scene.bend || 'return s;'}
}
vec4 near_(vec2 s) {
  ${scene.near || 'return vec4(0.);'}
}
float dr(vec2 u) {
  return texture(D, vec2(clamp(u.x, .004, .996)*.5+.5, u.y)).r;
}
float dh(vec2 u) {
  return texture(D, vec2(clamp(u.x, .004, .996)*.5, u.y)).r;
}
float lm(vec3 v) {
  return dot(v, vec3(.3, .59, .11));
}
vec4 her(vec2 u) {
  return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? vec4(0.) : texture(H, u);
}
void main() {
  // y: 0 top, 1 bottom. s: the same, with the place's own width of .75
  vec2 s = vec2((c.x-.5)*A.x+.375, (c.y-.5)*A.y+.5);
  // the place: near things in it move more
  vec2 r = bend_(s);
  r = (r-vec2(.375, .5))*.93+vec2(.375, .5);
  for (int i = 0; i < 2; i++) {
    float d = dr(r/vec2(.75, 1.));
    r = (bend_(s)-vec2(.375, .5))*.93+vec2(.375, .5)-k*(.010+.030*d)*vec2(.75, 1.);
  }
  vec3 b = texture(R, r/vec2(.75, 1.)).rgb, o = vec3(0.);
  {
    ${scene.back || ''}
  }
  // she: breathing, her clothes swaying, and nearer than the place
  vec2 u = vec2((s.x-.375-B.x)/(B.z*X.x)+.5, (s.y-(1.-B.y-B.z))/B.z);
  float br = sin(t*1.5);
  u.y = 1.-(1.-u.y)/(1.+.007*br);
  u.x = .5+(u.x-.5)/(1.+.005*br*smoothstep(1., .4, u.y));
  vec2 v = u-.5;
  u.x += ${(scene.sway || 0.7).toFixed(2)}*(sin(u.y*11.-t*2.1+v.x*3.)*.0052+sin(u.y*23.-t*3.3)*.0018)*smoothstep(.10, .42, abs(v.x))
    *smoothstep(.2, .75, u.y);
  u.x += v.x > .22 ? sin(t*1.25+u.y*3.)*.006*smoothstep(.22, .45, v.x) : 0.;
  vec2 u0 = u+k*vec2(.022, .014);
  u = u0;
  for (int i = 0; i < 2; i++)u = u0-k*(dh(u)-.5)*vec2(.060, .038);
  {
    vec2 fc = (u-vec2((EY.x+EY.z)*.5, EY.y+.02))/vec2(.24, .17);
    u -= Z.xy*vec2(.013, .009)*exp(-dot(fc, fc));
  }
  vec4 f = her(u);
  for (int i = 0; i < 2; i++) {
    vec2 c0 = i == 0 ? EY.xy : EY.zw, q = (u-c0)/ER;
    float d = dot(q, q), y = -1.25+2.5*Z.z+q.x*q.x*.25;
    if (d < 1.7 && Z.z > .01) {
      vec4 fur = her(vec2(u.x, c0.y-ER.y*1.5+q.y*ER.y*.12));
      float m = smoothstep(1.7, 1.25, d)*smoothstep(.06, -.06, q.y-y);
      f = mix(f, vec4(fur.rgb*(.92-.45*smoothstep(.22, .0, abs(q.y-y))), fur.a), m);
    }
  }
  float a = f.a;
  vec4 g = texture(L, (u+.15)/1.3);
  float pulse = .86+.14*sin(t*1.7);
  // her shadow on the place, and her light around her
  b *= 1.-.42*smoothstep(.05, .9, g.a)*(1.-a)*smoothstep(.1, .9, s.y);
  {
    vec2 q = (s-vec2(.375+B.x, 1.-B.y))/vec2(B.z*X.x*.46, .035);
    b *= 1.-.75*exp(-dot(q, q));
  }
  o += gc*pow(g.a, 1.5)*(1.-a)*.30*pulse*V;
  // the finger: a lamp, and a push that sends a wave through the picture
  vec2 m = s-vec2((P.x-.5)*A.x+.375, (P.y-.5)*A.y+.5);
  float ml = length(m), lamp = exp(-ml*ml*16.)*P.z;
  o += gc*lamp*.22;
  b = 1.-(1.-clamp(b, 0., 1.))*(1.-clamp(o*mix(.35, 1., V), 0., 1.));
  if (a > .003) {
    vec3 z = f.rgb/a;
    b *= 1.-a;
    vec3 w = b;
    {
      vec3 b = z;
      float lum = lm(b), hi = max(b.r, max(b.g, b.b)),
        sat = clamp((hi-min(b.r, min(b.g, b.b)))*2.1-.22, 0., 1.)*smoothstep(.12, .4, hi);
      vec3 e = b*pow(clamp(sat*hi*1.25-.25, 0., 1.), 2.);
      // the shape of her: from how near it is, and from the brush
      vec2 q = vec2(.006, 0.);
      vec2 n = vec2(dh(u+q.xy)-dh(u-q.xy), dh(u+q.yx)-dh(u-q.yx))*5.;
      vec2 q2 = vec2(.0022, 0.);
      n += vec2(lm(her(u+q2.xy).rgb)-lm(her(u-q2.xy).rgb), lm(her(u+q2.yx).rgb)-lm(her(u-q2.yx).rgb))*.95;
      vec3 N = normalize(vec3(-n, 1.));
      float edge = smoothstep(.92, .45, g.a)*smoothstep(0., .5, 1.-g.a);
      vec3 rl = textureLod(R, r/vec2(.75, 1.)-N.xy*.16, 5.).rgb;
      vec3 rim = vec3(edge)*(.35+.65*clamp(length(N.xy)*1.6, 0., 1.));
      b += rim*(rl*1.5+gc*.25)*pulse*${scene.isOld ? '.45' : '1.'};
      // two lights: one goes round slowly, one is the finger
      vec3 l1 = normalize(vec3(sin(t*.55+.6)*.75+k.x*1.2, -.55+k.y*.9, .75)), l2 = normalize(vec3(-m*3.2, .45));
      float s1 = pow(max(dot(N, normalize(l1+vec3(0, 0, 1.))), 0.), 34.),
        s2 = pow(max(dot(N, normalize(l2+vec3(0, 0, 1.))), 0.), 22.)*lamp*2.4;
      float stuff = max(sat, smoothstep(.42, .8, lum));
      vec3 tint = ${FOIL[scene.foil]};
      b *= .93+.14*dot(N, l1);
      b += tint*(s1*.75+s2)*stuff+gc*lamp*(.10+.3*lum);
      // a gleam that runs over everything that is not fur
      float gl = pow(.5+.5*sin((u.x*.8+u.y)*7.-t*1.15+k.x*3.), 26.);
      b += tint*gl*stuff*.42;
      {
        ${scene.her || ''}
      }
      // her eyes keep their own color
      float eye = smoothstep(.10, .26, min(z.r, z.g)-z.b)*smoothstep(.75, .92, z.g/max(z.r, .01))*smoothstep(.42, .36, u.y)
        *smoothstep(.3, .12, abs(v.x));
      b = mix(b, z*1.06, eye);
      // the light climbs up her: dark, a bright line, then all of her
      float y = 1.-u.y+.05*(vn(u*9.+t*.6)-.5)+.02*(vn(u*31.-t)-.5), up = V*1.35-.15;
      float lit = smoothstep(up+.02, up-.10, y);
      b = mix(rim*gc*.9+z*.03, b, lit)
        +gc*(.35*exp(-pow((y-up)*16., 2.))+1.3*exp(-pow((y-up)*110., 2.)))*step(.001, V)*step(V, .999);
      w += b*a;
    }
    b = w;
  }
  // light that spills over from what shines
  b += g.rgb*(.42+.22*sin(t*1.7))*V;
  face = smoothstep(.19, .13, length((s-vec2(.375+B.x+((EY.x+EY.z)*.5-.5)*B.z*X.x, 1.-B.y-B.z*(1.-EY.y)))/vec2(B.z*1.15, B.z)));
  vec4 nr = near_(s-k*.05);
  nr *= mix(.4, 1., V);
  b = b*(1.-min(nr.a, 1.))+nr.rgb;
  // once, strong: her light goes off
  if (X.y > 0.) {
    float z = X.y;
    vec2 q = s-vec2(.375+B.x, 1.-B.y-B.z*.55);
    float l = length(q), an = atan(q.y, q.x);
    b += gc*(exp(-l*3.2)*pow(1.-z, 3.)*1.3*(1.-a*.94)+smoothstep(.045, 0., abs(l-z*1.1))*(1.-z)*mix(.6, .18, a));
    for (float i = 0.; i < 3.; i++) {
      float n = 26.+i*15., c0 = floor(an/6.2832*n), h = h1(vec2(c0, i+X.z)), h3 = h1(vec2(c0+7., i+X.z));
      float rr = (1.-pow(1.-z, 2.4))*(.35+.75*h), aa = (c0+.25+.5*h3)/n*6.2832;
      vec2 pp = vec2(cos(aa), sin(aa))*rr+vec2(0., z*z*.28);
      float d = length(q-pp);
      b += mix(gc, vec3(1.), .45)*(smoothstep(.0075, 0., d)*2.+.00012/(d*d+.00012)*.8)*(1.-z)*step(.25, h3);
    }
  }
  vec2 vg = c-.5;
  b *= 1.-.42*dot(vg, vg)*1.4;
  b *= mix(.30, 1., smoothstep(0., .5, V));
  O = vec4(clamp(b, 0., 1.), 1.);
}`;
