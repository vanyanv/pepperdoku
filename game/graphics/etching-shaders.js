// Three small programs that work out on the chip what the foil of a card needs to know about its painting. card-etching.js runs them, once for each card.
// In all of them: a, b, c are the pictures to read from, s the size of a dot or of the picture, u runs from 0 to 1.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.

/** One triangle over the whole picture. */
export const ETCHING_VERTEX = `#version 300 es
layout(location = 0) in vec2 p;
out vec2 u;
void main() {
  u = p*.5+.5;
  gl_Position = vec4(p, 0., 1.);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D a, b, c;
uniform vec2 s;
in vec2 u;
out vec4 o;
float lum(vec3 x) {
  return dot(x, vec3(.3, .59, .11));
}`;

/** One: which way the strokes of the painting run (double angle, still raw). */
export const STROKES = `${HEAD}
float l(vec2 d) {
  return lum(textureLod(a, u+d*s, 1.6).rgb);
}
void main() {
  float x = l(vec2(1, 0))-l(vec2(-1, 0)), y = l(vec2(0, 1))-l(vec2(0, -1));
  o = vec4(clamp(vec2(x*x-y*y, 2.*x*y)*14., -1., 1.)*.5+.5, 0, 1);
}`;

/** Two: the depth in two sheets, near and far, and the direction, side by side. b: the sheets, c: the raw direction */
export const DEPTH_AND_DIRECTION = `${HEAD}
void main() {
  float k = floor(u.x*4.);
  vec2 v = vec2(fract(u.x*4.), u.y);
  float r;
  if (k < 2.) {
    vec2 t = textureLod(b, v, 0.).rg;
    r = k < .5 ? t.x : t.y;
  } else {
    vec2 d = vec2(0);
    for (float i = 0.; i < 9.; i++) {
      vec2 j = (vec2(mod(i, 3.), floor(i/3.))-1.)*.011;
      d += (textureLod(c, v+j, 1.).rg-.502)+.35*(textureLod(c, v+j*3., 3.).rg-.502)+.12*(textureLod(c, v+j*8., 5.).rg-.502);
    }
    d = -d/(length(d)+1e-5);
    r = (k < 2.5 ? d.x : d.y)*.5+.5;
  }
  o = vec4(r);
}`;

/** Three: lines etched along the strokes, and beside them where she is, made sharp on the painting. b: the sheets, c: what the second one made */
export const ETCHING = `${HEAD}
uvec2 h2(ivec2 p) {
  uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u);
  uint n = (q.x^q.y)*1597334673u;
  return uvec2(n, n^(n >> 15));
}
float hs(ivec2 p) {
  uvec2 h = h2(p);
  return float((h.x^(h.x >> 14))&0xffffu)/65535.;
}
float vn(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hs(i), hs(i+ivec2(1, 0)), f.x), mix(hs(i+ivec2(0, 1)), hs(i+ivec2(1, 1)), f.x), f.y);
}
vec2 dir(vec2 v) {
  float x = textureLod(c, vec2((clamp(v.x, .004, .996)+2.)*.25, v.y), 0.).r*2.-1.,
    y = textureLod(c, vec2((clamp(v.x, .004, .996)+3.)*.25, v.y), 0.).r*2.-1.;
  float t = .5*atan(y, x);
  return vec2(cos(t), sin(t));
}
void main() {
  vec2 v = vec2(fract(u.x*2.), u.y);
  if (u.x < .5) {
    vec2 q = v*s;
    float r = vn(q/1.35)-.5, n = 1.;
    vec2 d0 = dir(v);
    for (float g = -1.; g < 2.; g += 2.) {
      vec2 x = q, d = d0*g;
      for (float i = 0.; i < 15.; i++) {
        x += d*1.05;
        vec2 e = dir(x/s);
        d = dot(e, d) < 0. ? -e : e;
        float w = 1.-i/17.;
        r += (vn(x/1.35)-.5)*w;
        n += w*w;
      }
    }
    float det = lum(textureLod(a, v, .5).rgb)-lum(textureLod(a, v, 3.).rgb);
    o = vec4(clamp(.5+.78*r/sqrt(n)+1.1*det, 0., 1.));
  }
  else {
    vec3 m = textureLod(a, v, .6).rgb;
    float w = 0., t = 0.;
    for (float i = 0.; i < 25.; i++) {
      vec2 j = (vec2(mod(i, 5.), floor(i/5.))-2.)*vec2(.0030, .00215);
      vec3 e = textureLod(a, v+j, .8).rgb-m;
      float k = exp(-dot(e, e)*70.)+.002;
      w += k;
      t += k*textureLod(b, v+j, 0.).b;
    }
    o = vec4(smoothstep(.22, .78, t/w));
  }
}`;
