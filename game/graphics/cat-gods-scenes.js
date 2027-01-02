// The places of the three outfits of Cat Gods: gold under the sun, snow under green light, and the cold fire below. Every name is explained in outfit-scenes.js,
// which has them all. Comments and white space may change freely, the rest is frozen by tests/golden-graphics.mjs.

export const CAT_GODS_SCENES = {
  // the sun behind her turns its rays, gold feathers fall
  cg_gold: {
    eyes: [0.405, 0.311, 0.606, 0.31, 0.053, 0.029],
    glow: '#ffcf5c',
    at: [0, 0.08, 0.8],
    foil: 1,
    bend: `
      return s+vec2(sin(s.y*26.-t*2.2), cos(s.x*21.-t*1.7))*.0022*smoothstep(.55, .1, s.y);
    `,
    back: `
      vec2 d = s-vec2(.375, .30);
      float an = atan(d.y, d.x), l = length(d);
      float r = vn(vec2(an*8.+t*.14, t*.1))*vn(vec2(an*21.-t*.19, 5.));
      o = vec3(1., .78, .36)*r*1.1*smoothstep(.85, .08, l)
        +vec3(1., .9, .6)*exp(-pow((l-.34-.012*sin(t*.9))/.006, 2.))*(.25+.25*sin(an*12.-t*1.1))
        +vec3(1., .88, .55)*(mots(s, 10., -.04, .05, .06)*1.1+spark(s, 13.)*1.2);
      b *= .95+.08*sin(t*.7);
    `,
    sway: 1.1,
    her: `
      float go = gold(b), w = pow(.5+.5*sin((u.x*.8+u.y*.8)*12.-t*1.9+K.x*5.), 8.);
      b += vec3(1., .84, .48)*go*w*1.15;
      float su = smoothstep(.13, .02, length((u-vec2(.5, .135))*vec2(.72, 1.)));
      b += vec3(1., .62, .2)*su*(.3+.28*sin(t*1.7));
      b += vec3(1., .96, .8)*spark(u*vec2(.7, 1.), 24.)*go*1.6;
      b += e*.3*(.65+.35*sin(t*1.8));
    `,
    near: `
      vec4 c = vec4(0.);
      for (float i = 0.; i < 2.; i++) {
        vec2 p = s*(2.8+i*2.1);
        p.x += sin(p.y*1.5+t*.8+i*2.)*.24;
        p.y -= t*(.19+.11*i);
        vec2 g = floor(p), f = fract(p)-.5, h = h2(g+i*29.);
        if (h.y > .68) {
          f -= (h-.5)*.4;
          float a = sin(t*1.2+h.x*9.)*.9+h.x*6.;
          f = mat2(cos(a), -sin(a), sin(a), cos(a))*f;
          f.y -= f.x*f.x*1.2;
          float L = .16*(.7+.5*h.x), x = f.x/L, w = .30*L*(1.-x*x)*(.75+.35*x);
          float m = smoothstep(.012, -.006, abs(f.y)-w)*step(abs(x), 1.);
          vec3 q = mix(vec3(.80, .42, .08), vec3(1., .88, .5), smoothstep(-.02, .02, -f.y));
          c = c*(1.-m)+vec4(q, 1.)*m;
        }
      }
      return c*(1.-face)*.96;
    `,
  },
  // snow in the wind, green light in the sky, and a gleam that runs up the spear
  cg_valk: {
    eyes: [0.389, 0.312, 0.577, 0.307, 0.05, 0.027],
    glow: '#9fc4ff',
    at: [0, 0.08, 0.8],
    foil: 2,
    back: `
      float y = s.y-.16-.05*sin(s.x*6.+t*.35)-.03*sin(s.x*13.-t*.5);
      float au = smoothstep(-.16, .02, y)*smoothstep(.10, .0, y)*(.55+.45*vn(vec2(s.x*26.+t*.4, t*.3)));
      o = mix(vec3(.3, 1., .7), vec3(.45, .55, 1.), smoothstep(-.12, .04, -y))*au*.5
        +vec3(.85, .93, 1.)*(flakes(s, 15., .09)*.55+spark(s, 12.)*1.1);
      b *= .96+.06*sin(t*.6);
    `,
    sway: 1.2,
    her: `
      float si = smoothstep(.34, .68, min(b.r, min(b.g, b.b)));
      float w = pow(.5+.5*sin((u.x*.7-u.y*.9)*13.+t*1.8+K.x*5.), 9.);
      b += vec3(.85, .93, 1.)*si*w*.75;
      b += (hue(u.x*1.2+u.y+K.x*.8-t*.05)-.4)*si*.16;
      b += vec3(1.)*spark(u*vec2(.7, 1.), 24.)*si*1.5;
      float bl = clamp((b.b-max(b.r, b.g))*3.-.5, 0., 1.);
      b += vec3(.3, .55, 1.)*bl*(.18+.5*pow(.5+.5*sin(t*1.6), 5.));
      b += e*.25;
    `,
    near: `
      float m = flakes(s+vec2(t*.05, 3.), 6., .22), n = flakes(s+vec2(t*.08, 8.), 10., .3);
      return vec4(vec3(.94, .97, 1.), 1.)*min(1., m+n*.7)*(1.-face)*.85;
    `,
  },
  // the fire of the underworld is cold and green, and small lights rise from it
  cg_hades: {
    eyes: [0.382, 0.311, 0.565, 0.311, 0.05, 0.028],
    glow: '#b06bff',
    at: [0, 0.08, 0.8],
    foil: 2,
    bend: `
      return s+vec2(sin(s.y*27.-t*2.6), cos(s.y*19.-t*2.))*.003*smoothstep(.25, .85, s.y);
    `,
    back: `
      float f = vn(vec2(s.x*5., s.y*6.+t*.8))*vn(vec2(s.x*11., s.y*9.+t*1.4))*smoothstep(.3, .95, s.y);
      o = mix(vec3(.1, .9, .75), vec3(.6, .25, 1.), vn(s*4.+t*.2))*f*.7
        +vec3(.45, 1., .9)*mots(s, 10., .12, .07, .07)*1.3+vec3(.8, .6, 1.)*spark(s, 12.);
      b *= .93+.1*sin(t*.9);
    `,
    sway: 1.3,
    her: `
      float te = clamp((min(b.g, b.b)-b.r)*2.4-.2, 0., 1.), vi = clamp((min(b.r, b.b)-b.g)*2.6-.2, 0., 1.);
      b += vec3(.1, .95, .8)*te*(.15+1.1*pow(.5+.5*sin(u.y*17.+vn(u*9.)*5.+t*2.7), 5.));
      b += vec3(.65, .3, 1.)*vi*(.08+.55*pow(.5+.5*sin(u.y*9.-vn(u*6.)*4.-t*1.5), 5.));
      float fl = smoothstep(.16, .02, u.y)*vi;
      b += vec3(.9, .5, 1.)*fl*(.3+.6*vn(vec2(t*6., u.x*20.)));
      b += e*.35*(.7+.4*sin(t*2.3));
    `,
    near: `
      float m = mots(s+5., 5., .17, .09, .075), n = mots(s+9., 8.5, .27, .06, .06);
      float f = min(1., m*1.2+n)*(1.-face);
      return vec4(mix(vec3(.15, .85, .75), vec3(.85, 1., .95), m), 1.)*f*.9;
    `,
  },
};
