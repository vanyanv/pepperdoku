// What the graphics chip runs for the pack in your hand (pack-bag.js) and for everything that flies (flying-shapes.js).

/** How full the bag is at a point, 0 at its edges */
const PUFF = `float puff(vec2 p) {
  float a = clamp(p.x, 0., 1.), b = clamp((p.y-.055)/.89, 0., 1.);
  return pow(max(sin(3.1416*a), 0.), .55)*pow(max(sin(3.1416*b), 0.), .42);
}`;
/** n: which way the foil faces at p. q: where that is, in pixels from the middle of the bag */
const SURFACE = `  float e = .004, z = puff(p), k = uPuff*uSize.x;
  n = normalize(vec3(-(puff(p+vec2(e, 0))-puff(p-vec2(e, 0)))/(2.*e)*uPuff,
    -(puff(p+vec2(0, e))-puff(p-vec2(0, e)))/(2.*e)*uPuff*uSize.x/uSize.y, 1.));
  vec3 q = vec3((p.x-.5)*uSize.x, (p.y-.5)*uSize.y, z*k+.8);`;
/** The back of the bag is its front, turned inside out. */
const OTHER_SIDE = `  if (uSide < 0.) {
    q.z = -q.z;
    n.z = -n.z;
  }`;
/** Turns q with the bag, and puts it on the screen, as seen from 1500 pixels away. */
const PLACE = `  q = uM*q;
  n = normalize(uM*n);
  pos = q;
  float w = 1500./(1500.-q.z);
  vec2 s = uAt+q.xy*w;
  gl_Position = vec4(s.x/uRes.x*2.-1., 1.-s.y/uRes.y*2., -q.z/3000., 1.);`;
/** Noise, and a strip of light */
const FOIL_NOISE = `float h(vec2 p) {
  p = fract(p*vec2(123.34, 456.21));
  p += dot(p, p+45.32);
  return fract(p.x*p.y);
}
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1, 0)), f.x), mix(h(i+vec2(0, 1)), h(i+vec2(1, 1)), f.x), f.y);
}
float strip(float x, float a, float w) {
  x = (x-a)/w;
  return exp(-x*x);
}`;
/** c: the picture t with the creases and lights of the foil */
const FOIL_LIGHT = `  vec3 N = normalize(n+vec3(vn(v*vec2(9., 14.))-.5, vn(v*vec2(10., 13.)+40.)-.5, 0.)*.34
    +vec3(vn(v*vec2(34., 46.))-.5, vn(v*vec2(31., 44.)+9.)-.5, 0.)*.13);
  if (N.z < 0.)N = -N;
  vec3 R = reflect(vec3(0, 0, -1), N);
  float sh = strip(R.x*.9+R.y*-.42, .22, .13)+.8*strip(R.x*.86-R.y*.5, -.42, .09)+.5*strip(R.y, -.72, .2);
  float dif = clamp(dot(N, normalize(vec3(-.35, -.55, .8))), 0., 1.);
  vec3 c = t.rgb/t.a;
  float lu = dot(c, vec3(.3, .6, .1));
  vec3 hue = .5+.5*cos(6.283*(R.x*1.1+R.y*.8+v.y*.5+vec3(0., .33, .67)));
  c = c*(.62+.52*dif)+(vec3(.55)+hue*.5)*sh*(.20+.34*lu)+hue*.09*(1.-dif);`;

/** c: shines from inside. uGlow: how much */
const GLOW = `  c += uInk*uGlow*(smoothstep(.25, .8, lu)*.9+.12)*(.75+.25*sin(uT*9.))*t.rgb*1.5;`;
/** c: its upper edge keeps its own color in the light, and the closer to the hole, the brighter it gets */
const FLARE = `
  c = mix(c, t.rgb*(.6+.7*dif), .75*smoothstep(.1, .07, v.y)*(1.-uHole.z));
  c += mix(uInk, vec3(1.), .4)*uHole.z*uHole.z*(.36+.9*lu);
`;
/** Draws the bag out like a thread, its upper end first, and around and into the hole at uHole.xy. uHole.z: how far that has gone, 0 to 1 */
const FALL_IN = `  if (uHole.z > 0.) {
    float k = clamp(uHole.z*2.1-p.y*1.05, 0., 1.), gone = k*k*(3.-2.*k), thin = sin(gone*3.1416), a = gone*gone*5.5;
    vec2 o = (s-uHole.xy)*(1.-gone)*mix(1., .55, thin*.8);
    o = mat2(cos(a), sin(a), -sin(a), cos(a))*o*vec2(mix(1., .5, thin), 1.+.35*thin);
    s = uHole.xy+o;
    gl_Position.xy = vec2(s.x/uRes.x*2.-1., 1.-s.y/uRes.y*2.);
  }`;

/**
 * Where every point of the foil bag lies. g: the point, 0 to 1 across and down.
 * uStrip 1: only the strip above the seam, which rolls up where it is torn off. uSide -1: the back of the bag.
 * uFront: how far the seam is open, uDir: from which side. uFly: where the torn off strip has flown to.
 * flies: for the bag that a black hole swallows, see FALL_IN
 */
const bagPoints = flies => `attribute vec2 g;
uniform vec2 uRes, uAt, uSize;
uniform mat3 uM;
uniform float uSide, uStrip, uFront, uDir, uOpen, uPuff, uT;
uniform vec4 uFly;${flies ? '\nuniform vec3 uHole;' : ''}
varying vec2 v;
varying vec3 n, pos;
varying float back;
const float CUT = .088;
${PUFF}
void main() {
  vec2 p = g;
  if (uStrip > .5)p.y = g.y*.1;
  else p.y = .075+g.y*.925;
  v = p;
  float torn = uDir > 0. ? uFront-p.x : p.x-(1.-uFront);
  back = torn;
${SURFACE}
  float gape = smoothstep(0., .35, torn)*uOpen*exp(-max(p.y-CUT, 0.)*9.);
  if (uStrip < .5) {
    q.z += gape*uSize.x*.075;
    q.y += gape*uSize.x*.012;
    n.y += gape*.5;
  }
  else if (torn > 0.) {
    float R = uSize.x*.17, d = torn*uSize.x, a = min(d/R, 2.5), o = max(d-2.5*R, 0.);
    vec2 c = vec2(sin(a), 1.-cos(a))*R+vec2(cos(a), sin(a))*o;
    float x0 = ((uDir > 0. ? uFront : 1.-uFront)-.5)*uSize.x;
    q.x = x0-sign(uDir)*c.x;
    q.z += c.y*.75;
    q.y -= c.y*.62;
    n = normalize(vec3(sign(uDir)*sin(a)*.9, -.2, cos(a)));
  }
${OTHER_SIDE}
  if (uStrip > .5 && uFly.w > 0.) {
    float s = sin(uFly.z), co = cos(uFly.z);
    q.xy = mat2(co, s, -s, co)*(q.xy-vec2(0, -.45*uSize.y))+vec2(0, -.45*uSize.y)+uFly.xy;
  }
${PLACE}${flies ? '\n' + FALL_IN : ''}
}`;

/** The color of the bag: its picture, the foil's creases and lights, the torn edge, and the light from inside. */
const bagColors = flies => `precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uSide, uStrip, uFront, uDir, uT, uHot, uFade;
uniform vec3 uInk;${flies ? '\nuniform float uGlow;\nuniform vec3 uHole;' : ''}
varying vec2 v;
varying vec3 n, pos;
varying float back;
${FOIL_NOISE}
void main() {
  float jag = .088+(vn(vec2(v.x*26., 3.))-.5)*.010+(vn(vec2(v.x*90., 7.))-.5)*.004, d = v.y-jag;
  if (uStrip > .5 ? d > 0. : d < 0.)discard;
  vec4 t = texture2D(uTex, vec2(uSide < 0. ? 1.-v.x : v.x, v.y));
  if (t.a < .4)discard;
${FOIL_LIGHT}
  float tr = smoothstep(-.004, .004, back), lip = exp(-abs(d)*190.)*tr;
  c = mix(c, vec3(.93, .95, 1.)*(.7+.4*vn(v*vec2(160., 400.))), lip*.95);
  c += uInk*uHot*tr*exp(-abs(d)*(uStrip > .5 ? 26. : 13.))*1.15;
  if (gl_FrontFacing == false && uStrip > .5)c = mix(vec3(.72, .74, .8)*(.5+.6*dif)+sh*.5, c, .12);
${flies ? GLOW + FLARE : ''}  gl_FragColor = vec4(min(c, 1.), 1.)*uFade;
}`;
/** The bag, and the one that flies into a black hole */
export const BAG = [bagPoints(false), bagColors(false)],
  FLYING_BAG = [bagPoints(true), bagColors(true)];

/** Corners of flat shapes. p: place, q: place in the sheet, c: color, m: 1 adds light instead of covering what is behind. */
export const SHAPE_POINTS = `attribute vec2 p, q;
attribute vec4 c;
attribute float m;
uniform vec2 s;
varying vec2 u;
varying vec4 k;
varying float n;
void main() {
  u = q;
  k = c;
  n = m;
  gl_Position = vec4(p.x/s.x*2.-1., 1.-p.y/s.y*2., 0, 1);
}`;

/** A flat shape: its picture from the sheet, in its color. */
export const SHAPE_COLORS = `precision mediump float;
uniform sampler2D t;
varying vec2 u;
varying vec4 k;
varying float n;
void main() {
  vec4 x = texture2D(t, u)*k.a;
  gl_FragColor = vec4(k.rgb*x.rgb, x.a*(1.-n));
}`;

/**
 * The pieces of a bag that lightning has struck (pack-pieces.js). g: the point, c: the middle of its piece, both 0 to 1. r: four dice for each piece.
 * e: how far it is from the edge of its piece, in widths of the bag. uHit: where it was struck, 0 to 1. uCrack: how far the cracks have gone.
 * uGone: seconds since it burst. Lengths come from a bag that was 1.77 wide.
 */
export const PIECE_POINTS = `attribute vec2 g, c;
attribute vec4 r;
attribute float e1;
uniform vec2 uRes, uAt, uSize, uHit;
uniform mat3 uM;
uniform float uSide, uPuff, uCrack, uGone;
varying vec2 v;
varying vec3 n, pos;
varying float edge, reach;
${PUFF}
mat3 turned(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1.-c;
  return mat3(c+a.x*a.x*k, a.x*a.y*k+a.z*s, a.x*a.z*k-a.y*s, a.y*a.x*k-a.z*s, c+a.y*a.y*k, a.y*a.z*k+a.x*s,
    a.z*a.x*k+a.y*s, a.z*a.y*k-a.x*s, c+a.z*a.z*k);
}
void main() {
  vec2 p = g;
  v = p;
  edge = e1;
  float unit = uSize.x/1.77;
  vec2 from = (c-uHit)*uSize/unit, away = normalize(from+.001);
  reach = length(from);
${SURFACE}
${OTHER_SIDE}
  q += vec3(away*.5, uSide)*uCrack*.05*r.x*unit*smoothstep(uCrack*2.6, 0., reach);
  if (uGone > 0.) {
    float t = uGone;
    mat3 m = turned(normalize(r.xyz-.5), t*(2.+r.w*7.));
    vec3 o = vec3((c-.5)*uSize, 0.), speed = vec3(away*(1.6+r.x*3.4), 2.+r.y*9.);
    q = m*(q-o)+o+(speed*t*(1.-.18*t)+vec3(0., 1.1*t*t-.9*t, 0.))*unit;
    n = m*n;
  }
  q.z = min(q.z, 1200.);
${PLACE}
}`;

/** The color of a piece: foil as before, and light in the cracks around it, as far as they have gone. */
export const PIECE_COLORS = `precision highp float;
uniform sampler2D uTex;
uniform float uSide, uT, uFade, uCrack, uGone, uGlow;
uniform vec3 uInk;
varying vec2 v;
varying vec3 n, pos;
varying float edge, reach;
${FOIL_NOISE}
void main() {
  vec4 t = texture2D(uTex, vec2(uSide < 0. ? 1.-v.x : v.x, v.y));
  if (t.a < .4)discard;
${FOIL_LIGHT}
  float on = smoothstep(uCrack*2.9, uCrack*2.9-.5, reach)*step(.01, uCrack);
${GLOW}
  c += (vec3(1., .98, .88)*smoothstep(.022, 0., edge)*1.25+uInk*smoothstep(.1, 0., edge)*.5)*on;
  if (uGone > 0.)c += uInk*exp(-uGone*3.)*.8;
  gl_FragColor = vec4(min(c, 1.), 1.)*uFade;
}`;
