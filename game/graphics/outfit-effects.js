// What the finest outfits stand in and are made of: fire, snow, petals, stars, and cloth that shimmers. Tables of effects for the graphics chip, by the numbers in
// data/piece-list.js: `world` is the place, `fx` how her clothes move. outfit-shader.js puts the ones an outfit has into its program.
// u: 0 to 1 over the picture, s: the same in even units, v: u from the middle, t: seconds, k: how it is tilted, b: the color so far, o: light on top of it,
// e and l: direction and distance from her, fc2: 0 in front of her face. The shapes are in effect-shapes.js.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.

// What several outfits share.
const SNOW = `
  float f = min(1., flakes(s+7., 5., .13))*(.3+.7*fc2);
  return vec4(f)*.9;
`;
const SPARKS = `
  float f = min(1., mots(s+5., 5., .05, .05, .05)*1.5);
  return vec4(1., .85, .45, 1.)*f*.8;
`;
const RED_PETALS = `
  if (fc2 == 0.)return vec4(0.);
  float f = petal(s+2., 6.5, .17)*fc2;
  return vec4(vec3(.9, .1, .14), 1.)*f*.9;
`;
const CONFETTI = `
  if (fc2 == 0.)return vec4(0.);
  float f = petal(s+2., 8., .18)*fc2;
  return vec4(hue(h1(floor(s*4.)))*.7+.35, 1.)*f*.9;
`;
const HANGS = `
  u.x += sin(u.y*11.-t*2.)*.004*lo;
`;
const TRAIN = `
  u.x += sin(u.y*13.-t*3.2)*.009*cape(u, .12, .4)*smoothstep(.35, .8, u.y);
`;
const ICE = `
  float w = pow(.5+.5*sin((u.x+u.y)*13.-t*2.2), 8.);
  b += vec3(.8, .95, 1.)*(w*.45*clamp((b.b-b.r)*3.+.15, 0., 1.)+spark(s, 26.)*sa*1.6)*f.a;
`;
const GOLD = `
  float gd = gold(b), w = pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.), 6.);
  b += (vec3(1., .9, .6)*gd*w*.9+vec3(1.)*spark(s, 24.)*gd*1.2+vec3(1.)*w*sa*.08)*f.a;
`;
const GOLD_AND_COLOR = `
  float gd = gold(b), w = pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.), 6.);
  b += (vec3(1., .9, .6)*gd*w*.9+vec3(1.)*spark(s, 24.)*gd*1.2+vec3(1.)*w*sa*.3)*f.a;
`;

/** The place, around her: b is the painting, o light on top of it. */
export const PLACE = {
  1: `
    float f = fire(s+vec2(0.), 1.05*(.62+abs(u.x-.5)*1.5));
    b = mix(b, heat(f), fl(f)*.95);
    o = vec3(1., .55, .15)*(mots(s, 9., .25, .06, .1)+mots(s+3., 16., .35, .06, .12))*1.6;
  `,
  2: `
    b *= 1.+.35*vn(s*6.+vec2(t*.2, t*.1));
    o = vec3(.7, .92, 1.)*(vn(vec2(s.x*3.-t*.25, s.y*8.))*smoothstep(.45, 1., u.y)*.75+cone(s, vec2(.42, .1), sin(t*.4)*.12, .2)*.4
      +spark(s, 14.)*1.3)+flakes(s, 8., .08);
  `,
  3: `
    float w = wing(s, 5., .05), w2 = wing(s+4., 8., .08);
    vec3 c1 = hue(h1(floor(vec2(s.x*5., s.y*5.+t*.25)))*.35+.5+t*.03)*.6+.5;
    b = mix(b, c1, w);
    b = mix(b, vec3(1., .8, .95), w2*.8);
    o = vec3(1., .8, 1.)*mots(s, 11., .05, .09, .08)*1.3;
  `,
  4: `
    o = vec3(1., .85, .5)*(cone(s, vec2(.0, -.1), .65+sin(t*.35)*.1, .14)+cone(s, vec2(.1, -.15), .42+sin(t*.27+1.)*.1, .1))*.75
      +vec3(1., .9, .6)*(mots(s, 10., .03, .05, .07)+spark(s, 13.))*1.2;
  `,
  5: `
    float ca = pow(.5+.5*sin(s.x*22.+3.*vn(s*6.+t*.4)+t), 3.)*pow(.5+.5*sin(s.y*19.-t*.8+4.*vn(s*5.-t*.3)), 2.);
    b += vec3(.4, 1., .95)*ca*.35;
    o = vec3(.8, 1., 1.)*(ring(s, 5., .14)+ring(s+5., 9., .2)+ring(s+9., 14., .26)*.7)*.9
      +vec3(.5, 1., .95)*(cone(s, vec2(.3, -.15), sin(t*.3)*.25, .1)+cone(s, vec2(.55, -.15), sin(t*.23+2.)*.25, .08))*.35;
  `,
  6: `
    float f = fire(s, .8*(.4+abs(u.x-.5)*1.7));
    b = mix(b, heat(f), fl(f)*.85);
    b = mix(b, vec3(1., .2, .12), max(petal(s, 5., .14), petal(s+7., 8., .2)));
    o = vec3(1., .4, .1)*mots(s, 12., .2, .05, .09);
  `,
  7: `
    o = vec3(.85, .95, 1.)*(fan(e, 14., .25)*smoothstep(.5, .1, l)*.25+spark(s, 11.)*1.6+spark(s+2., 19.)*1.3)+flakes(s, 6., .09)
      +flakes(s+3., 10., .06);
  `,
  8: `
    o = vec3(1., .93, .75)*(cone(s, vec2(.08, -.08), .38+sin(t*.8)*.24, .11)+cone(s, vec2(.67, -.08), -.38+sin(t*.8+1.6)*.24, .11))
      *.75+vec3(1., .9, .7)*mots(s, 10., .03, .03, .05);
    b = mix(b, vec3(.95, .05, .15), max(petal(s, 5., .12), petal(s+7., 8., .17)));
  `,
  9: `
    vec2 e2 = s-vec2(.375, .3);
    o = vec3(1., .72, .25)*fan(e2, 12., .35)*smoothstep(.75, .1, length(e2))*.5;
    float sa2 = vn(vec2(s.x*4.-t*1.5, s.y*16.))*vn(vec2(s.x*12.-t*2.6, s.y*30.));
    b = mix(b, vec3(1., .82, .48), smoothstep(.45, 1., u.y)*sa2*1.3);
    o += vec3(1., .9, .5)*spark(s, 13.);
  `,
  10: `
    float sm = vn(vec2(s.x*4.+t*.25, s.y*6.))*smoothstep(.35, 1., u.y);
    b = mix(b, vec3(.5, .25, .95), sm*.75);
    float ba = max(max(bat(s, .12, .16, 0.), bat(s, .26, -.13, .7)), bat(s, .06, .2, 1.1));
    b = mix(b, vec3(.05, .02, .12), ba);
    o = vec3(.9, .7, 1.)*(spark(s, 12.)+mots(s, 9., .07, .06, .08))*1.3;
  `,
  11: `
    o = vec3(.75, .88, 1.)*(cone(s, vec2(.1, 1.05), .25+sin(t*.6)*.3, .09)+cone(s, vec2(.68, 1.05), -.3+sin(t*.5+2.)*.3, .09))*.7;
    float r1 = mod(t*.6, 1.);
    for (int i = 0; i < 2; i++) {
      float z = fract(t*.45+float(i)*.5), y = floor(t*.45+float(i)*.5);
      vec2 c2 = vec2(.12+.5*h1(vec2(y, float(i))), .12+.2*h1(vec2(float(i)+3., y)));
      vec2 p = s-c2;
      float an = floor(atan(p.y, p.x)*3.5);
      o += (hue(h1(vec2(y, 2.)))*.6+.5)*smoothstep(.02, 0., abs(length(p)-z*.2))*(1.-z)*(.4+h1(vec2(an, y)))
        *smoothstep(.45, .1, abs(fract(atan(p.y, p.x)*3.5)-.5))*2.;
    }
  `,
  12: `
    o = vec3(.85, .93, 1.)*(spark(s, 9.)*1.5+spark(s+2., 16.)*1.4+spark(s+5., 26.));
    for (int i = 0; i < 2; i++) {
      float x = mod(t*.8+float(i)*1.7, 3.6);
      vec2 p = s-vec2(.85-x*1.1, .02+float(i)*.22+x*.35);
      vec2 d = normalize(vec2(1.1, -.35));
      float al = dot(p, d);
      o += vec3(.7, .9, 1.)*smoothstep(.006, 0., abs(dot(p, vec2(-d.y, d.x))))*smoothstep(.3, 0., al)*step(0., al)*1.4;
    }
  `,
  13: `
    b = mix(b, vec3(1., .68, .8), max(max(petal(s, 4., .09), petal(s+7., 7., .13)), petal(s+3., 10., .16)));
    o = vec3(1., .9, .7)*cone(s, vec2(.0, -.1), .6+sin(t*.3)*.08, .16)*.4;
  `,
  14: `
    vec2 p = s-vec2(.5, .08);
    float an = atan(p.y, p.x)*7.+t*.5, ra = log(length(p)+.05)*7.;
    vec2 g = vec2(an, ra);
    float h = h1(floor(g));
    o = (hue(h+t*.1)*.8+.2)*smoothstep(.42, .12, length(fract(g)-.5))*step(.45, h)*(.4+.4*sin(t*2.+h*30.))*.8;
    o += hue(t*.12)*(cone(s, vec2(.5, .02), -.35+sin(t*.7)*.5, .07)+cone(s, vec2(.5, .02), .1+sin(t*.9+2.)*.5, .06))*.55;
    vec2 g2 = floor((s+vec2(sin(t+s.y*5.)*.02, -t*.12))*14.);
    b = mix(b, hue(h1(g2))*.7+.35, max(petal(s, 6., .12), petal(s+4., 9., .17)));
  `,
  15: `
    float bz = sin(t*29.)*sin(t*2.3) > .8 ? .55 : 1.;
    b *= bz*(1.05+.1*sin(t*2.));
    float st = vn(vec2(s.x*6.+sin(s.y*6.+t)*.5, s.y*4.+t*.8))*vn(vec2(s.x*13., s.y*8.+t*1.3));
    o = vec3(1., .95, .88)*pow(st, 1.3)*1.1*smoothstep(1.05, .3, u.y);
    float f = fire(vec2(s.x, s.y+.02), .45*smoothstep(.5, .0, u.x));
    b = mix(b, heat(f), fl(f)*.85);
    o += vec3(1., .8, .4)*mots(s, 10., .12, .05, .08);
  `,
  16: `
    float an = atan(e.y, e.x), sp = pow(.5+.5*sin(an*3.-log(l+.02)*6.+t*1.1), 3.);
    b += (hue(l*1.6+an*.16-t*.1)*.6+.2)*sp*smoothstep(.5, .15, l)*.75;
    o = vec3(1.)*(spark(s, 10.)*1.7+spark(s+2., 17.)*1.6+spark(s+4., 27.)*1.2)+vec3(.8, .6, 1.)*mots(s, 9., .05, .09, .07);
  `,
  17: `
    o = vec3(1., .85, .55)*(cone(s, vec2(.3, -.12), .1+sin(t*.3)*.15, .12)*.5+mots(s, 10., .05, .05, .07)*1.3);
    b = mix(b, vec3(.85, .15, .15), petal(s, 5., .1));
  `,
  18: `
    vec2 g = vec2(s.x*7., s.y*7.-t*.5);
    vec2 i = floor(g), p = fract(g)-.5;
    float h = h1(i);
    p += vec2(sin(t+h*20.)*.2, 0.);
    p.x /= .45+.55*abs(cos(t*2.+h*12.));
    float j = smoothstep(.12, .09, abs(p.x)+abs(p.y))*step(.68, h);
    b = mix(b, hue(h*7.)*.75+.35+.4*step(p.x, 0.), j);
    o = vec3(1., .88, .55)*(cone(s, vec2(.375, -.15), sin(t*.4)*.15, .2)*.5+spark(s, 13.)*1.3);
  `,
  19: `
    vec2 p = s-vec2(.375, .4);
    float q3 = length(p);
    o = vec3(1., .8, .35)*(fan(p, 10., .4)*.75+fan(p, 17., -.3)*.4)*smoothstep(.75, .05, q3)
      +vec3(1., .9, .6)*(smoothstep(.02, 0., abs(q3-fract(t*.25)*.6))*(1.-fract(t*.25))*.5+mots(s, 9., .06, .05, .09));
    b *= .86;
  `,
  20: `
    float w = pow(.5+.5*sin((u.x*.8+u.y)*8.-t*1.2), 5.);
    o = hue(u.x*1.1+u.y*.6+t*.08)*(w*.5+fan(e, 9., .3)*.22)+vec3(1.)*(spark(s, 9.)*1.8+spark(s+3., 16.)*1.6);
  `,
  21: `
    float f = fire(s, .95*(.5+abs(u.x-.5)*1.6));
    b = mix(b, mix(vec3(.3, .02, .75), vec3(.9, .5, 1.), smoothstep(.2, 1., f)), fl(f)*.85);
    float f1 = flash(0.), f2 = flash(1.6);
    b *= 1.+(f1+f2)*.7;
    o = vec3(.8, .6, 1.)*(bolt(s, floor(t/3.7)+4., .12)*f1+bolt(s, floor((t+1.6)/3.7)+17., .6)*f2)
      +vec3(.75, .35, 1.)*mots(s, 11., .18, .06, .1)*1.3;
  `,
  22: `
    vec2 p = s-vec2(.375, .42);
    float a = atan(p.y, p.x)*9., q3 = length(p), h = h1(vec2(floor(a), 4.));
    o = mix(vec3(.15, .6, 1.), vec3(.85, .35, 1.), step(.7, h1(vec2(floor(a), 8.))))*smoothstep(.5, .1, abs(fract(a)-.5))
      *smoothstep(.2, 0., abs(fract(h*7.+t*(1.1+h))-q3*1.4))*step(.25, h)*smoothstep(.05, .2, q3)*1.5;
  `,
  23: `
    vec3 go = vec3(1., .78, .2);
    b = mix(b, go*(1.+.3*sin(t*3.+s.x*30.)), max(petal(s, 4., .09), max(petal(s+7., 7., .13), petal(s+3., 10., .16))));
    o = vec3(1., .85, .5)*(cone(s, vec2(.5, -.12), -.2+sin(t*.35)*.15, .16)*.55+spark(s, 12.)*1.2);
  `,
  24: `
    float a = vn(vec2(s.x*5.+t*.15, t*.12))*.5+vn(vec2(s.x*13.-t*.2, 3.))*.3,
      cu = pow(.5+.5*sin(s.x*26.+a*12.+t*.6), 2.)*smoothstep(0., .18, u.y-a*.2)*smoothstep(.62, .05, u.y);
    o = mix(vec3(.15, 1., .6), vec3(.75, .35, 1.), clamp(1.-u.y*2.2+a*.4, 0., 1.))*cu*1.1
      +vec3(1.)*(spark(s, 11.)*1.6+spark(s+3., 20.))+flakes(s, 8., .07)*.9;
  `,
};

/** How the painting itself moves. */
export const BEND = {
  1: `
    return u+vec2(sin(u.y*40.+t*5.), 0.)*.0035*u.y;
  `,
  5: `
    return u+vec2(sin(u.y*14.+t*1.3), cos(u.x*11.+t))*.006;
  `,
  16: `
    float l = length(e), a = 1.-smoothstep(.2, .42, l);
    float q2 = sin(t*.35)*1.1*a;
    e = mat2(cos(q2), -sin(q2), sin(q2), cos(q2))*e;
    return e/vec2(.75, 1.)+vec2(.5, .47);
  `,
  17: `
    return u+vec2(sin(u.x*20.+t*2.2)*.006, 0.)*smoothstep(.55, .2, u.y);
  `,
};

/** What drifts by in front of her: a color with its cover. */
export const NEAR = {
  1: `
    float f = fire(vec2(s.x+3., s.y), .2*(.5+abs(u.x-.5)*1.6));
    return vec4(heat(f), 1.)*fl(f)*.85;
  `,
  2: SNOW,
  3: `
    if (fc2 == 0.)return vec4(0.);
    float w = wing(s+9., 5.5, .07)*fc2;
    return vec4(hue(t*.05+u.y*.4+.5)*.6+.45, 1.)*w*.9;
  `,
  4: SPARKS,
  5: `
    if (fc2 == 0.)return vec4(0.);
    float f = min(1., ring(s+2., 5.5, .2))*fc2;
    return vec4(.8, 1., 1., 1.)*f*.75;
  `,
  6: `
    float f = fire(s+vec2(3., 0.), .13);
    return vec4(heat(f), 1.)*fl(f)*.7;
  `,
  7: SNOW,
  8: RED_PETALS,
  9: SPARKS,
  10: `
    float f = bat(s*.55, .42, .1, .4);
    return vec4(.05, .02, .12, 1.)*f;
  `,
  13: `
    if (fc2 == 0.)return vec4(0.);
    float f = petal(s+2., 6.5, .17)*fc2;
    return vec4(vec3(1., .72, .84), 1.)*f*.9;
  `,
  14: CONFETTI,
  15: `
    if (u.x < .4) {
      float f = fire(s+vec2(3., 0.), .13);
      return vec4(heat(f), 1.)*fl(f)*.7;
    }
  `,
  17: RED_PETALS,
  18: CONFETTI,
  19: SPARKS,
  21: `
    float f = fire(s+vec2(3., 0.), .2*(.5+abs(u.x-.5)*1.6));
    return vec4(mix(vec3(.4, .05, .9), vec3(.9, .6, 1.), f), 1.)*fl(f)*.75;
  `,
  23: `
    if (fc2 == 0.)return vec4(0.);
    float f = petal(s+2., 6.5, .17)*fc2;
    return vec4(vec3(1., .8, .25), 1.)*f*.9;
  `,
  24: SNOW,
};

/** How her clothes move. lo: 0 at her face, 1 at her feet */
export const SWAY = {
  41: `
    u.x += sin(u.y*24.-t*5.)*.006*lo*cape(u, .08, .3);
    u.y += sin(u.x*20.+t*4.)*.004*cape(u, .12, .35);
  `,
  42: TRAIN,
  43: `
    float w = smoothstep(.1, .4, abs(v.x))*smoothstep(1., .6, u.y);
    u.x = .5+v.x*(1.+.16*w*pow(.5+.5*sin(t*4.2), 1.5));
    u.y += .012*sin(t*4.2)*w;
  `,
  44: HANGS,
  45: `
    u.x += sin(u.y*9.-t*1.6)*.007*lo;
  `,
  46: HANGS,
  47: `
    float a = sin(t*.6)*.06;
    v.x *= .75;
    v = mat2(cos(a), -sin(a), sin(a), cos(a))*v;
    v.x /= .75;
    u = v+.5+vec2(cos(t*.5)*.01, sin(t*.8)*.02);
  `,
  48: `
    u.x += sin(u.y*13.-t*3.2)*.009*cape(u, .12, .4)*smoothstep(.35, .8, u.y);
    u.y += sin(t*1.3)*.012;
  `,
  49: HANGS,
  50: HANGS,
  51: TRAIN,
  52: HANGS,
  54: TRAIN,
};

/** How her clothes shimmer. bl: how blue, sa: how colorful the cloth is, f: her picture with its cover */
export const CLOTH = {
  41: `
    float ho = clamp((b.r-b.b)*1.5-.3, 0., 1.);
    b *= 1.+ho*(.6*vn(vec2(u.x*15., u.y*15.+t*2.8))+.2*sin(t*4.+u.y*11.)-.18);
  `,
  42: `
    b += (vec3(.55, .3, .9)*vn(s*7.+vec2(t*.16, -t*.1))*.45+vec3(1.)*(spark(s+t*.012, 24.)+spark(s*1.4-t*.01, 30.))*1.5)*bl*f.a;
  `,
  43: `
    float w = smoothstep(.1, .25, abs(u.x-.5));
    b += hue(u.x*1.5+u.y+t*.22)*sa*w*.26*(.5+.5*sin(t*4.2))*f.a;
  `,
  44: ICE,
  45: `
    vec2 g = s*30.;
    g.x += mod(floor(g.y), 2.)*.5;
    float n = h1(floor(g));
    b += hue(n*.5+u.y*1.3-t*.25)*sa*.32*(.4+.6*sin(t*2.+n*12.))*f.a;
  `,
  46: ICE,
  47: GOLD_AND_COLOR,
  48: `
    b += vec3(.7, .4, 1.)*bl*(.25+.25*sin(t*2.+u.y*8.))*f.a+vec3(1., .95, .7)*spark(s, 24.)*bl*f.a;
  `,
  49: GOLD,
  50: GOLD,
  51: GOLD_AND_COLOR,
  52: GOLD,
  54: `
    vec2 g = floor(s*21.);
    float n = h1(g);
    b *= 1.+sa*(1.1*pow(.5+.5*sin(t*1.7+n*6.28), 5.)-.12);
    b += vec3(1.)*spark(s, 26.)*sa*1.5*f.a;
  `,
  55: `
    b += vec3(.2, .7, 1.)*bl*pow(.5+.5*sin(u.y*17.-t*7.), 4.)*1.2*f.a;
  `,
};

/** The gleam that runs over her clothes, one of four: sets g2. */
export const GLEAM = [
  `
    g2 = pow(.5+.5*sin(length(u-vec2(.5, .55))*24.-t*2.6), 6.);
  `,
  `
    g2 = pow(.5+.5*sin((u.x*.9+u.y*.7)*12.-t*2.4+k.x*4.), 7.);
  `,
  `
    vec2 g3 = s*26.;
    g3.x += mod(floor(g3.y), 2.)*.5;
    g2 = pow(.5+.5*sin(h1(floor(g3))*20.+t*2.6+k.x*6.), 6.)*smoothstep(.5, .2, length(fract(g3)-.5));
  `,
  `
    g2 = pow(.5+.5*sin(u.y*17.-t*2.8+sin(u.x*9.)*1.3), 7.);
  `,
];
/** Puts that gleam on her clothes, in the color of her light. */
export const SHOW_GLEAM = `
  float cl = smoothstep(.36, .46, u.y), lm = max(b.r, max(b.g, b.b));
  b += (gc*.7+.3)*g2*cl*smoothstep(.2, .55, lm)*.34*f.a+vec3(1.)*spark(s, 22.)*cl*smoothstep(.3, .6, lm)*.9*f.a;
`;
