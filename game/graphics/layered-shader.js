// How a layered card looks (layered-card.js): painted layers with real distance between them, a far place, a frame you look through, and Pepper, who steps out of it.
// One pass: a ray for every dot meets the layers from the back to the front. data/prints-layered.js says where they stand.
// The names of what is set from outside begin with u, pictures with t.
import { LAYER_TOOLS } from './layered-shader-tools.js';

const INPUTS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec3 uView, uKey;
uniform mat3 uM;
uniform vec4 uWin, uSky, uHer, uMid, uAct;
uniform vec2 uBeh;
uniform vec3 uPlate;
uniform float uT, uBack, uFilm, uVid, uLamp;
uniform int uKind;
uniform bool uJade;
uniform vec3 uInk, uInk2;
uniform vec2 uFit;
uniform sampler2D tSky, tMid, tHer, tFrame, tText, tBack, tFilm;
out vec4 o;
#define SUPER_RARE 0
#define FULL_ART 1
#define LEGENDARY 2
#define SPECIAL 3
#define MOVIE 4
#define REGULAR 5
#define RARE 6
#define OUTFIT 7`;

/** The back of the card: the pack's own picture, with its lines raised. */
const BACK_PART = `  if (bk) { /* the back */
    for (int i = 1; i < 6; i++) {
      float e = sat(.5 - box(hit(float(i) * .0045), vec2(0.), vec2(.5, .7), .034) / aa);
      col = mix(col, vec4(vec3(.62, .5, .3) * (.5 + .1 * float(i)), 1.), e);
    }
    vec2 u = vec2(.5 - p.x, .5 - p.y / 1.4);
    vec3 c = T(tBack, u, 1.).rgb;
    float l = L(c);
    vec3 n = normalize(vec3((L(T(tBack, u + vec2(.0015, 0.), 1.).rgb) - l) * -3.,
                            (L(T(tBack, u + vec2(0., .0011), 1.).rgb) - l) * 3., -1.)),
         R = uM * reflect(rd, n);
    R.x = -R.x;
    c = c * .9 + c * room(R, .12) * .85 + uLamp * near * c * .6;
    col = mix(col, vec4(c, 1.), edge);
    o = col;
    return;
  }`;

/** One solid piece of gold or jade: a walk over its heights, then light on every line of it. The print is carved into it. */
const SPECIAL_PART = `  if (uKind == SPECIAL) { /* one solid piece: a walk over the heights, then light on every line of it */
    for (int i = 1; i < 7; i++) {
      float e = sat(.5 - box(hit(-float(i) * .007), vec2(0.), vec2(.5, .7), .016) / aa);
      col = mix(col, vec4((uJade ? uInk * .8 : vec3(.86, .58, .18)) * (.72 - .08 * float(i) + .5 * near), 1.),
                e * (1. - col.a * step(.9, col.a)));
    }
    vec2 u = uv(p), q = vec2(-V.x, V.y / 1.4) / max(V.z, .3) * .045;
    float z = 0., h = 0., ph = 0.;
    for (int i = 0; i < 14; i++) {
      z = float(i) / 13.;
      h = 1. - textureLod(tMid, u + q * z, 1.).r;
      if (h <= z)
        break;
      ph = h;
    }
    u += q * mix(z - .0385, z, .5);
    float tx = textureLod(tText, u, 1.).a, e1 = .0022, H0 = T(tMid, u, 2.).r - tx * .2;
    vec2 g = vec2(T(tMid, u + vec2(e1, 0.), 2.).r - textureLod(tText, u + vec2(e1, 0.), 1.).a * .2 - H0,
                  T(tMid, u + vec2(0., e1 / 1.4), 2.).r - textureLod(tText, u + vec2(0., e1 / 1.4), 1.).a * .2 - H0);
    vec3 n = normalize(vec3(-g.x * 5.2, g.y * 5.2, 1.)), R = uM * reflect(rd, n);
    c = T(tSky, u, 1.).rgb;
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)),
          gold = smoothstep(.02, .16, c.r - c.b) * smoothstep(-.02, .1, c.g - c.b) *
                 smoothstep(.95, 1.35, c.r / max(c.g, .01)),
          gem = max((1. - gold) * smoothstep(.10, .3, mx - mn), smoothstep(.5, .66, (c.r - c.g) / max(mx, .1)));
    if (uJade)
      gold = smoothstep(.05, .16, c.r - c.b) * smoothstep(1.02, .92, c.g / max(c.r, .01));
    if (uJade)
      gem = 1. - gold * smoothstep(.1, .3, c.r - c.b);
    float l = L(c), occ = smoothstep(.0, .55, H0 + .16 * tx);
    vec3 au = mix(vec3(.42, .20, .045), vec3(1., .74, .30), smoothstep(.1, .85, l));
    float r1 = room(R, .10), r2 = room(R, .03);
    float lit = pow(sat(dot(reflect(-Lk, n), V)), 14.);
    vec3 met = au * (.20 + .88 * r1 * mix(.35, 1., occ)) +
               vec3(1., .84, .5) * (r2 * r2 * .15 + lit * (.45 + uLamp * 1.3) * (.3 + near)) * mix(.2, 1., occ);
    vec3 stone = c * (.75 + .7 * r1) + vec3(.9, 1., 1.) * (r2 * r2 * .12 + lit * .6) + c * c * near * 1.6;
    if (uJade) { /* light goes into it and comes out at the thin places */
      float th = 1. - H0;
      vec3 dc = c * c * 1.25;
      stone = dc * (.55 + .42 * r1) * mix(.55, 1., occ) +
              uInk * dc * (.35 * th * th + near * (.55 + uLamp) * (.25 + th)) +
              vec3(.8, 1., .9) * (r2 * r2 * .045 + lit * .34);
    }
    c = mix(met, stone, gem);
    c = uJade ? mix(c, vec3(1., .84, .44) * (.62 + .6 * r1), tx) : mix(c, c * vec3(.20, .13, .10), tx * .86);
    float eye = smoothstep(.12, .3, c.g - max(c.r, c.b * .9)) * gem * smoothstep(.34, .18, abs(u.y - .255) * 4.);
    c += (uJade ? vec3(0.) : vec3(.05, 1., .38)) * eye * (.10 + .08 * sin(uT * 1.6) + fl);
    float sp = pow(vn(u * vec2(420., 600.)), 18.) * smoothstep(.55, 1.4, r1 + lit * 2.) * 2.5;
    c += vec3(1., .9, .65) * sp * (uJade ? .25 : 1.);
    float band = (1. - u.y) - sweep * 1.25 + .12;
    float hot = exp(-band * band * 90.);
    c *= mix(.07, 1., smoothstep(.10, -.04, band));
    c += (uJade ? uInk : vec3(1., .62, .16)) * hot * (1.1 + H0) * step(sweep, .999);
    c = c / (1. + max(vec3(0.), c - .82) * .5);
    col = mix(col, vec4(sat(c), 1.), edge);
    o = col;
    return;
  }`;

/** Behind the frame: the far place, the film when one plays, and as much of Pepper as stays back there. */
const FAR_PART = `  /* --- behind the glass: the far place */
  vec2 ps = hit(-uSky.x);
  vec2 us = .5 + (uv(ps + uSky.zw) - .5) / uSky.y;
  vec3 I = T(tSky, us, 1. / uSky.y).rgb;
  float il = L(I);
  {
    vec3 R = uM * reflect(rd, vec3(0., 0., 1.));
    float h = dot(ps, vec2(.8, 1.1)) + (R.x - R.y) * 1.7, b = exp(-pow(fract(h * .5) - .5, 2.) * 26.);
    I += hue(h * 1.3 + il * .5) * I * b * (uKind == REGULAR ? .05 : uKind == RARE ? .34 : full ? .55 : .45);
    I *= 1. + near * (.25 + uLamp * .5);
  }
  I += uInk2 * (dust(ps, 9., .10, 3) * .8 + dust(hit(-uSky.x * .55), 6., .16, 91)) *
       (uKind == REGULAR ? 0. :
        uKind == RARE ? .35 :
                     .9);
  if (uFilm > 0.) {
    vec2 v = .5 + (uv(hit(-.10)) - .5) * .94;
    v = .5 + (v - .5) * uFit;
    v.y += uWin.y / 1.4 * .55;
    vec3 f = uVid > .5 ? T(tFilm, v, 1.).rgb : I;
    float r = length(p - vec2(0., .1)) + (vn(p * 9. + uT * .3) - .5) * .08,
          k = smoothstep(uFilm * 1.1, uFilm * 1.1 - .12, r);
    I = mix(I, f, k) + uInk * exp(-pow((r - uFilm * 1.1 + .03) / .03, 2.)) * (1. - uFilm) * 1.4;
  }
  float live = 1. - smoothstep(.0, .8, uFilm); /* in a film she is in the film */
  vec2 hz = hit(uHer.w * .3);
  vec2 hu = herUV(hz);
  float halo = textureLod(tHer, hu, 6.5).a * in1(hu) * live;
  I += uInk * halo * .34 * dark;
  {
    vec2 su = herUV(p + vec2(.02, .03));
    I *= 1. - .42 * textureLod(tHer, su, 4.5).a * in1(su) * live;
  }
  if (!full)
    I *= 1. - .62 * textureLod(tFrame, uv(p + vec2(.018, .030)), 4.5).a;
  I *= mix(.10, 1., dark);
  c = I;
  float A = w;
  /* --- she, as far as she is behind the frame */
  vec4 B = vec4(0.);
  if (uBeh.x < 1. && live > 0.) {
    B = her(-.05) * live;
    A = max(A, 0.);
    c = mix(c, c * (1. - B.a) + B.rgb * mix(.12, 1., dark), w);
  }
  col = mix(col, vec4(sat(c), 1.), A);`;

/** The frame: first its thickness, then its face. */
const FRAME_PART = `  /* --- the frame: its depth, then its face */
  if (!full) {
    float side = 0.;
    for (int i = 7; i > 0; i--) {
      float z = -float(i) * .0075;
      vec2 q = uv(hit(z));
      float a = T(tFrame, q, 1.).a * in1(q);
      if (a > .5)
        side = 1. - float(i) / 9.;
    }
    if (side > 0.)
      col = mix(col, vec4(mix(vec3(.05, .045, .06), uInk2 * .55, side * .6) * (.35 + side * .8), 1.), .96);
    if (F.a > .004) {
      vec2 u = uv(p);
      vec3 f = F.rgb / max(F.a, .004);
      float l = L(f), e = .0014;
      if (calmer) {
        float pl = smoothstep(-.004, .004, u.y - uPlate.x) * smoothstep(-.004, .004, uPlate.y - u.y) *
                   smoothstep(uPlate.z + .004, uPlate.z - .004, abs(u.x - .5));
        f = uKind == REGULAR ?
                mix(f * mix(vec3(1.), uInk, .10), f * uInk * 1.12, pl) :
                mix(f, uInk * (.26 + l * .62),
                    pl * step(max(f.r, max(f.g, f.b)) - min(f.r, min(f.g, f.b)), .09) * smoothstep(.62, .5, l));
      }
      vec2 g = vec2(L(T(tFrame, u + vec2(e, 0.), 1.).rgb) - l * F.a,
                    L(T(tFrame, u + vec2(0., e / 1.4), 1.).rgb) - l * F.a);
      float gk = uKind == RARE ? .9 : 2.6;
      vec3 n = normalize(vec3(-g.x * gk, g.y * gk, 1.)), R = uM * reflect(rd, n);
      float r1 = room(R, .09), r2 = room(R, .025), lit = pow(sat(dot(reflect(-Lk, n), V)), 18.);
      vec3 m = f * (.50 + .62 * r1) * (uKind == MOVIE ? .86 : 1.) +
               mix(f, vec3(1.), .35) * (r2 * r2 * .09 + lit * (.35 + uLamp) * (.25 + near)) * (.25 + l) +
               hue(u.x * 1.2 + R.x * 2.2 + R.y * 1.4) * l * r1 * (uKind == RARE ? .42 : .13);
      if (uKind == RARE)
        m *= .74;
      if (uKind == REGULAR)
        m = f * (.80 + .20 * r1 + .12 * near);
      float vein = uKind == MOVIE ? smoothstep(.10, .34, min(f.r, f.g) - f.b) * smoothstep(.45, .75, f.g) : 0.;
      m += uInk * vein * (.08 + .35 * pow(vn(vec2(uT * 5., u.y * 3.)), 2.) + fl * 1.6 + near * uLamp);
      float gd = uKind == LEGENDARY ? smoothstep(.10, .26, f.r - f.b) :
                 uKind == SUPER_RARE ? smoothstep(.55, .85, l) * .5 :
                 uKind == RARE ? smoothstep(.55, .85, l) * .35 :
                              0.;
      float bd = (1. - u.y) - sweep * 1.3 + .15;
      m += (uKind == LEGENDARY ? vec3(1., .78, .36) : uInk2) * gd *
           (exp(-bd * bd * 60.) * 2.4 + .16 * (1. + sin(uT * 1.3 + u.y * 9. + u.x * 5.)) * step(.9, sweep));
      m *= mix(.22, 1., max(dark, smoothstep(.05, -.1, bd)));
      {
        vec2 su = herUV(p + vec2(.028, .040));
        m *= 1. - .5 * textureLod(tHer, su, 4.).a * in1(su) * live * sat(uHer.w * 9.);
      }
      m = m / (1. + max(vec3(0.), m - .82) * .5);
      col = col * (1. - F.a) + vec4(sat(m) * F.a, F.a);
    }
  }`;

/** Pepper, who has come out of the frame. */
const PEPPER_PART = `  /* --- she, in front of it */
  if (live > 0.) {
    vec4 h = her(uHer.w) * live;
    vec2 u = herUV(hit(uHer.w));
    if (uBeh.x < 1.)
      h *= smoothstep(uBeh.x + uBeh.y, uBeh.x - uBeh.y, u.y + (vn(u * 14.) - .5) * .02);
    if (full) {
      h *= mix(1., edge, smoothstep(.55, .72, u.y));
    }
    if (h.a > .003) {
      vec3 f = h.rgb / h.a;
      float l = L(f), k = max(f.r, max(f.g, f.b)) - min(f.r, min(f.g, f.b));
      if (uKind == LEGENDARY) { /* inside her fur is the night itself: it stays where it is while she moves */
        vec2 d = hit(-1.15);
        vec3 s = T(tSky, .5 + (uv(d * .62 + vec2(.05, .36))) - .5, .62).rgb;
        s = (s * .30 + s * s * 1.15) * uPlate.x;
        s *= mix(1., .3, smoothstep(.2, .05, length((u - vec2(.5, .25)) * vec2(1., 1.3))));
        s += vec3(.9, .9, 1.) * (dust(d, 15., .0, 17) + dust(hit(-.7), 10., .0, 57) * .9) * 1.3;
        float m = (1. - smoothstep(.035, .17, l)) * (1. - smoothstep(.10, .26, k)) * smoothstep(.75, 1., h.a);
        f = mix(f, f * .6 + s * (.55 + .45 * smoothstep(.0, .06, l)), m * .92 * uAct.w);
      }
      vec2 e = vec2(.004, 0.);
      float gxx = textureLod(tHer, u + e.xy, 3.).a - textureLod(tHer, u - e.xy, 3.).a,
            gyy = textureLod(tHer, u + e.yx, 3.).a - textureLod(tHer, u - e.yx, 3.).a;
      float rim = sat(dot(vec2(-gxx, gyy), normalize(Lk.xy + .001)) * 1.6);
      f += uInk2 * rim * (.35 + .9 * near + uLamp * .6) * .8;
      f *= .94 + .28 * near + uLamp * near * .35;
      float gl = smoothstep(.55, .95, l) * room(uM * reflect(rd, vec3(0., 0., 1.)), .12);
      f += f * gl * .35;
      float ey = smoothstep(.22, .42, min(f.r, f.g) - f.b) * smoothstep(.5, .8, f.g) * step(u.y, .5);
      f += vec3(.75, 1., .15) * ey * (fl * .7 + (uKind == LEGENDARY ? .10 + .08 * sin(uT * 1.4) : 0.));
      f *= mix(.10, 1., max(dark, ey * uAct.w));
      f = f / (1. + max(vec3(0.), f - .85) * .5);
      col = col * (1. - h.a) + vec4(sat(f) * h.a, h.a);
    }
  }`;

/** What is in front of her: a wave, the rim of a tag, the words, small lights. */
const FRONT_PART = `  /* --- what is in front of her */
  if (uKind == FULL_ART) {
    vec2 q = hit(uMid.x), u = .5 + (uv(q - uMid.zw) - .5) / uMid.y;
    u.x += .012 * sin(uT * .8 + u.y * 7.) * (1. - u.y) + .004 * sin(uT * 1.9 + u.y * 23.);
    u.y += .006 * sin(uT * 1.1 + u.x * 6.);
    vec4 m = T(tMid, u, 1. / uMid.y) * in1(vec2(.5, u.y)) * edge;
    if (m.a > .003) {
      vec3 f = m.rgb / m.a;
      float l = L(f);
      vec3 R =
          uM * reflect(rd, normalize(vec3((vn(u * 26. + uT * .5) - .5) * .5, (vn(u * 21. - uT * .4) - .5) * .5, 1.)));
      f += (hue(l * .8 + R.x * 2. + u.x) * .22 + .3) * room(R, .05) * l * .6;
      f *= mix(.14, 1., dark);
      col = col * (1. - m.a) + vec4(sat(f) * m.a, m.a);
    }
  }
  if (tag) { /* a tag of cut metal */
    float e = sat(.5 - (abs(card + .020) - .0085) / aa) + sat(.5 - (abs(card + .036) - .0022) / aa),
          hl = sat(.5 - (abs(length(p - vec2(0., .655)) - .038) - .009) / aa);
    e = sat(e + hl);
    vec3 R = uM * reflect(rd, normalize(vec3(p * .35, 1.)));
    vec3 m = mix(uInk, uInk2, .45) * (.30 + .85 * room(R, .07)) + vec3(1.) * pow(room(R, .02), 2.) * .16;
    col = mix(col, vec4(sat(m) * mix(.15, 1., dark), 1.), e * edge);
    float b = smoothstep(-.34, -.56, p.y) * edge;
    col.rgb *= 1. - .72 * b * (1. - e);
  }
  {
    vec2 u = uv(hit(full ? .10 : .012));
    vec4 t = T(tText, u, 1.) * in1(u);
    float sh = textureLod(tText, u + vec2(-.004, -.006), 2.).a * in1(u);
    col.rgb *= 1. - (uKind == REGULAR ? 0. : .5) * sh * (1. - t.a);
    vec3 R = uM * reflect(rd, vec3(0., 0., 1.));
    vec3 f = t.rgb * (.94 + .5 * room(R, .16) * .35 + near * .15) * mix(.25, 1., dark);
    col = col * (1. - t.a) + vec4(f, t.a);
  }
  {
    float d = dust(hit(.20), 5., .13, 201) + dust(hit(.34), 3.2, .2, 411) * .8;
    d *= uKind == REGULAR ? 0. : uKind == RARE ? .3 : 1.;
    vec2 f = abs(hit(.2));
    d *= dark * smoothstep(.62, .5, f.x) * smoothstep(.87, .72, f.y) * smoothstep(-.46, -.38, hit(.2).y);
    col += vec4(uInk2 * d, d * .15);
  }`;

/** The card in space, its shadow, and then each part over the one before. */
export const LAYERED_FRAGMENT = `${INPUTS}
${LAYER_TOOLS}
void main() {
  vec2 px = (gl_FragCoord.xy - .5 * uRes) * uView.x;
  ro = vec3(0, 0, uView.y) * uM;
  rd = normalize(vec3(px, -uView.y)) * uM;
  float aa = uView.x;
  bool bk = uBack > .5;
  vec2 p = hit(0.);
  {
    vec2 k = vec2(1., -1. / 1.4);
    gx = dFdx(p) * k;
    gy = dFdy(p) * k;
  }
  vec3 V = -rd;
  vec3 Lk = normalize(vec3(uKey.xy, mix(.7, .42, uLamp)) - vec3(p, 0.));
  float kd = length(uKey.xy - p), near = exp(-kd * kd * 5.);
  bool tag = uKind == OUTFIT;
  float card = box(p, vec2(0.), vec2(.5, .7), uKind == SPECIAL ? .016 : .034);
  if (tag) {
    vec2 q = abs(p);
    card = max(card, (q.x + q.y - 1.06) * .7071 * step(0., p.y) + (-1.) * step(p.y, 0.));
    card = max(card, .026 - length(p - vec2(0., .655)));
  }
  float edge = sat(.5 - card / aa);
  vec4 col = vec4(0.);
  /* a soft shadow under it */
  {
    vec2 s = (ro + rd * ((-.12 - ro.z) / rd.z)).xy;
    float d = box(s * .985 - vec2(.016, -.034), vec2(0.), vec2(.5, .7), .05);
    col.a = .42 * (1. - smoothstep(-.08, .09, d));
  }
${BACK_PART}
  float dark = uAct.x, sweep = uAct.y, fl = uAct.z;
  vec3 c;
${SPECIAL_PART}
  bool full = uKind == FULL_ART || tag, calmer = uKind == REGULAR || uKind == RARE;
  vec4 F = vec4(0.);
  if (!full)
    F = T(tFrame, uv(p), 1.) * in1(uv(p));
  float w = full ? edge : sat(.5 - box(p, uWin.xy, uWin.zw, calmer ? .004 : .03) / aa);
${FAR_PART}
${FRAME_PART}
${PEPPER_PART}
${FRONT_PART}
  if (fl > 0.)
    col.rgb += uInk * fl * .10 * col.a;
  o = clamp(col, 0., 1.);
}`;
