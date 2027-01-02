// How a card looks, worked out for every dot by the graphics chip: the card in space with its edge and shadow, the painting with depth, the print, and ten
// kinds of foil under the lights of a room. foil-card.js draws with it, card-materials.js holds the numbers it is given.
// The names of what is set from outside begin with u, pictures with t. All in card widths, the middle of the card is 0, 0.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.

/** One triangle over the whole canvas. */
export const CARD_VERTEX = `#version 300 es
in vec2 p;
void main() {
  gl_Position = vec4(p, 0., 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 uRes;
uniform vec3 uView, uKey;
uniform mat3 uM;
uniform vec4 uTune, uAt, uFilm, uWin;
uniform vec3 uInk, uNum, uCore;
uniform float uT, uDeep, uSink, uThick, uBack, uLamp, uSee, uNz, uHasNum, uHasArt, uHole, uGrain, uVid, uZoom, uHoleY;
uniform vec4 uEyes;
uniform int uShape, uKind, uFoil, uNFoil, uPFoil;
uniform float uLoop;
uniform vec4 uPic, uHer;
uniform sampler2D tArt, tBg, tGeo, tTex, tNum, tInk, tMask, tFilm;
out vec4 o;
#define K vec3(.059,.051,.055)
float sat(float x) {
  return clamp(x, 0., 1.);
}
vec3 sat(vec3 x) {
  return clamp(x, 0., 1.);
}
uvec2 h2(ivec2 p) {
  uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u);
  uint n = (q.x^q.y)*1597334673u;
  return uvec2(n, n*48271u^(n >> 15));
}
vec2 hash(ivec2 p) {
  uvec2 h = h2(p);
  h ^= h >> 14;
  return vec2(h&0xffffu)/65535.;
}
float vn(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i).x, hash(i+ivec2(1, 0)).x, f.x), mix(hash(i+ivec2(0, 1)).x, hash(i+ivec2(1, 1)).x, f.x), f.y);
}
float fbm(vec2 p) {
  return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;
}
/* cells: xy = random of the nearest, z = distance to the crack */
vec3 cells(vec2 p) {
  ivec2 b = ivec2(floor(p));
  vec2 f = fract(p), mr;
  float d = 9., e = 9.;
  ivec2 id;
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    ivec2 g = ivec2(i, j);
    vec2 r = vec2(g)+.1+.8*hash(b+g)-f;
    float q = dot(r, r);
    if (q < d) {
      e = d;
      d = q;
      mr = r;
      id = b+g;
    } else e = min(e, q);
  }
  return vec3(hash(id+77), sqrt(e)-sqrt(d));
}
/* a wavelength in nm as light */
vec3 wave(float l) {
  vec3 x = (l-vec3(608., 540., 455.))/vec3(56., 48., 40.);
  return exp(-x*x)*vec3(1., .92, 1.1)+vec3(.28, 0., .0)*exp(-pow((l-425.)/24., 2.));
}
/* a ruled mirror: grooves along t. Orders one to three of the grating equation, and the plain mirror image */
vec3 grate(vec3 V, vec3 L, vec2 t, vec2 n, float d, float w) {
  vec2 h = L.xy+V.xy+n;
  float a = dot(h, t), b = abs(dot(h, vec2(-t.y, t.x)))*d;
  return exp(-a*a/w)*(wave(b)+.75*wave(b*.5)+.55*wave(b*.3333)+vec3(.8)*exp(-b*b/9e3));
}
/* the room the card is held in: two strip lights, a window, a dark floor */
float room(vec3 r, float s) {
  float a = dot(r.xy, vec2(-.42, .9)), b = dot(r.xy, vec2(.92, .38));
  return .12+.08*sat(r.y+.4)+1.75*exp(-pow((a-.17)/(.07+s), 2.))*(.07/(.07+s*.55))
    +1.3*exp(-pow((b-.27)/(.045+s), 2.))*(.045/(.045+s*.4))+.6*exp(-pow((a+.34)/(.10+s), 2.))+.5*exp(-pow((b+.36)/(.05+s), 2.));
}
/* the die-cut tops, as a height over the distance from the middle: 3 her ears, 5 a crown. The same two lines are in card-print.js (topOf) */
vec2 topOf(float a) {
  if (uShape == 3) {
    if (a > .405)return vec2(.69-(a-.405)*1.55, 1.55);
    float t = sat((a-.2)/.205);
    return vec2(.575+.115*pow(t, 1.22), .684*pow(t, .22));
  }
  float c = a < .1175 ? 0. : a < .3525 ? .235 : .47, k = a < .1175 ? .685 : a < .3525 ? .650 : .685, t = sat(1.-abs(a-c)/.1175);
  return vec2(mix(.560, k, pow(t, 1.35)), (k-.56)*1.35*pow(t, .35)/.1175);
}
float sd2(vec2 p) {
  float a = abs(p.x);
  if (uShape == 2) {
    vec2 q = vec2(a, abs(p.y))-vec2(.40, .56)+.11;
    return length(max(q, 0.))+min(max(q.x, q.y), 0.)-.11;
  }
  if (uShape == 4) {
    vec2 q = vec2(a, abs(p.y))-vec2(.5, .7);
    return max(max(q.x, q.y), .062-length(q));
  }
  vec2 q = vec2(a, abs(p.y))-vec2(.5, .7)+.034, t = topOf(a);
  float d = length(max(q, 0.))+min(max(q.x, q.y), 0.)-.034;
  if (p.y > 0.)d = a-.5;
  d = max(d, (p.y-t.x)/sqrt(1.+t.y*t.y));
  if (uShape == 5)d = min(d,
    min(min(length(vec2(a, p.y-.680))-.020, length(vec2(a-.235, p.y-.645))-.018), length(vec2(a-.472, p.y-.676))-.020));
  if (uHole > .5)d = max(d, .030-length(p-vec2(0, uHoleY)));
  return d;
}
float sd(vec2 p) {
  if (uShape > 1)return sd2(p);
  vec2 q = abs(p)-vec2(.5, .7)+.034;
  float d = length(max(q, 0.))+min(max(q.x, q.y), 0.)-.034;
  if (uHole > .5) {
    d = max(d, (abs(p.x)+p.y-1.057)*.7071);
    d = max(d, .030-length(p-vec2(0, uHoleY)));
  }
  return d;
}
vec2 gx, gy; // how fast the picture runs under a dot, taken once: inside branches a chip may not work it out itself
vec4 T(sampler2D s, vec2 u) {
  return textureGrad(s, u, gx, gy);
}
float geo(vec2 u, float k) {
  return textureLod(tGeo, vec2((clamp(u.x, .004, .996)+k)*.25, u.y), 0.).r;
}
float etch(vec2 u) {
  return textureGrad(tTex, vec2(clamp(u.x, .003, .997)*.5, u.y), gx*vec2(.5, 1), gy*vec2(.5, 1)).r;
}
float near(vec2 u, float l) {
  return textureLod(tTex, vec2(clamp(u.x, .004, .996)*.5+.5, u.y), l).r;
}
/* where a look at u lands on a hilly sheet: a walk of twelve steps, then one straight line */
vec2 walk(vec2 u, vec2 q, float k) {
  const float N = 12.;
  float s = 1./N, z = 0., a = 0., pz = 0., pa = 1.-geo(u, k);
  for (float i = 1.; i <= N; i++) {
    z = i*s;
    a = 1.-geo(u+q*z, k);
    if (a <= z)break;
    pz = z;
    pa = a;
  }
  float x = pa-pz, y = z-a;
  return u+q*mix(pz, z, sat(x/max(x+y, 1e-4)));
}
/*LIVING*/
void main() {
  vec2 px = (gl_FragCoord.xy-.5*uRes)*uView.x;
  float aa = uView.x*1.1;
  vec3 ro = vec3(0, 0, uView.y)*uM, rd = normalize(vec3(px, -uView.y))*uM; // into card space
  float sg = uBack > .5 ? -1. : 1., h = uThick*.5;
  vec2 a = (ro+rd*((sg*h-ro.z)/rd.z)).xy, b = (ro+rd*((-sg*h-ro.z)/rd.z)).xy;
  {
    vec2 k = vec2(1., -1./1.4);
    gx = dFdx(a)*k;
    gy = dFdy(a)*k;
  }
  float d = sd(a), cov = sat(.5-d/aa);
  vec4 col = vec4(0);
  if (cov < 1.) { // the side of the card, and its shadow
    float m = 9., mt = 0.;
    for (float i = 0.; i <= 6.; i++) {
      float s = sd(mix(a, b, i/6.));
      if (s < m) {
        m = s;
        mt = i/6.;
      }
    }
    float e = sat(.5-m/aa);
    vec3 wo = ro+rd*((-.11-ro.z)/rd.z);
    float s = sd(wo.xy*.985-vec2(.018, -.035));
    float sh = .42*(1.-smoothstep(-.07, .085, s))+.22*(1.-smoothstep(-.02, .022, sd(b)));
    sh = min(sh, .6);
    col = vec4(0, 0, 0, sh);
    if (e > 0.) {
      vec2 g = normalize(vec2(sd(mix(a, b, mt)+vec2(.002, 0))-m, sd(mix(a, b, mt)+vec2(0, .002))-m)+1e-5);
      vec3 wn = uM*vec3(g, 0);
      vec3 c = mix(uCore, uInk*.75, smoothstep(.28, .3, mt)*(1.-smoothstep(.7, .72, mt))*.9*smoothstep(5., 9., length(a-b)/aa));
      c *= .42+.62*sat(dot(wn, vec3(-.35, .75, .55)))+.35*pow(sat(dot(wn, vec3(.8, .1, .6))), 4.);
      col = mix(col, vec4(c, 1.), e);
    }
  }
  if (cov <= 0.) {
    o = col;
    return;
  }
  vec2 p = a;
  if (uBack > .5)p.x = -p.x;
  vec3 V = -rd;
  if (uBack > .5)V = vec3(-V.x, V.y, -V.z);
  vec2 u = vec2(p.x+.5, .5-p.y/1.4), q = vec2(-V.x, V.y/1.4)/max(V.z, .25);
  vec3 kp = uKey;
  vec3 L0 = normalize(kp-vec3(p, 0.));
  float kd = length(kp.xy-p);
  vec2 ls = vec2(-L0.x, L0.y/1.4)*.03; // the way shadows fall
  // --- film
  float fa = 0., ring = 0.;
  vec2 fu = u;
  if (uFilm.x > 0.) {
    float r = length(p*vec2(1., .86))+(vn(p*9.+uT*.3)-.5)*.07, R = uFilm.x*1.02;
    fa = smoothstep(R, R-.1, r);
    ring = exp(-pow((r-R+.02)/.035, 2.))*(1.-uFilm.x);
    fu = .5+(u-.5)*(1.-.32*uFilm.x*uFilm.x);
  }
  // --- the print on top
  vec4 I = T(tInk, fu);
  vec3 M = T(tMask, fu).rgb;
  float iw = 1.-smoothstep(.55, 1., uFilm.x);
  I *= iw;
  vec2 e1 = vec2(.0016, 0), e2 = vec2(0, .0016/1.4);
  vec3 c;
  float f = 0., rel = 1., gloss = .25, wall = 0., alpha = 1.;
  vec2 n = vec2(0), g = vec2(1, 0);
  int kind = uPFoil;
  vec3 metal = vec3(.96, .97, 1.);
  float lum = 1.;
  float nmg = 0.;
  vec2 au = .5+((u-uWin.xy)*uWin.zw-.5)*uZoom;
  float fg = 0.;
  vec3 shine = vec3(0);
  // --- the cut edge of a window
  float sink = uSink;
  vec2 qs = q;
  if (sink > 0. && I.a < .99 && uBack < .5) {
    float z = 0.;
    for (float i = 1.; i <= 14.; i++) {
      z = i/14.*sink;
      if (textureLod(tInk, u+q*z, 0.).a > .5) {
        wall = 1.;
        float zz = (i-.5)/14.;
        vec2 w = u+q*z;
        float wx = textureLod(tInk, w+vec2(.012, 0), 2.).a-textureLod(tInk, w-vec2(.012, 0), 2.).a,
          wy = textureLod(tInk, w+vec2(0, .012), 2.).a-textureLod(tInk, w-vec2(0, .012), 2.).a;
        vec2 wn = normalize(vec2(-wx, wy)+1e-4);
        c = (uKind == 4 ? uInk*.62 : uCore)*(.62+.5*dot(wn, normalize(vec2(-.4, -.8)))*-1.)*(1.-.62*zz);
        break;
      }
    }
    au = .5+((u+q*sink-uWin.xy)*uWin.zw-.5)*uZoom;
  }
  if (uHasArt > .5 && wall < .5 && uBack < .5 && (I.a < .995 || M.b > .02)) {
    vec2 qd = q*uDeep, uf = walk(au, qd, 0.);
#ifdef LIVE
    k = vec2(-V.x, V.y)*.9;
    t = uT;
#endif
#ifdef SWAY
    vec2 hu = ((uf-uHer.xy)*uHer.zw-vec2(.5, .5956))/1.22+.5, hs = sway(hu);
    uf += (hs-hu)*1.22/uHer.zw;
#endif
    fg = smoothstep(.16, .58, near(uf, 0.));
    vec2 ub = fg > .996 ? au : walk(au, qd, 1.);
    // far
    vec2 w = ub;
    float hole = smoothstep(.02, .16, near(ub, 3.));
    vec3 far = mix(T(tArt, ub).rgb, textureLod(tBg, ub, 0.).rgb, hole);
    if (uLoop > 0.)far = mix(far, T(tFilm, (ub-uPic.xy)*uPic.zw).rgb, uLoop);
#ifdef LIVE
    {
      vec3 was = far;
      mk = fg;
      far = lv_far((ub-uPic.xy)*uPic.zw, far);
#ifdef SWAY
      far += gc*near(ub, 5.)*near(ub, 6.)*(.22+.05*sin(t*1.9));
#endif
      shine = max(far-was, 0.)*(1.-fg);
    }
#endif
    c = far;
    f = 1.;
    kind = uFoil;
    vec2 wu = ub;
    float nm = 0.;
    float shf = 0.;
    if (uHasNum > .5) {
      vec2 un = au+qd*uNz;
      float ns = textureLod(tNum, un+ls*1.1, 1.).r;
      c *= 1.-.6*smoothstep(.36, .62, ns);
      float ex = .02;
      for (float i = 0.; i <= 8.; i++) {
        vec2 x = au+q*(uDeep*uNz+ex*i/8.);
        float s = textureLod(tNum, x, 0.).r;
        if (s > .355) { // 0.5 is the edge of the face, below it the outline
          float lx = 8.*max(abs(gx.x), abs(gy.y));
          float cv = i < .5 ? smoothstep(.355-lx, .355+lx, s) : 1.;
          if (i < .5) {
            float face = smoothstep(.5-lx*.6, .5+lx*.6, s);
            vec3 nc = uNum;
            nc = mix(nc, nc*mix(vec3(1.), sqrt(far)*1.35, 1.), uSee);
            vec2 sl = vec2(textureLod(tNum, x+e1*2., 0.).r-textureLod(tNum, x-e1*2., 0.).r,
              -(textureLod(tNum, x+e2*2., 0.).r-textureLod(tNum, x-e2*2., 0.).r));
            float bev = smoothstep(.86, .52, s);
            n = -sl*3.2*bev*face;
            vec3 fc = mix(K, nc, face);
            c = mix(c, fc, cv);
            f = mix(f, face*.95, cv);
            nm = cv;
            kind = cv > .5 ? uNFoil : kind;
            metal = vec3(1.);
          }
          else {
            c = mix(K*.6, uNum*.34, .35);
            f = 0.;
            nm = 1.;
          }
          wu = x;
          break;
        }
      }
      shf = near(un+ls*1.6, 4.)*.62;
      c *= 1.-shf*nm*(1.-fg);
    }
    vec3 fc = T(tArt, uf).rgb;
    if (uLoop > 0.)fc = mix(fc, T(tFilm, (uf-uPic.xy)*uPic.zw).rgb, uLoop);
#ifdef SWAY
    {
      vec3 w = cloth(hs, vec4(fc, 1.));
      shine += max(w-fc, 0.)*fg;
      fc = w;
    }
#endif
#ifdef LIVE
#ifndef SWAY
    if (fg > .004) {
      vec3 w = lv_far((uf-uPic.xy)*uPic.zw, fc);
      shine += max(w-fc, 0.)*fg;
      fc = w;
    }
#endif
#endif
    c = mix(c, fc, fg);
#ifdef SWAY
    {
      vec4 w = lv_near((au+qd*-.4-uPic.xy)*uPic.zw);
      c = c*(1.-w.a)+w.rgb;
      shine = shine*(1.-w.a)+w.rgb*.5;
    }
#endif
    if (fg > .5) {
      kind = uFoil;
      wu = uf;
      n = vec2(0);
      nm = 0.;
      f = 1.;
    }
    nmg = nm;
    // what the etching does here
    if (nm < .5 || uNFoil != 6) {
      float e0 = etch(wu);
      vec2 dx = vec2(etch(wu+e1)-e0, etch(wu+e2)-e0);
      n += -vec2(dx.x, -dx.y)*uTune.z*(nm > .5 ? .3 : 1.);
    }
    float c2 = geo(wu, 2.)*2.-1., s2 = geo(wu, 3.)*2.-1., an = .5*atan(s2, c2);
    g = vec2(cos(an), -sin(an));
    if (nm < .5) {
      lum = max(c.r, max(c.g, c.b))*.6+dot(c, vec3(.3, .59, .11))*.4;
      f = uTune.x*smoothstep(uTune.y, uTune.y+.38, lum)*mix(1., uTune.w, fg);
    }
    if (nm < .5) {
      float lime = smoothstep(.22, .42, c.g-c.b)
        *(kind == 3 ? smoothstep(.88, .98, c.g/max(c.r, .01)) : smoothstep(.72, .88, c.g/max(c.r, .01)));
      f *= 1.-.94*lime;
      n *= 1.-.8*lime;
    }
    if (nm < .5)n *= mix(.35, 1., sat(f*1.3)); // the color of her eyes is hers
    c *= 1.-.5*smoothstep(.0, 1., textureLod(tInk, u+ls*(1.+sink*9.), 4.).a)*(1.-I.a)*iw;
    if (uSink > 0.)c *= .94;
  }
  else if (wall < .5 && uBack < .5 && I.a < .99) {
    alpha = 0.;
    c = vec3(0);
  }
  float art = 1., big = 0.; // art: 0 on the print, big: 1 on the numeral
  if (uHasNum > .5 && wall < .5 && uBack < .5 && kind == uNFoil && nmg > .5)big = 1.;
  if (I.a > 0. && wall < .5 || I.a > .5) {
    float sb = M.b*(1.-smoothstep(.42, .48, M.g)), st = 1.-fg*sb;
    float ia = I.a*st;
    vec3 ic = I.rgb/max(I.a, 1e-3);
    float hx = T(tMask, fu+e1).g-T(tMask, fu-e1).g, hy = T(tMask, fu+e2).g-T(tMask, fu-e2).g;
    if (sb > .02)ic *= 1.-.45*near(au+ls*.9, 3.)*sb;
    c = mix(c, ic, ia);
    alpha = mix(alpha, 1., ia);
    if (ia > .5) {
      n = -vec2(hx, -hy)*.55;
      f = M.r;
      kind = uPFoil;
      art = 0.;
      big = 0.;
      wall = 0.;
      g = normalize(vec2(1., .35));
      metal = vec3(1.);
      float gr = vn(p*340.)*.6+vn(p*vec2(90., 520.))*.4;
      if (uGrain > 0.) {
        c *= 1.13+(gr-.5)*.16*uGrain;
        n += (vec2(vn(p*300.+9.), gr)-.5)*.12*uGrain;
        gloss = .05;
      }
    }
  }
  if (uEyes.w > 0. && uBack < .5) {
    vec2 e = vec2(abs(p.x-uEyes.x)-uEyes.z*.52, p.y-uEyes.y)/uEyes.w, l = clamp((uKey.xy-uEyes.xy)*vec2(.55, .35), -.42, .42);
    l.x *= sign(p.x-uEyes.x);
    float w = mix(.40, .13, sat(uLamp*1.4*exp(-kd*kd*2.)+smoothstep(.95, .5, uKey.z)*.5)),
      r = length(vec2((e.x-l.x*.5)/w, (e.y-l.y*.35)/.62));
    float k = (1.-smoothstep(.93, 1.03, r))*smoothstep(.5, .8, M.b)*smoothstep(.93, .97, M.g);
    c = mix(c, K, k);
    f *= 1.-k;
    float hi = 1.-smoothstep(.10, .13, length(e-l*.5-vec2(-.13, .20)));
    c = mix(c, vec3(1.), hi*k);
  }
  // --- eyelet
  if (uHole > .5) {
    float r = length(p-vec2(0, uHoleY));
    if (r < .062) {
      float k = smoothstep(.062, .060, r);
      vec2 v = (p-vec2(0, uHoleY))/max(r, 1e-4);
      c = mix(c, vec3(1., .80, .42), k);
      n = v*sin((r-.030)/.032*3.14159*1.-1.5708)*-.9;
      f = 1.;
      kind = 8;
      art = 0.;
    } else c *= mix(.55, 1., smoothstep(.062, .082, r));
  }
  // --- light
  vec3 VV = V;
  vec3 L1 = normalize(vec3(-.55, .62, .9))*uM, L2 = normalize(vec3(.75, .12, .8))*uM;
  if (uBack > .5) {
    L1 = vec3(-L1.x, L1.y, -L1.z);
    L2 = vec3(-L2.x, L2.y, -L2.z);
  }
  vec3 res = c*(.86+.20*exp(-kd*kd*2.2)+uLamp*.42*exp(-kd*kd*9.));
  res *= 1.+clamp(dot(n, L0.xy+vec2(-.35, .55)), -.55, .7)*(art > .5 ? .75 : 1.1);
  if (f > .004 && wall < .5) {
    vec2 t = g, nn = n;
    float dn = 1900., w = .16, mir = .8, dif = .8, rough = .16, sp = 0.;
    vec3 tint = metal, add = vec3(0);
    vec2 P = p;
    if (kind == 1) {
      nn = n*1.6;
      w = .12;
      dif = 1.0;
      mir = .75;
    }
    else if (kind == 2) {
      vec3 v = cells(P*vec2(9., 8.)+3.), v2 = cells(P*vec2(23., 19.)+vec2(v.xy*9.));
      float an = v2.x*6.283;
      t = vec2(cos(an), sin(an));
      nn = n*.5+(v.xy-.5)*.42+(v2.xy-.5)*.34;
      w = .2;
      dif = 1.05;
      mir = .7;
      rough = .05;
      dn = 2300.;
      add += (smoothstep(.05, .0, v.z)*.5+smoothstep(.07, .0, v2.z)*.16)*vec3(.8, .95, 1.);
    }
    else if (kind == 3) {
      vec3 v = cells(P*3.4+fbm(P*7.)*.7);
      float cr = vn(P*26.)+vn(P*61.)*.5;
      vec2 cn = vec2(vn(P*31.+4.)-.5, vn(P*29.+8.)-.5);
      nn = n*1.3+cn*.42+(v.xy-.5)*.16;
      tint = vec3(1.18, .86, .40);
      mir = 1.35;
      dif = .10;
      rough = .10;
      c *= 1.-.35*smoothstep(.035, .0, v.z);
      f *= .82+.25*cr;
      t = normalize(g+vec2(.4, .1));
      w = .3;
    }
    else if (kind == 4) {
      dif = .5;
      mir = .42;
      nn = n*.9;
      w = .16;
      for (float k = 0.; k < 3.; k++) {
        float sc = k < .5 ? 34. : k < 1.5 ? 72. : 130.;
        vec2 x = P*sc+k*17.;
        ivec2 id = ivec2(floor(x));
        vec2 r = hash(id+int(k)*91), r2 = hash(id+int(k)*91+513);
        vec2 q2 = fract(x)-.5-(r-.5)*.5;
        float sz = mix(.10, .30, r2.x*r2.x);
        float shape = k < .5 ? 1.-smoothstep(.0, sz*1.35, sqrt(abs(q2.x))*sqrt(abs(q2.y))*2.4+dot(abs(q2), vec2(.55))) : 1.
          -smoothstep(sz*.7, sz, length(q2));
        vec2 fl = (r2-.5)*.95;
        vec2 hh = L0.xy+VV.xy+fl, h1 = L1.xy+VV.xy+fl, h3 = L2.xy+VV.xy+fl;
        float s = exp(-dot(hh, hh)*42.)+exp(-dot(h1, h1)*42.)+exp(-dot(h3, h3)*42.)+.06;
        vec3 cc = mix(vec3(1.), wave(430.+220.*fract(r.x*7.+dot(hh, vec2(1.3, .9)))), .55)*1.5;
        add += shape*s*cc*(k < .5 ? 2.4 : k < 1.5 ? 1.5 : .9)*step(r2.y, .8);
      }
    }
    else if (kind == 5) {
      vec2 rp = mat2(.966, .259, -.259, .966)*P;
      float st = vn(vec2(rp.x*150., rp.y*5.+vn(rp*vec2(40., 1.))*3.)), fl = fbm(P*2.6+vec2(uT*.012, -uT*.02)+n*.8);
      float th = 230.+780.*fl+n.x*160.+60.*st;
      float ct = sqrt(1.-(1.-VV.z*VV.z)*.51);
      vec3 ph = 4.*3.14159*1.4*th*ct/vec3(640., 535., 455.);
      vec3 film = .5-.5*cos(ph);
      tint = mix(vec3(dot(film, vec3(.33))), film, .72)*1.5+.08;
      nn = n*1.1+vec2((st-.5)*.34, 0.)+(vec2(fbm(P*4.+3.), fbm(P*4.+11.))-.5)*.4;
      mir = 1.35;
      dif = .12;
      rough = .13;
    }
    else if (kind == 6) {
      nn = n*2.2;
      dif = .0;
      mir = .62;
      rough = .035;
      tint = vec3(1.);
    }
    else if (kind == 7) {
      vec2 r = P-uAt.xy;
      float R = length(r);
      t = normalize(vec2(-r.y, r.x)+1e-5);
      nn = n*.7+r/max(R, 1e-3)*sin(R*300.)*.10;
      w = .05;
      dn = 1700.;
      dif = 1.15;
      mir = .55;
      tint = metal;
      add += .0;
    }
    else if (kind == 9) {
      float st = vn(vec2(P.x*230.+P.y*4., P.y*2.4)), sb = vn(vec2(P.x*70., P.y*1.1+9.));
      nn = n*1.5+vec2((st-.5)*.22+(sb-.5)*.42, (sb-.5)*.2);
      tint = vec3(.86, .95, 1.08);
      mir = 1.75;
      dif = .22;
      rough = .05;
      t = vec2(.05, 1.);
      w = .3;
      c *= .80;
    }
    else if (kind == 8) {
      mir = 1.5;
      dif = 0.;
      rough = .06;
    }
    else if (kind == 10) {
      float br = vn(vec2(P.x*26., P.y*420.))*.6+vn(vec2(P.x*9., P.y*190.))*.4;
      nn = n*2.1+vec2(0., (br-.5)*.20)+(vec2(fbm(P*2.3+5.), fbm(P*2.3+19.))-.5)*.35;
      mir = 1.9;
      dif = .10;
      rough = .09;
      tint = vec3(1.12, 1., .82);
    }
    if (big > .5) {
      nn += (vec2(fbm(p*3.1+2.), fbm(p*3.1+31.))-.5)*.5;
    }
    vec3 di = grate(VV, L0, t, nn, dn, w)*(1.+uLamp)+grate(VV, L1, t, nn, dn, w)*.8+grate(VV, L2, t, nn, dn, w)*.7;
    vec3 N = normalize(vec3(nn*.5, 1.)), R = reflect(-VV, N);
    if (uBack > .5)R = vec3(-R.x, R.y, -R.z);
    R = uM*R;
    float rm = room(R, rough);
    // ink printed on metal: what the metal sends back goes through the ink, so dark stays dark
    vec3 ink = pow(c, vec3(.72));
    float lift = smoothstep(0., .5, lum);
    if (kind == 6) {
      float s = rm*.62+uLamp*.9*exp(-kd*kd*30.);
      res += f*(vec3(.30)*s*s+ink*.22*s*s)*mix(.45, 1., lift);
    }
    else {
      float bl = dot(c, vec3(.3, .59, .11));
      float base = big > .5 ? .60-.20*bl : art > .5 ? .80 : .98;
      res = mix(res, res*(base-.22*min(mir, 1.)), f*.9)
        +f*ink*(1.-.45*lum*lum*(1.-big))*(1.-.42*bl*big)*(tint*rm*mir*(.62+.25*big)+di*dif*(.85+.3*big)+add*.8)*mix(.5, 1., lift)
          +f*add*.10;
    }
  }
  // the clear coat over everything but bare paper
  if (wall < .5 && uGrain < .5) {
    vec3 R = uM*(uBack > .5 ? reflect(-VV, vec3(0, 0, 1))*vec3(-1, 1, -1) : reflect(-VV, normalize(vec3(n*.12, 1.))));
    float fr = .035+.5*pow(1.-VV.z, 4.);
    res += fr*room(R, .03)*1.1;
  }
  res += uLamp*.10*exp(-kd*kd*26.);
  if (fa > 0.) {
    vec2 v = u;
    v = .5+(v-.5)*uFilm.zw;
    vec3 fc = uVid > .5 ? T(tFilm, v).rgb : c;
    res = mix(res, fc, fa);
    alpha = max(alpha, fa);
  }
  res += min(shine, 1.)*.5*art*(1.-I.a)*alpha;
  res += ring*(uInk*1.2+wave(440.+200.*vn(p*6.+uT)))*.7;
  res = res/(1.+max(vec3(0.), res-.82)*.55); // soft shoulder
  float edge = smoothstep(-.010, -.001, d);
  res += edge*.16*sat(dot(normalize(p+1e-4), normalize(L1.xy+1e-4)))*alpha;
  vec4 s = vec4(sat(res), 1.)*alpha;
  o = mix(col, s, cov);
}`;

/** The program of a card. living: what moves in its painting, from living-paintings.js. Without it the painting stands still. */
export const cardFragment = (living = '') => FRAGMENT.replace('/*LIVING*/', () => living);
