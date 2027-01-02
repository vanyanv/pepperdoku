// What moves in the paintings of the cards, by `fx` in data/piece-list.js. living-paintings.js puts the one a card has into its program.
// u: 0 to 1 over the painting, s: the same in even units, b: its color, o: light on top, mk: where she is (0 to 1), L: how bright it is, bk: less of it on her,
// t: seconds, k: how the card leans. The shapes are in effect-shapes.js, rain and pixp at the end of this file.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.

/** @type {Record<number, string>} */
export const PAINTING_EFFECTS = {
  1: `
    float r = length(s-vec2(.375, .4));
    b *= 1.+.35*smoothstep(.07, 0., abs(r-.31))*(.5+.5*sin(t*2.));
    b += vec3(.7, .55, 1.)*mots(s, 9., .05, .03, .06)*.9;
    b += vec3(1., .8, .5)*smoothstep(.45, .75, u.y)*.08*(1.+sin(t*2.));
  `,
  2: `
    float hot = clamp((b.r-b.b)*1.4-.2, 0., 1.);
    b *= 1.+hot*(.35*sin(t*2.6+u.x*7.)+.2*vn(s*12.+vec2(0., t*2.)));
    b += vec3(1., .5, .12)*(mots(s, 11., .17, .05, .07)+mots(s+3., 19., .26, .04, .09))*1.3;
  `,
  3: `
    float pk = clamp((b.r-.38)*2., 0., 1.);
    b *= 1.+pk*.55*sin(t*1.7+u.y*8.+u.x*5.);
    float a = atan(s.x-.4, s.y+.25);
    b += vec3(.35, .8, .75)*pow(.5+.5*sin(a*34.+sin(t*.4)*3.), 3.)*smoothstep(.75, 0., u.y)*.2;
    b += vec3(.75, .95, 1.)*(ring(s, 6., .06)+ring(s+5., 11., .1)*.7)*.8;
  `,
  4: `
    float x = pixp();
    b *= .93+.07*sin(u.y*900.);
    b += vec3(.4, .7, 1.)*smoothstep(.02, 0., abs(fract(u.y-t*.13)-.5))*.18;
    b = mix(b, floor(b*5.+.5)/5., x*.8);
    b += vec3(1., .4, .9)*L*.25*(.5+.5*sin(t*3.));
  `,
  5: `
    vec2 d = s-vec2(.375, .371);
    float r = length(d), an = atan(d.y, d.x);
    b *= 1.+.35*smoothstep(.29, .2, r)*sin(an*3.-t*1.2);
    vec3 ray = hue(an*1.3+t*.05);
    b += ray*pow(.5+.5*sin(an*9.-t*.5), 3.)*smoothstep(.05, .4, d.y)*.26;
    b += vec3(1., .95, .8)*mots(s, 14., -.015, .02, .045)*.7;
  `,
  6: `
    float f1 = flash(0.), f2 = flash(1.6);
    b *= 1.+(f1+f2)*1.1;
    b += vec3(.6, .75, 1.)*(bolt(s, floor((t)/3.7)+2., .14)*f1+bolt(s, floor((t+1.6)/3.7)+31., .62)*f2);
    vec2 d = s-vec2(.38, .395);
    float an = atan(d.y, d.x);
    float on = pow(.5+.5*cos(an-t*2.2), 14.);
    b += vec3(1., .8, .35)*on*smoothstep(.055, .02, abs(length(d)-.222))*(.25+L);
  `,
  7: `
    float x = mod(t*.21, 4.);
    float a = max(0., 1.-abs(x-.35)*1.6)+max(0., 1.-abs(x-4.35)*1.6), m = max(0., 1.-abs(x-1.4)*1.5), o = max(0., 1.-abs(x-2.4)*1.4),
      w = max(0., 1.-abs(x-3.4)*1.4);
    float p = max(petal(s, 5., .09), petal(s+7., 8., .13));
    b = mix(b, mix(vec3(1., .76, .87), vec3(.93, .45, .12), step(.01, o)), p*min(1., (a+o)*1.4));
    b += vec3(1., .95, .6)*mots(s, 10., .03, .05, .06)*m+flakes(s, 8., .09)*w*.9+flakes(s+4., 14., .06)*w*.6;
  `,
  8: `
    float st = vn(vec2(s.x*9.+sin(s.y*7.+t)*.5, s.y*6.+t*1.1))*vn(vec2(s.x*17.-t*.3, s.y*10.+t*1.7));
    float z = smoothstep(.42, .05, u.x)*smoothstep(.98, .78, u.y)*smoothstep(.3, .75, u.y);
    b += vec3(1., .96, .9)*pow(st, 1.5)*z*1.5;
    b += vec3(1., .6, .2)*mots(s, 16., .3, .05, .09)*smoothstep(.55, .1, u.x)*smoothstep(.45, .8, u.y);
    float nb = step(.79, u.x)*step(u.y, .5);
    b *= 1.+nb*clamp((max(b.r, b.b)-b.g)*1.6, 0., 1.)*(.55*sign(sin(t*7.)*sin(t*2.3))+.3);
    b *= 1.+.12*step(u.y, .3)*step(u.x, .5)*L*sin(t*11.);
  `,
  9: `
    b += vec3(1., .9, .85)*(ring(s, 7., .09)+ring(s+3., 12., .15)*.6)*.4;
  `,
  10: `
    b += vec3(1., .95, .85)*(spark(s+2., 11.)+spark(s, 19.))*.9*smoothstep(.75, .35, u.y);
    float x = mod(t, 5.);
    if (x < 1.) {
      vec2 e = s-vec2(.8-x*.95, .03+x*.28);
      vec2 dr = normalize(vec2(.95, -.28));
      float al = dot(e, dr), ac = abs(dot(e, vec2(-dr.y, dr.x)));
      b += vec3(1., .97, .85)*smoothstep(.005, 0., ac)*smoothstep(.2, 0., al)*step(0., al)*(1.-x);
    }
  `,
  11: `
    vec2 d = s-vec2(.375, .245);
    float an = atan(d.y, d.x), r = length(d);
    b += vec3(1., .85, .5)*pow(.5+.5*sin(an*12.+t*.35), 4.)*smoothstep(.12, .3, r)*smoothstep(.75, .25, r)*.2;
    b += vec3(1., .85, .45)*mots(s, 10., .05, .05, .05)*.8;
  `,
  12: `
    vec2 d = s-vec2(.635, .345);
    float r = length(d);
    b *= 1.+lv*.35;
    b += vec3(1., .8, .4)*(smoothstep(.028, 0., abs(fract(r*4.-t*1.6)-.5)*.25)*.5*smoothstep(.5, .05, r)*lv
      +smoothstep(.2, 0., r)*lv*.35);
    b += hue(h1(floor(s*6.))+t*.1)*mots(s, 6., .12, .06, .05)*(.25+lv);
  `,
  20: `
    float bl = clamp((b.b-b.r)*2., 0., 1.);
    b *= 1.+bl*(.5*vn(s*vec2(14., 10.)+vec2(0., t*2.2))+.25*sin(t*3.+u.x*9.)-.1);
    o = vec3(.35, .75, 1.)*(mots(s, 10., .14, .05, .08)+mots(s+3., 18., .22, .04, .09))*1.2;
  `,
  21: `
    float ft = max(petal(s, 4., .05), petal(s+5., 7., .08));
    b = mix(b, vec3(1., .98, .95), ft*bk*.9);
    o = vec3(1., .93, .75)*(mots(s, 9., -.03, .04, .06)+spark(s, 13.));
    b *= 1.+.1*sin(t*1.2+u.x*4.);
  `,
  22: `
    float f1 = flash(0.), f2 = flash(1.6);
    b *= 1.+(f1+f2)*(1.-mk*.5)*1.2;
    o = vec3(.7, .85, 1.)*(bolt(s, floor(t/3.7)+4., .12)*f1+bolt(s, floor((t+1.6)/3.7)+17., .63)*f2)
      +vec3(.6, .75, .85)*(rain(s, 34.)+rain(s*1.7+3., 30.)*.6)*.45;
  `,
  23: `
    float sm = vn(vec2(s.x*7.+sin(s.y*6.+t)*.6, s.y*5.+t*.7))*vn(vec2(s.x*13.-t*.3, s.y*9.+t));
    float pu = clamp((min(b.r, b.b)-b.g)*2.2, 0., 1.);
    b *= 1.+pu*(sm*1.5-.2);
    o = vec3(1., .8, .4)*(mots(s, 12., .07, .06, .07)+spark(s, 15.)*1.2)+vec3(.8, .4, 1.)*mots(s+4., 8., .1, .07, .09);
  `,
  24: `
    o = vec3(.75, 1., .45)*(mots(s, 8., .025, .09, .1)+mots(s+6., 14., .04, .07, .08))*1.3;
    b *= 1.+clamp((b.g-b.r)*2., 0., 1.)*.35*sin(t*1.4+u.x*6.+u.y*4.);
    o += vec3(.7, 1., .6)*pow(.5+.5*sin((u.x+u.y*.5)*26.+sin(t*.3)*2.), 4.)*smoothstep(.7, 0., u.y)*.09;
  `,
  25: `
    float w = pow(.5+.5*sin((u.x*.8+u.y)*7.-t*1.1), 6.);
    o = hue(u.x*.9+u.y*.4+t*.06)*w*.3*(.3+L)+vec3(1.)*(spark(s, 14.)+spark(s+3., 22.))*1.1
      +vec3(1., .8, 1.)*mots(s, 10., .05, .04, .06);
  `,
  26: `
    float y = smoothstep(.5, .02, u.y);
    float a = vn(vec2(s.x*5.+t*.15, t*.12))*.5+vn(vec2(s.x*13.-t*.2, 3.))*.3;
    float cu = pow(.5+.5*sin(s.x*30.+a*12.+t*.5), 2.)*smoothstep(.0, .16, u.y-a*.25)*y;
    o = mix(vec3(.2, 1., .6), vec3(.7, .35, 1.), clamp(1.-u.y*2.4+a*.3, 0., 1.))*cu*.65+flakes(s, 9., .09)*.8;
  `,
  27: `
    vec2 e = s-vec2(.375, .36);
    float an = atan(e.y, e.x), ho = clamp((b.r-b.b)*1.3-.3, 0., 1.);
    b *= 1.+ho*(.22*sin(t*2.)+.25*vn(s*11.+vec2(0., t)));
    o = vec3(1., .75, .3)*(pow(.5+.5*sin(an*11.+t*.45), 4.)*smoothstep(.1, .4, length(e))*.28+mots(s, 12., .1, .05, .07)*1.1);
  `,
  28: `
    o = vec3(.85, .93, 1.)*(spark(s, 12.)+spark(s+2., 20.)*1.3)*1.2+vec3(1., .85, .5)*mots(s, 9., .03, .04, .05);
    float gd = gold(b);
    b *= 1.+gd*.4*sin(t*1.5+u.y*9.);
    float x = mod(t, 5.);
    if (x < 1.) {
      vec2 e = s-vec2(.78-x*.9, .04+x*.26);
      vec2 dr = normalize(vec2(.9, -.26));
      float al = dot(e, dr), ac = abs(dot(e, vec2(-dr.y, dr.x)));
      o += smoothstep(.005, 0., ac)*smoothstep(.2, 0., al)*step(0., al)*(1.-x);
    }
  `,
  29: `
    vec2 e = s-vec2(.21, .43);
    float an = atan(e.y, e.x), be = smoothstep(.26, 0., abs(an+.05-sin(t*.7)*.3))*smoothstep(.02, .2, length(e))*step(0., e.x);
    o = vec3(1., .86, .5)*(be*.42+smoothstep(.13, 0., length(e))*(.3+.2*sin(t*2.))+mots(s, 10., .03, .03, .05)*.5);
  `,
  30: `
    float gd = gold(b)*(1.-.6*mk), w = pow(.5+.5*sin((u.x*.9+u.y*.6)*8.-t*1.5+k.x*3.), 5.);
    b += vec3(1., .85, .5)*gd*w*.75;
    o = vec3(1., .92, .7)*(spark(s, 13.)+mots(s, 10., .03, .04, .05))*.95;
  `,
  31: `
    vec2 g = vec2(66., 88.);
    vec2 p = floor(u*g);
    float n = h1(p+floor(t*3.+h1(p)*3.));
    o = vec3(1., .95, .6)*step(.992, n)*.9;
    b *= .96+.04*sin(u.y*640.);
  `,
  32: `
    float sa = max(b.r, max(b.g, b.b))-min(b.r, min(b.g, b.b));
    float bz = sin(t*31.)*sin(t*2.7) > .86 ? .35 : 1.;
    float si = step(u.x, .5) > .5 ? bz : 1.;
    b *= mix(1., si*(1.12+.12*sin(t*3.)), clamp(sa*1.8-.2, 0., 1.));
  `,
  33: `
    vec2 e = s-vec2(.12, .42);
    float an = atan(e.y, e.x), l = length(e), h = h1(vec2(floor(an*22.), 4.));
    o = mix(vec3(.45, .8, 1.), vec3(1., .6, .25), step(.6, h1(vec2(floor(an*22.), 9.))))*smoothstep(.3, 0., abs(fract(an*22.)-.5))
      *smoothstep(.22, 0., abs(fract(h*7.+t*(.7+h*.6))-l*1.1))*step(.35, h)*smoothstep(.06, .25, l)*1.2;
  `,
  35: `
    o = vec3(.75, .85, 1.)*(rain(s, 38.)+rain(s*1.6+3., 34.)*.6)*.6;
  `,
  36: `
    vec2 e = s-vec2(.375, .34);
    float an = atan(e.y, e.x), l = length(e);
    float h = h1(vec2(floor(an*26.), 4.));
    o = vec3(.7, .85, 1.)*smoothstep(.2, 0., abs(fract(an*26.)-.5))*smoothstep(.16, 0., abs(fract(h*7.+t*(.35+h*.3))-l*1.4))
      *step(.5, h)*smoothstep(.05, .25, l)*step(u.y, .62);
  `,
  37: `
    float p = max(petal(s, 5., .08), petal(s+7., 8., .12));
    b = mix(b, vec3(1., .72, .84), p*(1.-.92*mk)*.95);
  `,
  38: `
    float st = vn(vec2(s.x*8.+sin(s.y*7.+t)*.5, s.y*5.+t*.9))*vn(vec2(s.x*15.-t*.3, s.y*9.+t*1.4));
    o = vec3(1., .97, .92)*pow(st, 1.4)*.75*smoothstep(.85, .45, u.y);
  `,
  39: `
    float ho = clamp((b.r-b.b)*1.5-.35, 0., 1.);
    b *= 1.+ho*.7*(vn(s*9.+vec2(t*1.3, t*.9))-.4);
    o = vec3(1., .75, .35)*mots(s, 9., .03, .05, .08);
  `,
  40: `
    o = vec3(1., .85, .6)*mots(s, 8., .03, .04, .06)*.8;
    b *= 1.+.12*sin(t*.9+u.x*5.);
  `,
};

/** Shapes that few effects need: only those get them. */
export const RARE_SHAPES = {
  rain: `
    float rain(vec2 p, float s) {
      p.x += p.y*.12;
      p.y -= t*2.1;
      vec2 g = vec2(floor(p.x*s), 0.);
      p.y += h1(g)*9.;
      g.y = floor(p.y*2.6);
      float h = h1(g+3.);
      return smoothstep(.09, .0, abs(fract(p.x*s)-.5))*smoothstep(0., .3, fract(p.y*2.6))*smoothstep(.55, .3, fract(p.y*2.6))
        *step(.62, h);
    }
  `,
  /* now and then the painting turns into pixels */
  pixp: `
    float pixp() {
      float x = mod(t, 6.5);
      return x < 1.6 ? pow(sin(x/1.6*3.1416), .7) : 0.;
    }
  `,
};
