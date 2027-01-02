// The places of the new outfits: what moves in each, and how her clothes catch the light. outfit-stage-shader.js builds a program out of one.
// A new place is a new entry here with three pictures (stageScene, stagePepper and stageDepth in art.js), and nothing else.
//
// eyes: her eyes in her picture, x and y of both, then how wide and high one is.  glow: the color of her light.
// at: [middle, feet, height] of her, in parts of the picture's height, measured from the middle and the bottom.
// foil: how her clothes shine, 1 in their own color, 2 a little colorful, 3 in all colors.  sway: how much they move.
// The rest is text for the chip. bend: how the place moves.  back: light behind her (o), or a change of the place (b).  her: her clothes (b).
// near: what flies by in front, a color with its cover. In all of them: s = place on the screen (0 to 1 down, even across), u = the same on her, t = seconds,
// K = how it is tilted, gc = her light, e = what shines on her by itself, sat and lum = how colorful and how bright, rim = the light on her outline, face = 1 in front of it.
// The shapes are in effect-shapes.js, leaves in outfit-stage-shader.js. tools/nine.py reads `eyes` from here.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.

import { CAT_GODS_SCENES } from './cat-gods-scenes.js';
import { FAR_DINNER_SCENES } from './far-dinner-scenes.js';

export const SCENES = {
  storm: {
    eyes: [0.577, 0.308, 0.406, 0.31, 0.045, 0.031],
    glow: '#d8f03a',
    at: [0, 0.1, 0.74],
    foil: 1,
    back: `
      float f1 = flash(0.), f2 = flash(1.9);
      b *= .82+(f1+f2)*1.1;
      o = vec3(.85, 1., .35)*(bolt(s, floor(t/3.7)+4., .1)*f1+bolt(s, floor((t+1.9)/3.7)+17., .66)*f2)*1.6;
    `,
    her: `
      float fl0 = flash(0.)+flash(1.9);
      b += e*(.35+1.3*vn(vec2(t*9., 2.))+2.*fl0)*vec3(.9, 1., .4);
      b += rim*vec3(.8, 1., .35)*fl0*1.4;
    `,
    near: `
      vec2 r = vec2(s.x*46.+s.y*9., s.y*2.6-t*5.4);
      vec2 g = floor(r);
      float h = h1(g);
      float a = step(.72, h)*smoothstep(.12, .0, abs(fract(r.x)-.5))*smoothstep(0., .5, fract(r.y))*.34;
      return vec4(vec3(.8, .95, .75)*(1.+2.*(flash(0.)+flash(1.9))), 1.)*a;
    `,
  },
  glass: {
    eyes: [0.315, 0.302, 0.5, 0.302, 0.05, 0.029],
    glow: '#ff8a3a',
    at: [0, 0.075, 0.78],
    foil: 2,
    back: `
      float an = atan(s.y-.28, s.x-.375);
      float r = vn(vec2(an*7.+t*.12, t*.1))*vn(vec2(an*17.-t*.17, 4.));
      o = hue(an*.9+t*.03)*r*1.15*smoothstep(1.1, .1, length(s-vec2(.375, .28)));
      b *= .92+.12*sin(t*.8);
    `,
    her: `
      vec2 g = floor(u*vec2(26., 34.)+vn(u*9.)*2.);
      float q = h1(g);
      b *= 1.+sat*(1.25*pow(.5+.5*sin(t*1.5+q*6.28+K.x*5.), 4.)-.12);
      b += hue(q+u.y+K.x*.6)*sat*.2;
      b += e*.45*(.6+.4*sin(t*2.));
    `,
    near: `
      vec4 c = vec4(0.);
      for (float i = 0.; i < 2.; i++) {
        vec2 p = s*(3.6+i*2.6)+vec2(sin(t*.2+i)*.3, t*(.10+.07*i));
        vec2 g = floor(p), f = fract(p)-.5, h = h2(g+i*31.);
        if (h.y > .66) {
          f -= (h-.5)*.5;
          float a = t*(.5+h.x)+h.x*9.;
          f = mat2(cos(a), -sin(a), sin(a), cos(a))*f;
          f.x /= .25+.75*abs(cos(t*1.3+h.x*20.));
          float d = max(abs(f.x)*1.3+f.y*.7, -f.y)-.13*(.5+h.x);
          float m = smoothstep(.02, -.01, d);
          c += vec4(hue(h.x*3.+t*.1)*(.55+1.3*pow(abs(sin(t*1.3+h.x*20.)), 12.)), 1.)*m*.72;
        }
      }
      return c;
    `,
  },
  koi: {
    eyes: [0.556, 0.223, 0.407, 0.223, 0.04, 0.023],
    glow: '#ffcf6a',
    at: [0, 0.075, 0.77],
    foil: 1,
    bend: `
      vec2 d = s-vec2(.375, .45);
      float l = length(d);
      float a = .09*sin(t*.35-l*5.)*smoothstep(.75, .15, l);
      d = mat2(cos(a), -sin(a), sin(a), cos(a))*d;
      d += .006*vec2(sin(s.y*23.+t*1.6), cos(s.x*19.+t*1.3));
      return d+vec2(.375, .45);
    `,
    back: `
      float ca = pow(.5+.5*sin(s.x*24.+4.*vn(s*7.+t*.5)+t), 3.)*pow(.5+.5*sin(s.y*21.-t*.9+4.*vn(s*6.-t*.3)), 2.);
      o = vec3(1., .86, .5)*ca*.42+vec3(1., .9, .6)*spark(s, 12.)*1.2;
    `,
    sway: 1.6,
    her: `
      float bl = clamp((b.b-b.r*.9)*3., 0., 1.),
        ca = pow(.5+.5*sin(u.x*38.+5.*vn(u*11.+t*.7)+t*1.4), 4.)+pow(.5+.5*sin(u.y*44.-t*2.+5.*vn(u*9.-t*.4)), 5.);
      b += vec3(.7, 1., .95)*ca*bl*.42;
      float go = clamp((b.r-b.b)*2.-.4, 0., 1.);
      b *= 1.+go*.35*sin(t*2.+u.y*20.);
    `,
    near: `
      return leaves(s, vec3(.93, .36, .5), vec3(1., .86, .9))+vec4(.85, 1., 1., 1.)*ring(s+2., 8., .16)*.35*(1.-face);
    `,
  },
  moon: {
    eyes: [0.444, 0.392, 0.618, 0.397, 0.042, 0.022],
    glow: '#ffe9ae',
    at: [0, 0.08, 0.78],
    foil: 1,
    back: `
      o = vec3(1., .95, .78)*(cone(s, vec2(.04, 1.05), .32+sin(t*.4)*.24, .07)+cone(s, vec2(.72, 1.05), -.34+sin(t*.33+2.)*.24, .07))
        *.5+vec3(1., .96, .85)*spark(s, 11.)*1.2;
      b *= 1.+.08*sin(t*.9);
    `,
    sway: 1.2,
    her: `
      b += e*(.28+.22*sin(t*1.4));
      float w = pow(.5+.5*sin((u.x*.9+u.y*.6)*13.-t*1.8+K.x*4.), 8.);
      b += vec3(1., .95, .8)*w*smoothstep(.45, .8, lum)*.35;
    `,
    near: `
      vec4 c = vec4(0.);
      float m = vn(vec2(s.x*3.+t*.09, s.y*7.))*vn(vec2(s.x*7.-t*.07, s.y*13.))*smoothstep(.62, 1.05, s.y);
      c = vec4(.75, .8, .95, 1.)*m*.9;
      vec2 p = s*7.;
      p.y -= t*.55;
      p.x += sin(p.y*.7+t)*.2;
      vec2 g = floor(p), f = fract(p)-.5, h = h2(g);
      if (h.y > .80) {
        f -= (h-.5)*.5;
        float a = atan(f.y, f.x)+t*(h.x-.5)*3., r = length(f);
        float q = smoothstep(.02, -.02, r-.10*(.55+.45*cos(a*5.)));
        c = c*(1.-q)+vec4(1., .88, .45, 1.)*q*(1.1+.5*sin(t*4.+h.x*9.));
      }
      return c;
    `,
  },
  diver: {
    eyes: [0.299, 0.353, 0.433, 0.353, 0.035, 0.023],
    glow: '#7dffe8',
    at: [0, 0.075, 0.78],
    foil: 3,
    bend: `
      return s+vec2(sin(s.y*13.+t*1.1), cos(s.x*11.+t*.9))*.0055;
    `,
    back: `
      b *= .86+.2*sin(t*.7);
      o = vec3(.65, 1., .25)*exp(-dot(s-vec2(.375, .5), s-vec2(.375, .5))*7.)*(.3+.22*sin(t*.7))
        +vec3(.45, .95, 1.)*mots(s, 12., .03, .05, .06)*1.3;
    `,
    sway: 0.9,
    her: `
      float cy = clamp((min(b.g, b.b)-b.r)*2.6-.55, 0., 1.);
      b += cy*vec3(.35, 1., .95)*1.5*pow(.5+.5*sin(u.y*15.-t*4.2), 5.);
      b += hue(vn(u*22.)*.5+u.y*1.2+K.x*.8-t*.05)*sat*.24;
      b += e*(.35+.35*sin(t*1.7));
    `,
    near: `
      float f = min(1., ring(s, 4.2, .13)+ring(s+5., 7.5, .2)*.8)*(1.-face);
      float m = mots(s+3., 7., -.03, .06, .05);
      return vec4(.75, 1., .98, 1.)*f*.8+vec4(.6, 1., .75, 1.)*m*.5;
    `,
  },
  mech: {
    eyes: [0.358, 0.243, 0.506, 0.243, 0.038, 0.026],
    glow: '#33e8ff',
    at: [0, 0.08, 0.7],
    foil: 2,
    back: `
      float q = length((s-vec2(.375, .93))*vec2(1., 3.4));
      o = vec3(.2, .95, 1.)*(smoothstep(.02, 0., abs(q-fract(t*.45)*.62))*(1.-fract(t*.45))
        +smoothstep(.02, 0., abs(q-fract(t*.45+.5)*.62))*(1.-fract(t*.45+.5)))*.9;
      vec2 r = vec2(s.y*40., s.x*1.5-t*1.9);
      float h = h1(floor(r));
      o += mix(vec3(1., .15, .6), vec3(.2, .9, 1.), step(.86, h))*step(.8, h)*smoothstep(.3, 0., abs(fract(r.x)-.5))*fract(r.y)
        *smoothstep(.62, .45, abs(s.y-.36)*4.)*.9;
      b *= .93+.1*step(.2, h1(vec2(floor(t*7.), 1.)));
    `,
    her: `
      float cy = clamp((min(b.g, b.b)-b.r)*2.4-.5, 0., 1.);
      b += cy*vec3(.2, .9, 1.)*(.25+1.5*pow(.5+.5*sin(u.y*11.-t*5.), 6.));
      b += e*.4*(1.+.5*sin(t*3.1));
    `,
    near: `
      vec2 r = vec2(s.x*50.+s.y*7., s.y*2.4-t*6.);
      vec2 g = floor(r);
      float h = h1(g);
      float a = step(.76, h)*smoothstep(.1, .0, abs(fract(r.x)-.5))*smoothstep(0., .5, fract(r.y))*.42;
      vec4 c = vec4(mix(vec3(1., .45, .8), vec3(.5, .95, 1.), h1(g+5.)), 1.)*a;
      float m = vn(vec2(s.x*4.-t*.3, s.y*6.-t*.5))*vn(vec2(s.x*9.+t*.2, s.y*12.-t*.9))*smoothstep(.66, 1.1, s.y);
      return c+vec4(.55, .5, .75, 1.)*m*.9;
    `,
  },
  garden: {
    eyes: [0.559, 0.193, 0.417, 0.193, 0.038, 0.023],
    glow: '#ffd9a0',
    at: [0, 0.06, 0.8],
    foil: 1,
    back: `
      float w = vn(vec2(s.x*70., s.y*7.-t*2.6))*vn(vec2(s.x*31., s.y*4.-t*1.9));
      o = vec3(1., .97, .9)*w*.55*smoothstep(.13, .02, abs(s.x-.375))*smoothstep(.75, .3, s.y)
        +vec3(1., .85, .55)*(cone(s, vec2(.12, -.1), .5+sin(t*.3)*.08, .14)*.35+mots(s, 10., .04, .06, .07)*1.1);
    `,
    sway: 1.1,
    her: `
      float wt = smoothstep(.62, .85, min(b.r, min(b.g, b.b)));
      b += wt*vec3(.9, 1., 1.)*vn(vec2(u.x*90., u.y*18.-t*5.))*.5;
      b += e*(.2+.25*sin(t*1.9+u.x*9.));
      b += vec3(1.)*spark(u*vec2(.75, 1.), 20.)*sat*.9;
    `,
    near: `
      return leaves(s, vec3(.94, .5, .66), vec3(1., .93, .95));
    `,
  },
  clock: {
    eyes: [0.413, 0.312, 0.563, 0.31, 0.039, 0.024],
    glow: '#ffbf5a',
    at: [0, 0.06, 0.8],
    foil: 2,
    back: `
      vec2 q = s-vec2(.375, .34);
      float a = atan(q.y, q.x), l = length(q);
      o = vec3(1., .84, .5)*(pow(.5+.5*sin(a*12.+t*.35), 6.)*.3+pow(.5+.5*sin(a*7.-t*.22), 9.)*.3)*smoothstep(.75, .08, l);
      b *= 1.+.16*(vn(vec2(t*5., s.x*7.))-.5)*smoothstep(.55, .9, s.y)*2.;
      o += vec3(1., .8, .4)*mots(s, 9., .035, .05, .08)*1.2;
    `,
    her: `
      float go = gold(b), w = pow(.5+.5*sin((u.x*.9+u.y*.7)*12.-t*2.2+K.x*5.), 8.);
      b += vec3(1., .82, .45)*go*w*1.1;
      b *= 1.+go*.2*sin(t*3.+floor(u.y*22.)*1.7);
      b += vec3(1., .95, .8)*spark(u*vec2(.75, 1.), 22.)*go*1.6;
      b += e*.35*(.6+.4*sin(t*2.1));
    `,
    near: `
      float f = min(1., mots(s+5., 4.6, .05, .05, .05)*1.5);
      return vec4(1., .82, .42, 1.)*f*.85;
    `,
  },
  sin_roller: {
    eyes: [0.28, 0.313, 0.422, 0.301, 0.042, 0.032],
    glow: '#ffcf5c',
    at: [0.02, 0.13, 0.62],
    foil: 1,
    back: `
      float hb = smoothstep(.45, .95, max(b.r, b.g*1.3));
      b += b*hb*1.1*pow(.5+.5*sin(s.y*70.-t*5.), 4.)*step(.27, abs(s.x-.375));
      o = vec3(1., .86, .5)*(cone(s, vec2(.375, -.05), sin(t*.35)*.5, .10)*.34+cone(s, vec2(.375, -.05), sin(t*.29+2.)*.6, .08)*.3
        +spark(vec2(s.x, s.y*1.1), 17.)*smoothstep(.3, .05, s.y)*1.8+mots(s, 9., -.03, .05, .06)*.9);
    `,
    sway: 1.1,
    her: `
      float go = gold(b), w = pow(.5+.5*sin((u.x*.9+u.y*.7)*12.-t*2.1+K.x*5.), 8.);
      b += vec3(1., .84, .5)*go*w*1.1;
      float gr = clamp((b.g-max(b.r, b.b))*4.-.3, 0., 1.);
      b += vec3(.3, 1., .55)*gr*(.25+.9*pow(.5+.5*sin(t*1.9), 6.))*step(.45, u.y);
      b += e*.3*(.6+.4*sin(t*2.1));
      b += vec3(1., .95, .8)*spark(u*vec2(1., 1.), 22.)*go*1.5;
    `,
    near: `
      vec4 c = vec4(0.);
      for (float i = 0.; i < 2.; i++) {
        vec2 p = s*(3.4+i*2.5)+vec2(i*.37, -t*(.42+.2*i));
        vec2 g = floor(p), f = fract(p)-.5, h = h2(g+i*17.);
        if (h.y > .70) {
          f -= (h-.5)*.42;
          float w = abs(cos(t*(1.5+h.x*2.)+h.x*20.));
          f.x /= .16+.84*w;
          float r = .14*(.65+.5*h.x), d = length(f), m = smoothstep(r, r-.02, d);
          vec3 q = mix(vec3(.62, .33, .05), vec3(1., .84, .40), clamp(.5-f.y*3.+f.x*2., 0., 1.));
          q *= .82+.5*smoothstep(.02, 0., abs(d-r*.74));
          vec2 z = vec2(abs(f.x), f.y)/r;
          float pw = min(length((z-vec2(0., .2))*vec2(.9, 1.15))-.27,
            min(length(z-vec2(.42, -.10))-.13, length(z-vec2(.16, -.38))-.14));
          q *= 1.-.5*smoothstep(.05, -.05, pw);
          q += vec3(1., .95, .7)*pow(w, 16.)*.28;
          c = c*(1.-m)+vec4(q, 1.)*m;
        }
      }
      return c*(1.-face);
    `,
  },
  sin_devil: {
    eyes: [0.265, 0.383, 0.433, 0.374, 0.049, 0.036],
    glow: '#ff5a2a',
    at: [0.02, 0.13, 0.66],
    foil: 2,
    bend: `
      return s+vec2(sin(s.y*31.-t*3.1), cos(s.y*23.-t*2.4))*.0032*smoothstep(.05, .8, s.y);
    `,
    back: `
      float ho = clamp((b.r-b.b)*1.5-.35, 0., 1.);
      b *= 1.+ho*(.55*sin(t*1.6+s.y*9.)+.5*vn(vec2(s.x*9., s.y*9.+t*1.3)));
      o = vec3(1., .32, .08)*(vn(vec2(s.x*4., s.y*5.+t*.7))*vn(vec2(s.x*9., s.y*8.+t*1.3))*smoothstep(.35, .95, s.y)*.42)
        +vec3(1., .55, .18)*mots(s, 11., .16, .06, .07)*1.5;
    `,
    sway: 0.9,
    her: `
      float la = clamp((b.r-b.b)*1.7-.45, 0., 1.)*sat;
      b += vec3(1., .42, .08)*la*(.18+1.25*pow(.5+.5*sin(u.y*13.+vn(u*8.)*5.+t*2.6), 5.));
      b += e*.45*(.7+.5*sin(t*2.7));
    `,
    near: `
      float m = mots(s+3., 5.5, .22, .08, .075), n = mots(s+8., 9., .34, .05, .06);
      float f = min(1., m*1.3+n)*(1.-face);
      return vec4(mix(vec3(1., .35, .08), vec3(1., .85, .4), m), 1.)*f*.95;
    `,
  },
  sin_halo: {
    eyes: [0.321, 0.339, 0.453, 0.331, 0.043, 0.025],
    glow: '#ffe2a0',
    at: [0.0, 0.07, 0.82],
    foil: 3,
    bend: `
      return s+vec2(sin(t*.22+s.y*5.)*.006*smoothstep(.12, .36, abs(s.x-.375)), sin(t*.31+s.x*6.)*.004);
    `,
    back: `
      float an = atan(s.y+.05, s.x+.05);
      float r = vn(vec2(an*13.+t*.16, t*.12))*vn(vec2(an*31.-t*.2, 3.));
      o = vec3(1., .84, .5)*r*.95*smoothstep(1.05, .05, length(s))
        +vec3(1., .93, .75)*(mots(s, 10., .03, .06, .07)*1.1+spark(s, 12.)*1.1);
      b *= .95+.07*sin(t*.7);
    `,
    sway: 1.5,
    her: `
      float pe = smoothstep(.50, .82, min(b.r, min(b.g, b.b)));
      b += (hue(vn(u*7.)*.7+u.y*1.3+u.x+K.x*.9-t*.06)-.35)*pe*.34;
      float w = pow(.5+.5*sin((u.x*.8-u.y)*12.+t*1.7+K.x*4.), 9.);
      b += vec3(1., .95, .8)*w*(pe*.45+gold(b)*.9);
      b += vec3(1.)*spark(u*vec2(.75, 1.), 24.)*pe*1.3;
      b += e*.25;
      b += gc*smoothstep(.17, .0, u.y)*gold(b)*(.6+.5*sin(t*2.2));
    `,
    near: `
      vec4 c = vec4(0.);
      for (float i = 0.; i < 2.; i++) {
        vec2 p = s*(2.9+i*2.);
        p.x += sin(p.y*1.6+t*.9+i*2.)*.22;
        p.y -= t*(.20+.10*i);
        vec2 g = floor(p), f = fract(p)-.5, h = h2(g+i*23.);
        if (h.y > .62) {
          f -= (h-.5)*.4;
          float a = sin(t*1.1+h.x*9.)*.9+h.x*6.;
          f = mat2(cos(a), -sin(a), sin(a), cos(a))*f;
          f.y -= f.x*f.x*1.1;
          float L = .17*(.7+.5*h.x), x = f.x/L, w = .30*L*(1.-x*x)*(.75+.35*x);
          float m = smoothstep(.012, -.006, abs(f.y)-w)*step(abs(x), 1.);
          m *= .82+.18*step(.12, fract(x*7.+abs(f.y)*40.));
          vec3 q = mix(vec3(.86, .78, .86), vec3(1., .98, .94), smoothstep(-.02, .02, -f.y))+vec3(.25, .16, 0.)*smoothstep(.5, 1., -x);
          c = c*(1.-m)+vec4(q, 1.)*m;
        }
      }
      return c*(1.-face)*.96;
    `,
  },
  sin_queen: {
    eyes: [0.22, 0.232, 0.334, 0.233, 0.034, 0.029],
    glow: '#ff5a78',
    at: [0.045, 0.07, 0.66],
    foil: 2,
    back: `
      o = vec3(1., .42, .46)*(cone(s, vec2(.375, -.12), sin(t*.4)*.12, .26)*.5+cone(s, vec2(.375, -.12), sin(t*.31+2.)*.5, .09)*.42)
        +vec3(1., .7, .6)*(mots(s, 10., .04, .06, .07)*1.1+spark(s, 12.)*1.2);
      b *= .94+.1*sin(t*.8);
    `,
    sway: 1.2,
    her: `
      float cd = smoothstep(.46, .74, min(b.r, min(b.g*1.05, b.b*1.15))), w = pow(.5+.5*sin((u.x+u.y*.7)*15.-t*2.5+K.x*5.), 8.);
      b += hue(u.x*1.4+u.y*.9-t*.07+K.x)*cd*w*.6;
      b += vec3(1., .95, .85)*spark(u, 24.)*cd*1.5;
      float rd = clamp((b.r-max(b.g, b.b))*2.-.5, 0., 1.);
      b += vec3(1., .12, .2)*rd*(.10+.55*pow(.5+.5*sin(t*2.2), 8.));
      b += vec3(1., .84, .5)*gold(b)*w*.9;
      b += e*.25;
    `,
    near: `
      vec4 c = vec4(0.);
      for (float i = 0.; i < 2.; i++) {
        vec2 p = s*(2.7+i*2.1);
        p.x += sin(p.y*1.3+t*.8+i)*.16;
        p.y -= t*(.30+.16*i);
        vec2 g = floor(p), f = fract(p)-.5, h = h2(g+i*29.);
        if (h.y > .66) {
          f -= (h-.5)*.38;
          float a = t*(h.x-.5)*2.4+h.x*6.;
          f = mat2(cos(a), -sin(a), sin(a), cos(a))*f;
          float w = cos(t*(1.1+h.x*1.4)+h.x*20.), q = abs(w);
          f.x /= .14+.86*q;
          float R = .135*(.7+.45*h.x), d = max(abs(f.x)*1.38, abs(f.y))-R, m = smoothstep(.008, -.008, d);
          vec2 z = f/(R*.44);
          z.y = -z.y+.15;
          float k3 = z.x*z.x+z.y*z.y-1.;
          float he = smoothstep(.04, -.04, k3*k3*k3-z.x*z.x*z.y*z.y*z.y);
          vec3 v = mix(vec3(.98, .93, .86), w > 0. ? vec3(.86, .05, .13) : vec3(.98, .93, .86), he);
          if (w < 0.)v = mix(vec3(.62, .05, .12), vec3(.95, .76, .42), smoothstep(.012, 0., abs(d+.022)));
          v *= .62+.42*q;
          c = c*(1.-m)+vec4(v, 1.)*m;
        }
      }
      return c*(1.-face);
    `,
  },
  ...CAT_GODS_SCENES,
  ...FAR_DINNER_SCENES,
};
