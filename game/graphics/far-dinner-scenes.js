// The places of the three outfits of Far From Dinner: the bridge of a ship, the tail of a comet, and a workshop where a heart was built. Every name is explained in
// outfit-scenes.js, which has them all. Comments and white space may change freely, the rest is frozen by tests/golden-graphics.mjs.

export const FAR_DINNER_SCENES = {
  // the galaxy in her cape turns, the engines on her back burn, and the stars go by
  ff_captain: {
    eyes: [0.427, 0.223, 0.577, 0.22, 0.04, 0.027],
    glow: '#ffae4a',
    at: [0, 0.08, 0.8],
    foil: 1,
    back: `
      o = vec3(.75, .8, 1.)*spark(s+vec2(t*.012, 0.), 13.)*1.2
        +vec3(.6, .4, 1.)*mots(s, 9., .03, .05, .05)*.9
        +mix(vec3(.5, .2, 1.), vec3(1., .5, .2), vn(s*3.+t*.1))*vn(vec2(s.x*5.-t*.15, s.y*7.))*.16;
      b *= .95+.06*sin(t*.6);
    `,
    sway: 1.2,
    her: `
      float go = gold(b), vi = clamp((min(b.r, b.b)-b.g)*2.6-.15, 0., 1.);
      float ice = clamp((b.b-b.r)*2.6-.5, 0., 1.)*smoothstep(.34, .44, u.y)*smoothstep(.56, .46, u.y);
      b += vec3(1., .82, .46)*go*(pow(.5+.5*sin((u.x*.8+u.y*.8)*12.-t*1.8+K.x*5.), 8.)*1.1+spark(u*vec2(.7, 1.), 22.)*1.5);
      vec2 d = (u-vec2(.80, .66))*vec2(.75, 1.);
      float w = atan(d.y, d.x)+length(d)*11.-t*.9;
      b += vec3(.75, .35, 1.)*vi*(.06+.55*pow(.5+.5*sin(w*2.), 4.))*smoothstep(.33, .45, u.y);
      b += vec3(1., .9, 1.)*spark(u*vec2(.7, 1.)+t*.01, 30.)*vi*1.4;
      b += vec3(.25, .65, 1.)*ice*(.2+.9*vn(vec2(u.x*30., u.y*22.-t*7.)));
      b += e*.3*(.65+.35*sin(t*1.8));
    `,
    near: `
      float m = spark(s+vec2(t*.05, 4.), 6.), n = mots(s+vec2(t*.03, 7.), 7., .05, .05, .06);
      float f = min(1., m*1.3+n*.9)*(1.-face);
      return vec4(mix(vec3(.72, .8, 1.), vec3(1., .86, .6), n), 1.)*f*.85;
    `,
  },
  // light runs down the tail of the comet, ice falls off it, and other comets pass
  ff_gown: {
    eyes: [0.303, 0.305, 0.467, 0.301, 0.043, 0.026],
    glow: '#7ff0ff',
    at: [0.03, 0.08, 0.8],
    foil: 2,
    back: `
      for (float i = 0.; i < 3.; i++) {
        float k = t*(.11+.03*i)+i*.37, n = floor(k);
        vec2 h = h2(vec2(n, i+3.)), d = s-vec2(h.x*1.1+.15, h.y*.5-.1)-vec2(-.9, .62)*(fract(k)*1.5-.3);
        float a = dot(d, vec2(.823, -.567)), c = dot(d, vec2(.567, .823));
        o += mix(vec3(.3, 1., .95), vec3(1.), exp(-a*9.))*exp(-c*c*16000.)*smoothstep(.30, 0., a)*step(0., a)*1.2;
      }
      o += vec3(.8, .95, 1.)*(spark(s, 12.)*1.1+flakes(s, 15., .06)*.4);
      b *= .96+.06*sin(t*.5);
    `,
    sway: 1.4,
    her: `
      float te = clamp((min(b.g, b.b)-b.r)*2.2-.1, 0., 1.), si = smoothstep(.34, .7, min(b.r, min(b.g, b.b)));
      float away = length((u-vec2(.40, .46))*vec2(.75, 1.));
      b += vec3(.25, 1., .92)*te*(.05+1.05*pow(.5+.5*sin(away*17.-t*2.4+vn(u*7.)*4.), 6.));
      b += (hue(u.x*1.3+u.y+K.x*.9-t*.06)-.35)*si*.24;
      b += vec3(1.)*spark(u*vec2(.7, 1.), 26.)*(si+te)*1.7;
      float st = exp(-dot((u-vec2(.367, .178))*vec2(.75, 1.), (u-vec2(.367, .178))*vec2(.75, 1.))*900.);
      b += vec3(1., .75, .35)*st*(.35+.3*sin(t*2.1));
      b += e*.3;
    `,
    near: `
      float m = flakes(s+vec2(t*.07, 3.), 6., .14), n = spark(s+vec2(t*.05, 6.), 7.);
      return vec4(mix(vec3(.80, .97, 1.), vec3(1.), m), 1.)*min(1., m+n*1.2)*(1.-face)*.85;
    `,
  },
  // her heart beats, and with each beat light runs through her
  ff_bot: {
    eyes: [0.3, 0.32, 0.526, 0.32, 0.059, 0.035],
    glow: '#ff6fb0',
    at: [0, 0.08, 0.8],
    foil: 2,
    back: `
      float be = pow(.5+.5*sin(t*3.4), 10.);
      o = vec3(1., .3, .65)*exp(-pow((length(s-vec2(.375, .55))-fract(t*.541)*.9)/.03, 2.))*(1.-fract(t*.541))*.22
        +vec3(.3, 1., .9)*mots(s, 10., .05, .05, .06)*1.1+vec3(1., .5, .8)*spark(s, 12.)*.9;
      b *= .93+.10*be;
    `,
    sway: 0.8,
    her: `
      float be = pow(.5+.5*sin(t*3.4), 10.), pi = clamp((min(b.r, b.b)-b.g)*2.6-.5, 0., 1.);
      float te = clamp((min(b.g, b.b)-b.r)*2.4-.2, 0., 1.), si = smoothstep(.36, .7, min(b.r, min(b.g, b.b)));
      vec2 d = (u-vec2(.405, .612))*vec2(.75, 1.);
      float l = length(d);
      b += vec3(1., .25, .6)*pi*smoothstep(.09, .04, l)*(.15+1.2*be);
      b += vec3(1., .2, .55)*exp(-l*l*120.)*be*.30;
      b += vec3(.2, 1., .9)*te*(.12+1.1*pow(.5+.5*sin(l*16.-t*3.4), 6.));
      b += vec3(1., .95, 1.)*si*pow(.5+.5*sin((u.x*.8+u.y*.7)*13.-t*1.5+K.x*5.), 10.)*.7;
      b += gold(b)*vec3(1., .8, .5)*spark(u*vec2(.7, 1.), 24.)*1.3;
      b += e*.25;
    `,
    near: `
      float m = mots(s+5., 5., .10, .07, .07), n = mots(s+9., 8., .16, .05, .06);
      float f = min(1., m*1.1+n)*(1.-face);
      return vec4(mix(vec3(1., .45, .75), vec3(.45, 1., .95), n), 1.)*f*.85;
    `,
  },
};
