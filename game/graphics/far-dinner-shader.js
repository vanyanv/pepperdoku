// What the cards of "Far From Dinner" that answer to a finger look like, for the graphics chip: one text for each, see fingerFragment in finger-shader.js.
// tools: functions of its own. warp: what bends the whole card. scene: everything on its front, from the back to the front.
// How things move is in far-dinner-floats.js, far-dinner-skies.js and far-dinner-wonders.js, which send uS, uS2, uP and uQ.

/** Nothing has any weight: nine pieces of food before and behind the frame, and her. uP: [x, y, how far before the card, turn], uQ: [which picture, size]. uS: her place and turn. */
export const FLOAT = {
  tools: `uniform vec4 uP[9];
uniform vec4 uQ[9];
vec4 thing(int i, float lod, vec2 off) {
  vec4 a = uP[i], b = uQ[i];
  vec2 q = turned(hit(a.z) - a.xy - off, a.w) / b.y, u = vec2(q.x + .5, .5 - q.y);
  if (abs(u.x - .5) > .49 || abs(u.y - .5) > .49)
    return vec4(0.);
  u = (vec2(mod(b.x, 3.), floor(b.x / 3.)) + u) / 3.;
  return lod > 0. ? textureLod(tX, u, lod)
                  : textureGrad(tX, u, gx * vec2(1., 1.4) / b.y / 3., gy * vec2(1., 1.4) / b.y / 3.);
}
void put(inout vec4 col, int i) {
  vec4 t = thing(i, 0., vec2(0.));
  if (t.a < .003)
    return;
  vec3 f = t.rgb / t.a;
  f *= .92 + .4 * near + .1 * uP[i].z;
  f += f * smoothstep(.6, .95, L(f)) * room(uM * reflect(rd, vec3(0., 0., 1.)), .12) * .3;
  over(col, vec4(soft(f) * t.a, t.a));
}`,
  scene: `  {
    vec2 us = .5 + (uv(hit(uSky.x) + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c *= 1. + near * .5;
    c += uInk * .10 * exp(-dot(p - vec2(0., .2), p - vec2(0., .2)) * 4.);
    c += uInk2 * dust(hit(-.25), 8., .02, 3) * .5;
    c *= inFrame(p);
  }
  vec4 B = vec4(c, 1.);
  for (int i = 0; i < 9; i++)
    if (uP[i].z < 0.) {
      B.rgb *= 1. - .25 * thing(i, 4.5, vec2(-.02, -.03)).a;
      put(B, i);
    }
  col = mix(col, vec4(sat(B.rgb), 1.), w);
  frame(col, p, uInk * .25);
  for (int i = 0; i < 9; i++)
    if (uP[i].z >= 0.)
      col.rgb *= 1. - .45 * edge * thing(i, 4.5, vec2(-.03, -.045)).a;
  words(col, .012);
  for (int i = 0; i < 9; i++)
    if (uP[i].z >= 0. && uP[i].z < .12)
      put(col, i);
  { /* she herself has no weight either */
    vec2 q = turned(hit(.13) - uS.xy, uS.z) / uHer.z, u = vec2(q.x + .5, .5 - q.y / 1.4);
    vec2 d = u - vec2(.5, .5);
    u.x += .02 * sin(uT * 1.3 + u.y * 4.) * dot(d, d) * 3.;
    u.y += .012 * sin(uT * 1.1 + u.x * 5.) * dot(d, d) * 3.;
    col.rgb *= 1. - .4 * edge * textureLod(tHer, u + vec2(.03, -.03), 4.5).a * in1(u + vec2(.03, -.03));
    vec4 h = T(tHer, u, 1. / uHer.z) * in1(u);
    if (h.a > .003) {
      vec3 f = h.rgb / h.a;
      f *= .95 + .35 * near;
      over(col, vec4(soft(f) * h.a, h.a));
    }
  }
  for (int i = 0; i < 9; i++)
    if (uP[i].z >= .12)
      put(col, i);`,
};

/** A planet that turns, lit by a sun at uS. Where it is night, the lights of the towns are on. uS2.x: how far it has turned. */
export const PLANET = {
  tools: `const vec2 PC = vec2(-.0155, -.172);
const float PR = .432;
vec2 globe(vec3 n) {
  return vec2(atan(n.x, n.z) / 3.14159 + uS2.x, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159);
}`,
  scene: `  vec3 S = uS.xyz;
  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    float il = L(c);
    c = c * (.55 + .75 * exp(-dot(q * .7 - S.xy, q * .7 - S.xy) * 1.6));
    c += uInk2 * (dust(q, 9., .0, 3) * .8 + dust(hit(-.5), 6., .0, 91));
  }
  vec2 sp = hit(-.25);
  float sd = length(sp - S.xy * vec2(1.15, 1.1));
  c += vec3(1., .82, .5) * (exp(-sd * sd * 420.) * 3. + .10 / (sd * sd * 26. + .16) * .55 + exp(-sd * 7.) * .5) *
       smoothstep(-.35, .1, S.z + .3);
  vec2 q = hit(.03) - PC;
  float r = length(q) / PR;
  vec3 ld = normalize(vec3(S.xy - PC, S.z));
  float halo = exp(-max(0., r - 1.) * 13.) * step(1., r);
  c += vec3(.25, .85, .95) * halo *
       (.12 +
        .9 * pow(sat(dot(normalize(vec3(q, .0) + 1e-4), normalize(ld.xy + 1e-4).xyx * vec3(1, 1, 0)) * .5 + .5),
                 2.)) *
       .75;
  if (r < 1.) {
    vec3 n0 = vec3(q / PR, sqrt(1. - r * r)), n = n0;
    n = transpose(mat3(1, 0, 0, 0, .995, -.1, 0, .1, .995)) * (transpose(uM) * n0 * vec3(1) + 0. * n0);
    vec2 g = globe(n);
    float k = 1.1 / max(n0.z, .25);
    vec2 dx = gx * 1.0 * k * .78, dy = gy * 1.4 * k * .78;
    vec3 m = textureGrad(tX, g, dx, dy).rgb;
    float lm = L(m), e = .0022;
    vec2 b =
        vec2(L(textureLod(tX, g + vec2(e, 0.), 1.8).rgb) - L(textureLod(tX, g - vec2(e, 0.), 1.8).rgb),
             L(textureLod(tX, g + vec2(0., e * 2.), 1.8).rgb) - L(textureLod(tX, g - vec2(0., e * 2.), 1.8).rgb));
    float land = smoothstep(.0, .10, m.r - m.b * .86), ice = smoothstep(.5, .8, min(m.r, m.b));
    vec3 nb = normalize(n0 + vec3(-b.x, b.y, 0.) * (1.0 * land + .06) * 1.3);
    float day = smoothstep(-.12, .34, dot(n0, ld)), lit = sat(dot(nb, ld) * 1.15 + .08);
    /* clouds, and the shadow they throw */
    vec2 cu = vec2(g.x * 6. + uT * .02, g.y * 7.);
    float cw = fbm(cu * 2.2 + fbm(cu * 1.3) * 2.2), cl = smoothstep(.55, .8, cw),
          cs = smoothstep(.55, .8, fbm((cu + ld.xy * .07) * 2.2 + fbm(cu * 1.3) * 2.2));
    vec3 s = m * m * 1.5 + m * .35;
    s *= lit * 1.45 * (1. - .5 * cs * (1. - cl));
    vec3 h = normalize(ld + V);
    s += vec3(1., .9, .7) * (pow(sat(dot(nb, h)), 60.) * .75 + pow(sat(dot(nb, h)), 9.) * .16) * (1. - land * .8) *
         day;
    s = mix(s, vec3(1., .98, .95) * (.12 + lit * 1.15), cl * .88 * smoothstep(-.1, .25, dot(n0, ld)));
    float term = exp(-pow((dot(n0, ld) - .05) / .13, 2.));
    s += vec3(1., .36, .10) * term * .20;
    /* at night somebody is home */
    vec2 ci = g * vec2(150., 170.);
    vec2 cf = fract(ci) - .5;
    vec2 hr = hash(ivec2(floor(ci)));
    float town = smoothstep(.47, .72, vn(g * vec2(17., 19.) + 4.));
    float li = step(.52, hr.x) * town * land * (1. - ice) * smoothstep(.42, .05, length(cf - (hr - .5) * .5)) *
               (.65 + .35 * sin(uT * (1. + hr.y * 3.) + hr.x * 30.));
    s += vec3(1., .72, .30) * (li * 2.1 + town * land * .13) * (1. - smoothstep(-.02, .2, dot(n0, ld))) *
         (1. - cl * .8);
    s += m * vec3(.10, .17, .28) * .5 * (1. - day);
    float fr = pow(1. - n0.z, 2.6);
    s += vec3(.28, .85, 1.) * fr * (.10 + 1.15 * day);
    float ao = textureLod(tHer, uv(hit(.05) + vec2(.01, .02)), 4.5).a;
    s *= 1. - .55 * ao;
    c = mix(c, soft(s), smoothstep(1., 1. - 3. * aa / PR, r));
  }
  col = mix(col, vec4(sat(c), 1.), edge);
  {
    vec2 hu = herUV(hit(.07));
    hu.y += .004 * sin(uT * 1.2) * smoothstep(.4, .1, hu.y);
    vec4 h = T(tHer, hu, 1.) * in1(hu);
    if (h.a > .003) {
      vec3 f = h.rgb / h.a;
      vec2 e = vec2(.004, 0.);
      float gxx = textureLod(tHer, hu + e.xy, 3.).a - textureLod(tHer, hu - e.xy, 3.).a,
            gyy = textureLod(tHer, hu + e.yx, 3.).a - textureLod(tHer, hu - e.yx, 3.).a;
      vec2 pp = hit(.07);
      vec3 l2 = normalize(vec3(S.xy - pp, S.z + .12));
      vec3 nn = normalize(vec3((pp - vec2(0., .05)) * 1.5, .5));
      float d = sat(dot(nn, l2) * .75 + .25), rim = sat(dot(vec2(-gxx, gyy), normalize(S.xy - pp + 1e-4)) * 2.2);
      float sh = smoothstep(.0, .08, L(f) - .0);
      float ey = smoothstep(.18, .4, min(f.r, f.g) - f.b) * smoothstep(.4, .7, f.g) * step(hu.y, .33);
      f = f * mix(vec3(.16, .22, .38), vec3(1.5, 1.32, 1.08), d) +
          vec3(1., .74, .42) * rim * .95 * sh * smoothstep(1.04, 1.14, length(pp - PC) / PR) +
          vec3(.2, .7, .8) * .05 * (1. - d);
      f = mix(f, h.rgb / h.a * 1.35, ey * .85);
      over(col,
           vec4(soft(f) * h.a * max(edge, smoothstep(.5, .3, hu.y)), h.a * max(edge, smoothstep(.5, .3, hu.y))));
    }
  }
  {
    float b = smoothstep(-.30, -.62, p.y) * edge;
    col.rgb *= 1. - .55 * b;
  }
  words(col, .10);`,
};

/** A black hole behind her, and one under the finger (uS: place and size) that bends the whole card. */
export const HOLE = {
  tools: `vec3 fire(float x) {
  x = min(x, 1.5);
  return vec3(1., .36, .07) * x * .85 + vec3(.9, .75, .45) * x * x * x * .42;
}
/* what one sees of a hole of this size: its shadow, the ring of light around it, the disc that is bent over it. a:
 * how much it covers */
vec4 hole(vec2 d, float R, float tilt) {
  d = turned(d, tilt);
  float r = length(d) / R, an = atan(d.y, d.x);
  float dark = smoothstep(1.02, .95, r);
  vec3 c = vec3(0.);
  c += vec3(1., .82, .55) * exp(-pow((r - 1.05) / .035, 2.)) * 1.5;
  float tw = an - uT * .9 / (.4 + r), n = pow(fbm(vec2(cos(tw), sin(tw)) * 1.7 + vec2(r * 9., r * 5.)), 1.5) * 2.1;
  float side = 1. + .55 * cos(an + .3);
  c += fire(smoothstep(1.04, 1.16, r) * pow(smoothstep(2.1, 1.1, r), 1.6) * n * side) * .9;
  vec2 q = vec2(d.x, d.y * 6.5 + .25 * R) / R;
  float e = length(q), a2 = atan(q.y, q.x) - uT * 1.5 / (.3 + e * .5);
  float n2 = pow(fbm(vec2(cos(a2), sin(a2)) * 1.5 + vec2(e * 6.5, e * 3.)), 1.5) * 2.3;
  float band = smoothstep(1.25, 1.7, e) * pow(smoothstep(4.3, 1.6, e), 1.5) * n2 * (1. - .72 * cos(an + 2.9));
  c += fire(band);
  return vec4(c, max(dark, sat(band * 1.2)));
}`,
  warp: `  vec2 p0 = hit(0.), d = p0 - uS.xy;
  float R = uS.z;
  if (R > .002) {
    float r2 = dot(d, d), k = R * R * 2.3 / (r2 + R * R * .02);
    k *= exp(-r2 * 2.2);
    vec2 np = p0 - d * min(k, 2.6);
    ro.xy += np - p0;
    vec4 H = hole(d, R, -.32);
    wa = sat(H.a + L(H.rgb) * 1.2);
    W = soft(H.rgb * min(1., R * 40.)) / max(wa, .001) * wa;
    W = sat(W);
    wa *= min(1., R * 40.);
  }`,
  scene: `  {
    const vec2 C = vec2(0., .225);
    vec2 q = hit(-.34), d = q - C;
    float R = .265 * (1. + .012 * sin(uT * 1.1)), r2 = dot(d, d);
    vec2 b = q - d * min(R * R * 1.9 / (r2 + .001), 3.);
    b = C + turned(b - C, .22 * exp(-r2 * 9.) * sin(uT * .2) + uT * .0);
    vec2 us = .5 + (uv(b + uSky.zw) - .5) / uSky.y;
    us.x += uT * .003;
    c = textureGrad(tSky, us, clamp(gx * 1.6, -.01, .01), clamp(gy * 1.6, -.01, .01)).rgb;
    c = c * .55 + c * c * .35;
    c *= 1. + near * .4;
    vec4 H = hole(d, R, .20);
    c = c * (1. - H.a) + H.rgb;
    c += uInk * .16 * exp(-r2 * 9.);
    c += uInk2 * dust(hit(-.2), 8., .03, 7) * .7;
    c *= inFrame(p);
  }
  col = mix(col, vec4(soft(c), 1.), w);
  float pulse = .5 + .5 * sin(uT * 1.3);
  frame(col, p, uInk * (.35 + .2 * pulse));
  {
    vec2 u = uv(p);
    vec3 f = T(tFrame, u, 1.).rgb;
    float v = smoothstep(.16, .45, f.r - f.b);
    col.rgb += uInk * v * in1(u) * (.12 + .45 * pow(vn(vec2(u.x * 9., u.y * 13. - uT * .7)), 2.));
  }
  {
    vec2 u = herUV(hit(uHer.w));
    col.rgb *= 1. - .45 * edge * textureLod(tHer, u + vec2(.02, -.02), 4.5).a * in1(u);
    vec4 h = T(tHer, u, 1. / uHer.z) * in1(u);
    h *= smoothstep(.995, .90, u.y + (vn(u * 14.) - .5) * .02);
    if (h.a > .003) {
      vec3 f = h.rgb / h.a;
      float l = L(f), ember = smoothstep(.10, .4, f.r - f.b);
      f += uInk * ember * (.10 + .5 * pow(vn(vec2(u.x * 7., u.y * 9. + uT * .9)), 2.));
      f *= .95 + .3 * near;
      float ey =
          smoothstep(.22, .42, min(f.r, f.g) - f.b) * smoothstep(.55, .8, f.g) * step(u.y, .3) * step(.16, u.y);
      f += vec3(.7, .9, .1) * ey * .25 * pulse;
      over(col, vec4(soft(f) * h.a, h.a));
    }
  }
  words(col, .012);
  col.rgb +=
      uInk2 * dust(hit(.24), 5., .06, 201) * .8 * smoothstep(.62, .5, abs(p.x)) * smoothstep(.85, .7, abs(p.y));`,
};

/** Nine drops of milk that run together (uP: place and size). */
export const MILK = {
  tools: `uniform vec4 uP[9];
float milk(vec2 q) {
  float f = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 d = q - uP[i].xy;
    float r = uP[i].z;
    f += r * r / (dot(d, d) + r * r * .06);
  }
  return f;
}`,
  scene: `  {
    vec2 us = .5 + (uv(hit(uSky.x) + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c *= .92 + near * .4;
    c *= inFrame(p);
  }
  col = mix(col, vec4(c, 1.), w);
  frame(col, p, uInk2 * .25);
  words(col, .012);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      putPepper(col, h, f);
    }
  }
  {
    vec2 q = hit(.20);
    float e = .004;
    q += .0035 * vec2(sin(uT * 3. + q.y * 22.), cos(uT * 2.6 + q.x * 20.));
    float f = milk(q);
    col.rgb *= 1. - .40 * edge * smoothstep(.55, 1.5, milk(q + vec2(-.035, .055)));
    float m = smoothstep(1., 1. + aa * 38., f);
    if (m > .001) {
      vec2 g = vec2(milk(q + vec2(e, 0.)) - milk(q - vec2(e, 0.)), milk(q + vec2(0., e)) - milk(q - vec2(0., e))) /
               (2. * e);
      float gl = length(g) + 1e-4;
      float rho = sqrt(sat((1. / max(f, 1.) - .06) / .94)), t = 1. - rho, nz = sqrt(sat(1. - rho * rho)) + .02;
      vec3 n = normalize(vec3(-g / gl * (1. - t), nz));
      vec3 Rr = uM * reflect(rd, n);
      float dif = sat(dot(n, normalize(Lk + vec3(-.2, .5, .2))) * .55 + .45);
      vec3 s = mix(vec3(.60, .66, .80), vec3(1., .985, .95), dif);
      s = mix(s, vec3(1., .90, .78), .35 * sat(n.x));
      s = mix(s, vec3(.72, .90, .92), .30 * sat(-n.x));
      vec2 ru = uv(q * .4 + n.xy * .45 + vec2(0., .1));
      s = mix(s, textureLod(tSky, ru, 3.).rgb * 1.3 + .1, .34 * pow(1. - nz, 2.));
      s += vec3(1.) * (pow(sat(dot(reflect(-Lk, n), V)), 40.) * .8);
      s *= 1. - .28 * smoothstep(.35, 0., nz);
      over(col, vec4(sat(s) * m, m));
    }
  }`,
};

/** A fish made of light. uS: its place, which way it looks, how scared it is; uS2.y: its size. */
export const HOLO = {
  tools: `vec3 fish(vec2 q, float z) {
  q = (hit(z) - uS.xy);
  float fl = uS.z;
  q.x /= max(abs(fl), .06) * sign(fl + .0001);
  q /= uS2.y;
  float tail = sat(q.x + .25);
  q.y += .05 * tail * tail * sin(uT * 7. + q.x * 5.) * (1. + uS.w * 2.);
  q.x += .012 * sin(uT * 7. + 1.) * tail;
  float gl = step(.94, hash(ivec2(int(floor(q.y * 46.)), int(floor(uT * 14.)))).x) * (.02 + .10 * uS.w);
  q.x += gl * sin(uT * 90. + q.y * 50.);
  vec2 u = vec2(q.x + .5, .5 - q.y * 1.7778);
  if (in1(u) < .5)
    return vec3(0.);
  return textureLod(tX, u, .6).rgb;
}`,
  scene: `  float on = .86 + .14 * sin(uT * 31.) * sin(uT * 7.3);
  vec3 beam = vec3(.10, .85, 1.);
  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c = c * (.80 + .25 * on + near * .3);
    vec2 d = hit(-.2) - uS.xy;
    c += beam * .20 * exp(-dot(d, d) * 7.) * on + uInk2 * dust(hit(-.2), 9., .05, 11) * .6 * exp(-abs(q.x) * 5.);
    c *= inFrame(p);
  }
  col = mix(col, vec4(sat(c), 1.), w);
  frame(col, p, beam * .35 * on);
  words(col, .012);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      f += beam * .20 * on * smoothstep(.5, .0, length(hp - uS.xy)) * (.3 + L(f) * 2.);
      putPepper(col, h, f);
    }
  }
  { /* slices of light, one behind the other, so that it has a body */
    vec3 h = vec3(0.);
    for (int i = 0; i < 6; i++) {
      float z = .10 + float(i) * .016;
      h += fish(vec2(0.), z) * (i == 3 ? .55 : .16);
    }
    vec2 q = hit(.15);
    float scan = .70 + .30 * sin((q.y - uT * .05) * 560.);
    float band = exp(-pow(fract(q.y * .8 - uT * .22) - .5, 2.) * 240.);
    h = h * h * .9 + h * 1.15;
    h *= scan * on * (1. + band * 1.6);
    float touch = uFinger.z * exp(-dot(q - uFinger.xy, q - uFinger.xy) * 90.);
    h += vec3(.9, .3, .8) * touch * .35 * hash(ivec2(floor(q * 190.) + floor(uT * 20.))).x;
    col.rgb = 1. - (1. - min(col.rgb, 1.)) * (1. - sat(h * vec3(.75, 1.05, 1.1)));
    col.a = max(col.a, sat(L(h) * 1.4));
  }`,
};

/** Stars that fly past. uS: how far she has come, how fast she is, where they come from. */
export const WARP = {
  tools: `vec3 deep(vec2 q, float k) {
  float t = fract(k);
  vec3 a = textureLod(tSky, vec2(.5, .5) + q * vec2(1., -.714) * exp2(-t * 1.6) * .8, t * .0 + .5).rgb,
       b = textureLod(tSky, vec2(.5, .5) + q * vec2(1., -.714) * exp2(-t * 1.6 + 1.6) * .8, 1.).rgb;
  float s = smoothstep(0., 1., t);
  return mix(a, b, 1. - s);
}
float streaks(vec2 q, float n, float seed) {
  float r = length(q) + 1e-4, a = atan(q.y, q.x) / 6.28318 * n;
  float i = floor(a), f = fract(a) - .5;
  vec2 h = hash(ivec2(int(i), int(seed)));
  float d = .16 / r + uS.x * (1.6 + h.y * 1.2) + h.x * 9.;
  float l = fract(d * .5);
  float len = mix(.05, .62, uS.y);
  float w = smoothstep(.5, .0, abs(f) / (.18 + .5 * h.y) * .5 * (1. + r));
  return step(.45, h.y) * smoothstep(len, .0, l) * smoothstep(0., .02, l) * w * smoothstep(.03, .30, r);
}`,
  scene: `  vec2 C = uS.zw;
  {
    vec2 q = hit(uSky.x) * .72 - C;
    c = vec3(0.);
    float bl = .02 + .16 * uS.y;
    for (int i = 0; i < 6; i++) {
      float k = 1. - bl * float(i) / 5.;
      vec3 s = deep(q * k, -uS.x * .35);
      c += s * (i < 2 ? vec3(1.3, .9, .8) : i < 4 ? vec3(.9, 1.2, .9) : vec3(.8, .9, 1.3));
    }
    c /= 6.;
    c = c * c * 1.15 + c * .25;
    c *= .85 - .10 * uS.y;
    float r = length(q);
    float s1 = streaks(q, 90., 1.), s2 = streaks(q, 46., 7.);
    c += (vec3(.75, .9, 1.) * s1 + mix(uInk, uInk2, .5 + .5 * sin(atan(q.y, q.x) * 3.)) * s2 * 1.2) *
         (.6 + .8 * uS.y);
    c += vec3(1., .96, .9) * (exp(-r * r * (90. - 50. * uS.y)) * (.7 + .5 * uS.y) + exp(-r * 9.) * .22 * uS.y);
    c *= inFrame(p);
  }
  col = mix(col, vec4(sat(c), 1.), w);
  frame(col, p, mix(uInk, uInk2, .4) * (.25 + .35 * uS.y));
  {
    vec2 u = uv(p);
    vec3 f = T(tFrame, u, 1.).rgb;
    float v = smoothstep(.30, .62, f.r - f.b) * smoothstep(.35, .47, abs(p.x));
    col.rgb += vec3(1., .45, .1) * v * in1(u) * (.05 + .8 * uS.y * (.7 + .3 * sin(uT * 40.)));
  }
  words(col, .012);
  {
    vec2 hp = hit(uHer.w) + .004 * uS.y * vec2(sin(uT * 83.), cos(uT * 71.)), u = herUV(hp);
    u.x += .006 * uS.y * sin(uT * 50. + u.y * 40.) * smoothstep(.5, .0, u.y);
    col.rgb *= 1. - .42 * edge * textureLod(tHer, u + vec2(.025, -.028), 4.5).a * in1(u);
    vec4 h = T(tHer, u, 1. / uHer.z) * in1(u);
    /* the fire of her engines gets longer */ vec4 g =
        textureLod(tHer, vec2(u.x, u.y + .05 * uS.y * vn(vec2(u.x * 30., uT * 20.))), 1.) * in1(u);
    float fire = smoothstep(.5, .9, max(g.r, g.b)) * smoothstep(.55, .3, u.y) * smoothstep(.15, .3, abs(u.x - .5));
    if (h.a > .003) {
      vec3 f = h.rgb / h.a;
      f *= .95 + .3 * near + .25 * uS.y * smoothstep(.1, .6, L(f));
      over(col, vec4(soft(f) * h.a, h.a));
    }
    col.rgb += g.rgb * fire * (.25 + .9 * uS.y);
  }
  {
    vec2 q = hit(.25) - C;
    col.rgb += vec3(.8, .92, 1.) * streaks(q * .8, 24., 19.) * .45 * uS.y * smoothstep(.25, .5, length(q)) * edge;
  }`,
};

/** Six planets that go around her. uP: place and size, uQ: [which one, how far it has turned, how far out]. */
export const ORBIT = {
  tools: `uniform vec4 uP[6];
uniform vec4 uQ[6];
const vec3 ON = vec3(.13, .935, .33);
void ball(inout vec4 col, int i) {
  vec3 C = uP[i].xyz, o = ro - C;
  float R = uP[i].w, b = dot(o, rd), q = dot(o, o) - R * R, D = b * b - q;
  float kind = uQ[i].x;
  vec3 ld = normalize(vec3(0., -.02, .10) - C);
  bool ring = kind < .5;
  vec4 rg = vec4(0.);
  float rt = 1e3;
  if (ring) {
    vec3 rn = normalize(vec3(.35, .85, .38));
    rt = -dot(o, rn) / dot(rd, rn);
    float rr = length(o + rd * rt) / R;
    float a = smoothstep(1.35, 1.42, rr) * smoothstep(2.15, 2.05, rr) * (.55 + .45 * sin(rr * 34.)) *
              (.6 + .4 * sin(rr * 71.));
    rg = vec4(vec3(1., .80, .52) * (.5 + .6 * sat(dot(ld, rn) * .5 + .6)) * a, a * .92);
  }
  float d = sqrt(max(0., dot(o, o) - b * b)), cov = sat((R - d) / uView.x / 1.1 + .5);
  float s = -b - sqrt(max(D, 0.));
  if (ring && rt > s)
    over(col, rg * (1. - cov * 0.));
  if (cov > 0.) {
    vec3 n = normalize(o + rd * s);
    float u = atan(n.x, n.z) / 6.28318 + uQ[i].y,
          v = (kind + .05 + .90 * (.5 - asin(clamp(n.y, -1., 1.)) / 3.14159)) / 6.;
    u = abs(fract(u) * 2. - 1.);
    vec3 m = textureLod(tX, vec2(u, v), 1.6).rgb;
    float l = dot(n, ld);
    vec3 k = m * (.06 + 1.45 * smoothstep(-.15, .9, l) * vec3(1., .90, .74)) +
             m * sat(dot(n, Lk)) * (.34 + .5 * uLamp) +
             vec3(.35, .6, 1.) * pow(1. - sat(dot(n, V)), 3.) * (.12 + .6 * sat(l + .3));
    k += vec3(1., .9, .7) * pow(sat(dot(reflect(-ld, n), V)), 30.) * (kind > 4.5 ? .6 : .18);
    if (ring && rt < s) {
    }
    over(col, vec4(soft(k) * cov, cov));
  }
  if (ring && rt <= s)
    over(col, rg);
}`,
  scene: `  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c *= .72 + near * .4;
    c += uInk * .30 * exp(-dot(p - vec2(0., .04), p - vec2(0., .04)) * 7.);
    c += uInk * dust(hit(-.2), 8., .03, 5) * .6;
  }
  /* their tracks: thin gold, in one plane */
  float pt = -dot(ro - vec3(0., -.02, .10), ON) / dot(rd, ON);
  vec3 P = ro + rd * pt;
  float pr = length(P - vec3(0., -.02, .10)), fw = fwidth(pr) + 1e-5;
  float line = 0.;
  for (int i = 0; i < 6; i++)
    line += smoothstep(1.4, .3, abs(pr - uQ[i].z) / fw);
  vec3 gold = vec3(1., .80, .42) * line * .55;
  bool far = P.z < .10;
  if (far)
    c += gold;
  vec4 B = vec4(c, 1.);
  for (int i = 0; i < 6; i++)
    if (uP[i].z < 0.)
      ball(B, i);
  B.rgb *= 1. - .6 * textureLod(tFrame, uv(p + vec2(.018, .030)), 4.5).a;
  col = mix(col, vec4(sat(B.rgb), 1.), w);
  frame(col, p, uInk * .45);
  words(col, .012);
  for (int i = 0; i < 6; i++)
    if (uP[i].z >= 0. && uP[i].z < .10)
      ball(col, i);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      f += vec3(1., .6, .2) * smoothstep(.15, .6, L(f)) * (.12 + .12 * sin(uT * 1.2));
      putPepper(col, h, f);
    }
  }
  if (!far)
    col.rgb += gold * .8 * edge;
  for (int i = 0; i < 6; i++)
    if (uP[i].z >= .10)
      ball(col, i);`,
};

/** Hundreds of buttons. tX says which of them are lit. */
export const PANEL = {
  scene: `  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    vec3 m = T(tSky, us, 1. / uSky.y).rgb;
    vec2 cell = floor(us * vec2(13., 34.));
    float h = hash(ivec2(cell)).x;
    vec3 on3 = textureLod(tX, us, 0.).rgb;
    float on = sat(on3.r * 1.25 - .1 * h) * (.86 + .14 * sin(uT * (9. + 20. * h) + h * 40.));
    float glow = textureLod(tX, us, 3.).r;
    float l = max(m.r, max(m.g, m.b)) - min(m.r, min(m.g, m.b));
    c = m * mix(.13, .26, 1. - l) + m * on * 1.35 + m * m * on * .9;
    vec3 b = textureLod(tSky, us, 4.2).rgb * .55 + textureLod(tSky, us, 5.6).rgb * .6;
    c += b * glow * .75;
    c *= 1. + near * .25;
    c *= inFrame(p);
  }
  vec3 all = textureLod(tX, vec2(.5), 8.).rgb;
  col = mix(col, vec4(soft(c), 1.), w);
  frame(col, p, vec3(.9, .5, .5) * (.1 + .8 * all.r));
  {
    vec2 u = uv(p);
    vec3 f = T(tFrame, u, 1.).rgb;
    float sa = max(f.r, max(f.g, f.b)) - min(f.r, min(f.g, f.b));
    float k = smoothstep(.45, .7, sa) * step(.36, max(abs(p.x) * .84, p.y * .70));
    float ph = step(.5, fract(uT * 1.4 + (p.y + abs(p.x)) * 3.));
    col.rgb += f * k * in1(u) * ph * .8;
  }
  words(col, .012);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      vec3 lw = textureLod(tX, uv(hp) + vec2(-.16, 0.), 4.5).rgb,
           rw = textureLod(tX, uv(hp) + vec2(.16, 0.), 4.5).rgb;
      float lum = smoothstep(.06, .5, L(f));
      f *= .72 + .75 * (lw.r + rw.r) * .9;
      f += vec3(1., .25, .25) * lw.r * lum * .35 + vec3(.15, .9, .9) * rw.r * lum * .35;
      putPepper(col, h, f);
    }
  }`,
};

/** Nine stars to join (uP: place, how bright). uS: how far the fish is there, how many stars are lit, where it swims; uS2: which way it looks, how it leans. */
export const DOTS = {
  tools: `uniform vec4 uP[9];
float seg(vec2 q, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(q - a - d * sat(dot(q - a, d) / dot(d, d)));
}
float join(vec2 q, int i, int j) {
  float on = min(uP[i].z, uP[j].z);
  if (on < .01)
    return 0.;
  vec2 a = uP[i].xy, b = uP[i].xy + (uP[j].xy - uP[i].xy) * smoothstep(0., 1., on);
  float d = seg(q, a, b);
  return (exp(-d * 520.) * 1.1 + exp(-d * 70.) * .22) * (.8 + .2 * sin(uT * 3. + q.x * 40.));
}`,
  scene: `  {
    vec2 q0 = hit(uSky.x), us = .5 + (uv(q0 + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c = c * .92 + c * near * .5;
    float tw = vn(us * vec2(260., 360.) + uT * .8);
    c += c * c * smoothstep(.5, 1., tw) * 1.5 * smoothstep(.12, .4, L(c));
  }
  vec2 q = hit(-.22);
  float done = uS.x;
  vec3 st = vec3(0.);
  st += vec3(.55, .75, 1.) *
        (join(q, 0, 1) + join(q, 1, 2) + join(q, 2, 3) + join(q, 3, 4) + join(q, 4, 5) + join(q, 5, 6) +
         join(q, 6, 3) + join(q, 3, 7) + join(q, 7, 8) + join(q, 8, 0)) *
        (1. - .9 * done);
  for (int i = 0; i < 9; i++) {
    vec2 d = q - uP[i].xy;
    float r = length(d), on = uP[i].z, tw = .6 + .4 * sin(uT * (2. + float(i) * .37) + float(i) * 2.);
    float k = mix(.5 + .5 * tw, 1.5, on) * (1. - .8 * done);
    st += (vec3(1., .95, .8) * exp(-r * r * 9000.) * 1.6 +
           mix(vec3(.5, .7, 1.), vec3(1., .85, .5), on) *
               (exp(-r * 46.) * .55 + .5 * exp(-abs(d.x) * 420.) * exp(-abs(d.y) * 36.) +
                .5 * exp(-abs(d.y) * 420.) * exp(-abs(d.x) * 36.))) *
          k;
  }
  c += st;
  if (done > .005) {
    vec2 f = (hit(-.10) - uS.zw);
    float fl = uS2.x;
    f.x /= max(abs(fl), .08) * sign(fl + .0001);
    f = turned(f, uS2.y);
    float tail = sat(f.x + .2);
    f.y += .10 * tail * tail * sin(uT * 3.2 - f.x * 7.);
    float fs = mix(.86, .72, smoothstep(0., 1., uS2.z));
    vec2 fu = vec2(f.x / fs + .5, .5 - f.y / fs * 1.7778);
    if (in1(fu) > .5) {
      vec3 m = textureLod(tX, fu, .8).rgb, g = textureLod(tX, fu, 4.).rgb;
      c += (m * m * 1.5 + m * .7 + g * .8) * done *
           mix(vec3(1.), vec3(1., .9, .65), .25 + .25 * sin(uT + fu.x * 6.));
    }
    c += uInk2 * dust(hit(-.10), 11., -.03, 61) * done * .9 * exp(-dot(hit(-.1) - uS.zw, hit(-.1) - uS.zw) * 9.);
  }
  /* and all of it again in the lake */
  col = mix(col, vec4(soft(c), 1.), edge);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      f += vec3(.4, .6, 1.) * smoothstep(.05, .4, L(f)) * (.08 + .30 * done + .10 * uS.y) * smoothstep(.8, .2, u.y);
      putPepper(col, h, f);
    }
  }
  {
    float q2 = smoothstep(-.36, -.62, p.y) * edge;
    col.rgb *= 1. - .5 * q2;
  }
  words(col, .10);`,
};

/** The ground of the moon, a plane that goes up and back: where it begins, how steep it is, how long. In card widths */
export const MOON_GROUND = { low: -0.78, front: 0.1, up: 0.44, back: -0.898, long: 1.15 };

/** The ground of the moon, with prints in it. tX: its heights. GO is where the ground begins, GU goes up along it, see MOON_GROUND. */
export const DUST = {
  tools: `const vec3 GO = vec3(0., ${MOON_GROUND.low}, ${MOON_GROUND.front}), GU = vec3(0., ${MOON_GROUND.up}, ${MOON_GROUND.back});
float H(vec2 g) {
  return textureLod(tX, vec2(g.x + .5, 1. - g.y / ${MOON_GROUND.long}), 0.).r;
}`,
  scene: `  {
    vec2 us = .5 + (uv(hit(uSky.x) + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c *= 1.05 + near * .3;
  }
  vec3 gn = normalize(cross(vec3(1., 0., 0.), GU));
  gn *= sign(gn.z + gn.y);
  float gt = -dot(ro - GO, gn) / dot(rd, gn);
  vec3 P = ro + rd * gt;
  vec2 g = vec2(P.x, dot(P - GO, GU));
  vec2 dgx = dFdx(g), dgy = dFdy(g);
  float cover =
      smoothstep(1.13, 1.0499999999999998, g.y + .035 * vn(vec2(g.x * 5., 2.)) + .02 * vn(vec2(g.x * 17., 5.)));
  if (cover > .001 && g.y > -.1) {
    vec2 tu = vec2(g.x * 1.3 + .5, g.y * 1.0);
    vec3 m = textureGrad(tFrame, tu, dgx * 1.3, dgy).rgb;
    float e = .0042, h = H(g);
    float ml = L(m), mx = L(textureGrad(tFrame, tu + vec2(.0022, 0.), dgx * 1.3, dgy).rgb) - ml,
          my = L(textureGrad(tFrame, tu + vec2(0., .0022), dgx * 1.3, dgy).rgb) - ml;
    float hills = vn(g * vec2(4., 7.)) * .5 + vn(g * vec2(9., 13.) + 4.) * .25;
    float hx = (H(g + vec2(e, 0.)) - H(g - vec2(e, 0.))), hy = (H(g + vec2(0., e)) - H(g - vec2(0., e)));
    float ex = .03, hlx = (vn((g + vec2(ex, 0.)) * vec2(4., 7.)) - vn(g * vec2(4., 7.))),
          hly = (vn((g + vec2(0., ex)) * vec2(4., 7.)) - vn(g * vec2(4., 7.)));
    vec3 n = normalize(vec3(-hx * 2.6 - mx * 1.3 - hlx * .5, -hy * 2.6 + my * 1.3 - hly * .5, 1.));
    vec3 sun = normalize(vec3(-.80, .22, .42));
    float sh = 1.;
    for (int i = 1; i < 9; i++) {
      vec2 gs = g + sun.xy * float(i) * .0075;
      float hh = H(gs) - h - float(i) * .0115 * 4.2 * .55;
      sh = min(sh, 1. - sat(hh * 9.));
    }
    float lit = sat(dot(n, sun)) * 1.75 * sh;
    vec3 a = vec3(.80, .77, .74) * (.72 + ml * .45);
    vec3 s = a * lit * vec3(1., .94, .84) + a * vec3(.05, .08, .15) + a * near * .25;
    s *= .62 + .5 * smoothstep(0., 1., g.y);
    {
      vec2 d2 = g - vec2(uHer.x + .20, .80);
      d2.y -= d2.x * .25;
      float hs = smoothstep(1., .2, length(d2 / vec2(.26, .085)));
      s *= 1. - .72 * hs;
    }
    c = mix(c, soft(s), cover);
  }
  col = mix(col, vec4(sat(c), 1.), edge);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      putPepper(col, h, f);
    }
  }
  {
    float q2 = smoothstep(-.34, -.60, p.y) * edge;
    col.rgb *= 1. - .55 * q2;
  }
  words(col, .12);`,
};

/** From space down to one window, through four pictures, each inside the one before. uS: how far down, how fast. */
export const LIGHT = {
  tools: `const vec2 F0 = vec2(.518, .437), F1 = vec2(.500, .462), F2 = vec2(.572, .487), F3 = vec2(.50, .56);
vec4 level(sampler2D s, vec2 F, vec2 q, float k, float soft_) {
  vec2 u = F + vec2(q.x, -q.y / 1.4) / k;
  vec2 e = min(u, 1. - u);
  float a = smoothstep(0., soft_, min(e.x, e.y));
  return vec4(textureLod(s, clamp(u, .002, .998), max(0., log2(900. / (uRes.x * .86 * k)))).rgb, a);
}`,
  scene: `  {
    float z = uS.x;
    vec2 q = hit(uSky.x) * .86 - vec2(0., .20);
    q += .004 * vec2(sin(uT * .5), cos(uT * .4));
    float K = 6.;
    c = vec3(0.);
    int lo = int(min(floor(z), 2.));
    float f = z - float(lo);
    float n = uS.y > .1 ? 5. : 1.;
    for (float i = 0.; i < n; i++) {
      vec2 r = q * (1. - uS.y * .045 * i / 5.);
      float big = pow(K, f) * 1.34, small = pow(K, f - 1.) * 1.34;
      vec4 a, b;
      vec2 m = mix(vec2(0.), vec2(0.), f);
      if (lo == 0) {
        a = level(tSky, mix(vec2(.5), F0, smoothstep(0., .5, f)), r, big, .001);
        b = level(tX, mix(F1, vec2(.5), smoothstep(.5, 1., f) * 0.), r, small, .30);
      } else if (lo == 1) {
        a = level(tX, F1, r, big, .001);
        b = level(tFrame, F2, r, small, .30);
      } else {
        a = level(tFrame, F2, r, big, .001);
        b = level(tWin, mix(F3, vec2(.5), smoothstep(.4, 1., f)), r, small * mix(1., .98, f), .12);
      }
      float s = smoothstep(.10, .52, f);
      c += mix(a.rgb, b.rgb, b.a * s);
    }
    c /= n;
    c *= .95 + .12 * sin(uT * 2.) * smoothstep(2.3, 3., z);
    c += c * near * .25;
    /* snow, once one is under the clouds */
    float sn = smoothstep(1.2, 2., z);
    for (float i = 0.; i < 3.; i++) {
      vec2 g = hit(-.1 + .12 * i) * (9. + i * 4.) + vec2(sin(uT * .6 + i) * .6, uT * (1.3 + i * .3));
      ivec2 ci = ivec2(floor(g));
      vec2 h = hash(ci + int(i) * 77);
      c += vec3(.9, .95, 1.) * sn * step(.4, h.y) * smoothstep(.10, .02, length(fract(g) - .2 - h * .6)) * .7;
    }
    c += vec3(1., .72, .32) * exp(-dot(q, q) * mix(300., 5., smoothstep(1.5, 3., z))) * .16 *
         (1. + sin(uT * 3.) * .1);
  }
  col = mix(col, vec4(soft(c), 1.), edge);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      float warm = smoothstep(1.4, 3., uS.x);
      float gg = smoothstep(.03, .34, L(f));
      f = f * mix(vec3(.72, .82, 1.05), vec3(1.1, .98, .85), warm) +
          vec3(1., .60, .22) * gg * warm * .38 * smoothstep(.2, .7, u.x + .2);
      putPepper(col, h, f);
    }
  }
  {
    float q2 = smoothstep(-.36, -.62, p.y) * edge;
    col.rgb *= 1. - .55 * q2;
  }
  words(col, .11);`,
};

/** A sun that takes a breath and bursts. uS: how full it is, how far the wave has come, how strong it is, the flash. */
export const NOVA = {
  tools: `vec3 heat(float x) {
  return vec3(1., .42, .08) * x + vec3(1., .86, .42) * x * x * .8 + vec3(1.) * x * x * x * .35;
}`,
  warp: `  {
    vec2 p0 = hit(0.), d = p0 - vec2(0., .285);
    float r = length(d) + 1e-4, k = uS.z > .001 ? exp(-pow((r - uS.y) / .07, 2.)) * uS.z : 0.;
    ro.xy -= d / r * k * .085;
  }`,
  scene: `  const vec2 C = vec2(0., .285);
  float ch = uS.x, bst = uS.z;
  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c = c * (.80 - .45 * ch + bst * .15) + c * near * .3;
    vec2 d = hit(-.30) - C;
    float R = .285 * (1. - .30 * ch + .25 * bst) * (1. + .012 * sin(uT * 2.)), r = length(d) / R,
          a = atan(d.y, d.x);
    vec2 dir = d / (length(d) + 1e-4);
    /* its crown: tongues of fire that run out, or in while it takes breath */
    float fl = uT * (ch > .15 ? -1.6 : .55);
    float n = fbm(dir * 3.2 + vec2(r * 1.2 - fl, fl * .3)), n2 = fbm(dir * 7. + vec2(r * 2.4 - fl * 1.7, 3.));
    float crown = pow(sat(1.25 - (r - 1.) * mix(1.5, .7, bst)), 2.) * step(1., r) * (n * n * 1.9 + n2 * n2 * .8);
    float rays = pow(fbm(dir * 5. + uT * .12), 3.) * 3.2 * exp(-(r - 1.) * .9) * step(1., r);
    c += heat(sat(crown) * (.85 + .4 * bst)) + vec3(1., .68, .28) * rays * (.35 + .6 * bst + .5 * ch) +
         vec3(1., .55, .2) * exp(-max(0., r - 1.) * 2.4) * (.35 + .15 * bst);
    if (r < 1.03) {
      float z = sqrt(max(0., 1. - r * r));
      vec2 s = d / R / (1. + z * .7);
      vec2 f1 = vec2(fbm(s * 4. + uT * .12), fbm(s * 4. + 5. - uT * .10));
      float g = fbm(s * 6. + f1 * 3.2), cell = abs(vn(s * 17. + f1 * 5. + uT * .3) - .5) * 2.;
      float h = .42 + .75 * g * g + .22 * cell + .45 * ch + bst;
      h *= .55 + .55 * z;
      h -= .55 * smoothstep(.62, .74, fbm(s * 2.6 + 9. + uT * .03));
      vec3 k = heat(sat(h) * 1.02);
      c = mix(c, k, smoothstep(1.02, .98, r));
      c += vec3(1., .5, .15) * pow(1. - z, 3.) * .7 * step(r, 1.);
    }
    c += uInk2 * dust(hit(-.2), 9., .16, 31) * .9;
    c *= inFrame(p);
  }
  col = mix(col, vec4(soft(c), 1.), w);
  frame(col, p, vec3(1., .66, .25) * (.15 + .25 * ch + bst * .45));
  words(col, .012);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      float fi = smoothstep(.55, .95, f.r) * smoothstep(.30, .75, f.g);
      float fn = vn(vec2(u.x * 16., u.y * 20. + uT * 3.2));
      f += vec3(1., .62, .18) * fi * (fn - .35) * .75 +
           vec3(1., .55, .15) * smoothstep(.10, .5, f.r - f.b) * (.10 + .55 * ch + bst * .8);
      putPepper(col, h, f);
    }
  }
  {
    vec2 u = herUV(hit(.16) + vec2(.012 * sin(uT * 3. + p.y * 20.), -.02 - .02 * ch));
    vec3 g = textureLod(tHer, u, 3.).rgb * in1(u);
    float fi = smoothstep(.35, .8, g.r) * smoothstep(.2, .6, g.g);
    col.rgb += vec3(1., .55, .16) * fi * (.15 + .25 * vn(vec2(p.x * 14., p.y * 16. - uT * 4.))) * (1. + ch + bst);
  }
  {
    float r = length(p - C);
    float ringA = exp(-pow((r - uS.y) / .028, 2.)) * bst;
    col.rgb += vec3(1., .80, .46) * ringA * 1.1 * max(edge, .0) + vec3(1., .93, .78) * uS.w * .65 * edge;
    for (float i = 0.; i < 2.; i++)
      col.rgb += vec3(1., .72, .34) *
                 dust((p - C) * (1. + ch * .5 * sin(uT)) + C, 6. + i * 5., i * .1 + .1, 91 + int(i)) *
                 (.3 + ch * 1.4 + bst) * edge;
  }`,
};

/** A golden record. uS: how far it has turned, how fast it turns, how loud it is. */
export const DISC = {
  scene: `  const vec2 C = vec2(0., .135);
  const float R = .435;
  float pulse = uS.z;
  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    c = T(tSky, us, 1. / uSky.y).rgb;
    c *= 1.02 + near * .4;
    c += uInk * dust(hit(-.3), 8., .0, 23) * .5;
    /* what it says goes out into space, in rings */ vec2 d = hit(-.2) - C;
    float r = length(d), a = atan(d.y, d.x);
    for (float i = 0.; i < 4.; i++) {
      float t = fract(uT * .16 + i * .25), rr = R * .95 + t * .62;
      float wob = .010 * sin(a * 26. + i * 9. + uT * 2.) * sin(a * 5. + uT + i) * (1. + pulse * 2.);
      c += vec3(1., .76, .32) * exp(-pow((r - rr - wob) * 210., 2.)) * (1. - t) * smoothstep(0., .15, t) *
           (.20 + .95 * pulse);
    }
    c += uInk * .16 * exp(-max(0., r - R) * 12.);
  }
  col = mix(col, vec4(sat(c), 1.), edge);
  {
    float d = box(p, vec2(0.), vec2(.474, .674), .022);
    col.rgb = mix(col.rgb, vec3(1., .78, .36) * (.35 + .9 * room(uM * reflect(rd, vec3(0., 0., 1.)), .05)),
                  smoothstep(.0035, .0015, abs(d)) * edge);
  }
  {
    float q2 = smoothstep(-.30, -.60, p.y) * edge;
    col.rgb *= 1. - .4 * q2;
  }
  {
    vec2 s = hit(-.02) - C - vec2(.02, -.035);
    col.rgb *= 1. - .55 * smoothstep(R + .05, R - .05, length(s)) * edge;
  }
  for (int i = 5; i > 0; i--) {
    float r = length(hit(.10 - float(i) * .005) - C);
    float m = sat((R - r) / aa + .5);
    col = mix(col, vec4(vec3(.62, .38, .10) * (.5 + .16 * float(5 - i)), 1.), m);
  }
  {
    vec2 d = hit(.10) - C;
    float r = length(d), m = sat((R - r) / aa + .5);
    if (m > 0.) {
      float rn = r / R, a = atan(d.y, d.x);
      vec2 t2 = turned(d, -uS.x);
      vec2 u = vec2(.5 + t2.x / R * .495, .5 - t2.y / R * .495);
      vec3 g = textureGrad(tHer, u, gx * 1.14, gy * 1.4 * 1.14).rgb;
      float inner = smoothstep(.645, .625, rn);
      float e = .0016;
      float l = L(g);
      vec2 gr = vec2(L(textureLod(tHer, u + vec2(e, 0.), .5).rgb) - L(textureLod(tHer, u - vec2(e, 0.), .5).rgb),
                     L(textureLod(tHer, u + vec2(0., e), .5).rgb) - L(textureLod(tHer, u - vec2(0., e), .5).rgb));
      gr = turned(gr * vec2(1., -1.), uS.x);
      vec3 n = normalize(vec3(-gr * 2.4 * inner, 1.)), Rr = uM * reflect(rd, n);
      vec3 H = normalize(Lk + V);
      /* the grooves: light lies across them in two fans that stay where they are while it turns */
      vec3 tan_ = vec3(-sin(a), cos(a), 0.);
      float an = dot(tan_, H),
            fan = pow(sqrt(max(0., 1. - an * an)), 260.) * .9 + pow(sqrt(max(0., 1. - an * an)), 40.) * .35;
      vec3 H2 = normalize(normalize(vec3(.7, -.5, .6)) + V);
      float an2 = dot(tan_, H2);
      fan += pow(sqrt(max(0., 1. - an2 * an2)), 120.) * .35;
      float gv = .5 + .5 * sin(r * 1500.),
            gap = smoothstep(.004, .0, abs(rn - .80)) + smoothstep(.004, 0., abs(rn - .91));
      float nick = vn(vec2(rn * 90., (a - uS.x) * 3.));
      vec3 base = vec3(.86, .58, .17),
           ring = base * (.30 + .22 * gv * smoothstep(3., 1., aa * 1500.) + .10 * nick) +
                  vec3(1., .86, .50) * fan * (.75 + .35 * nick) + hue(rn * 3. + an * 2. + an2) * fan * .16;
      ring *= 1. - .5 * gap;
      float eye = smoothstep(.10, .28, g.g - g.r) * inner;
      vec3 rel = g * (.50 + .50 * room(Rr, .14)) + base * .06 +
                 vec3(1., .88, .55) * pow(sat(dot(reflect(-Lk, n), V)), 22.) * .55;
      rel = mix(rel, g * 1.15 + vec3(.1, .9, .3) * pulse * .5, eye);
      vec3 k = mix(ring, rel, inner);
      k *= 1. - .45 * smoothstep(.012, .0, abs(rn - .635));
      k += vec3(1., .9, .6) * smoothstep(.985, 1., rn) * .35;
      k *= 1. + near * .25;
      over(col, vec4(soft(k) * m, m));
    }
  }
  words(col, .03);`,
};

/** The Milky Way, as a liquid. tX: where it was stirred to, and how creamy it is there. */
export const MILKY = {
  scene: `  {
    vec2 q = hit(uSky.x), us = .5 + (uv(q + uSky.zw) - .5) / uSky.y;
    vec3 k = textureLod(tX, uv(hit(-.2)), 0.).rgb;
    vec2 C = vec2(.5, .215);
    vec2 d = (us - C) * vec2(1., 1.4);
    float r = length(d);
    float tw = .16 * sin(uT * .10) * exp(-r * 2.) + uT * .0;
    d = turned(d, tw);
    us = C + d / vec2(1., 1.4);
    us -= (k.rg - .50196) * vec2(1., -.714) * .55;
    vec2 k2 = clamp(gx * 1.1, -.012, .012), k3 = clamp(gy * 1.1, -.012, .012);
    c = textureGrad(tSky, us, k2, k3).rgb;
    c = c * .72 + c * c * .65;
    c *= 1. + near * .35;
    float m = smoothstep(.0, .9, k.b);
    vec3 cream = vec3(1., .93, .90) + .06 * hue(us.x * 3. + us.y * 2.);
    float fl = fbm(us * vec2(9., 12.) + k.rg * 9.);
    c = mix(c, cream * (.62 + .5 * fl), sat(m * (.35 + 1.1 * fl)) * .9);
    c += c * c * smoothstep(.6, 1., vn(us * vec2(300., 420.) + uT)) * .9;
    c += uInk2 * dust(hit(-.2), 9., .01, 41) * .8 * (1. + m * 2.);
    c *= inFrame(p);
  }
  col = mix(col, vec4(soft(c), 1.), w);
  frame(col, p, mix(uInk, uInk2, .5) * .35);
  {
    vec2 u = uv(p);
    vec3 f = T(tFrame, u, 1.).rgb;
    vec2 oc = abs(p) - vec2(.408, .585);
    float op = smoothstep(.085, .05, length(oc));
    vec3 R = uM * reflect(rd, vec3(0., 0., 1.));
    float v = vn(u * 34.);
    col.rgb += hue(v * 1.3 + R.x * 3. + R.y * 2. + u.x * 2.) * op * L(f) * in1(u) * .42 * edge;
  }
  words(col, .012);
  {
    vec2 hp = hit(uHer.w), u;
    vec4 h;
    vec3 f;
    if (pepper(col, hp, edge, u, h, f)) {
      float sp = smoothstep(.25, .6, f.b) * smoothstep(.6, .1, u.y) + smoothstep(.6, .85, L(f));
      f += vec3(.9, .8, 1.) * sp * (.10 + .45 * pow(vn(u * vec2(60., 80.) + uT * 1.3), 3.));
      putPepper(col, h, f);
    }
  }
  { /* and it still drips from her paw */
    vec2 h0 = vec2(uHer.x + (.545 - .5) * uHer.z, uHer.y + (.5 - .962) * 1.4 * uHer.z);
    vec2 q = hit(.2);
    for (float i = 0.; i < 2.; i++) {
      float t = fract(uT * .38 + i * .5);
      float y = h0.y - .34 * t * t;
      float R = .013 * smoothstep(0., .15, t);
      vec2 d = (q - vec2(h0.x, y));
      d.y *= d.y > 0. ? .62 : 1.;
      float l = length(d) / max(R, 1e-4);
      float m = smoothstep(1., 1. - aa / max(R, 1e-4) * 1.5, l) * smoothstep(1., .85, t);
      vec3 k = mix(vec3(1., .96, .92), vec3(.72, .66, .95), sat(l * l * .9 - (d.y - d.x) / max(R, 1e-4) * .35)) +
               vec3(1.) * smoothstep(.35, .1, length(d / max(R, 1e-4) - vec2(-.3, .35)));
      over(col, vec4(sat(k) * m, m));
      col.rgb += vec3(.8, .75, 1.) * exp(-l * 1.3) * .14 * smoothstep(1., .8, t);
    }
  }`,
};

/** One stone with fire inside it. */
export const OPAL = {
  scene: `  {
    vec2 u = uv(p);
    float e = .0016;
    vec3 m = T(tSky, u, 1.).rgb;
    float l = L(m);
    vec2 g = vec2(L(textureLod(tSky, u + vec2(e, 0.), 1.).rgb) - L(textureLod(tSky, u - vec2(e, 0.), 1.).rgb),
                  L(textureLod(tSky, u - vec2(0., e), 1.).rgb) - L(textureLod(tSky, u + vec2(0., e), 1.).rgb));
    vec3 n = normalize(vec3(-g * 3.4, 1.)), R = uM * reflect(rd, n);
    float sa = max(m.r, max(m.g, m.b)) - min(m.r, min(m.g, m.b));
    float crust = smoothstep(.0, .03, box(p, vec2(0.), vec2(.447, .640), .02));
    /* fire in the stone: flakes at two depths, each shines in one color from one side only */
    vec3 fire = vec3(0.);
    for (float k = 0.; k < 3.; k++) {
      vec2 q = hit(-.03 - .05 * k) * (15. + k * 9.) + n.xy * .5 + k * 7.;
      ivec2 ci = ivec2(floor(q));
      float d1 = 9.;
      vec2 id = vec2(0.);
      for (int j = -1; j < 2; j++)
        for (int i = -1; i < 2; i++) {
          ivec2 cc = ci + ivec2(i, j);
          vec2 h = hash(cc), o2 = vec2(cc) + h - q;
          float d = dot(o2, o2);
          if (d < d1) {
            d1 = d;
            id = hash(cc + 91);
          }
        }
      vec3 fn = normalize(vec3((id - .5) * 1.7, 1.));
      float a = dot(fn, normalize(Lk * .8 + V + vec3(uM[0].z, uM[1].z, 0.) * 1.6));
      float s = pow(sat(a - .35) * 1.45, 7.);
      fire += hue(id.x * .75 + a * 1.7 + k * .2) * s * (1.1 - .25 * k) * smoothstep(1.1, .2, d1);
    }
    float stone = 1. - crust;
    c = m * (.60 + .50 * room(R, .16));
    c = mix(c, c * c * 1.6, .5);
    c += fire * fire * stone * (.05 + .95 * smoothstep(.05, .42, l)) * (.16 + 1.25 * near + .2 * uLamp);
    c += m * sa * stone * near * 2.2;
    c += vec3(1., .97, .95) * pow(sat(dot(reflect(-Lk, n), V)), 34.) * (.25 + .55 * near) +
         vec3(.9, .95, 1.) * pow(room(R, .03), 2.) * .035;
    float silver = smoothstep(.55, .8, l) * smoothstep(.25, .1, sa);
    c += vec3(1.) * silver * (.1 + .9 * near);
    /* now and then she breathes, and a light goes through her */ float br =
        exp(-pow((length((p - vec2(0., .07)) * vec2(1., 1.05)) - fract(uT * .14) * .85) / .06, 2.)) * stone;
    c += fire * br * .9 + m * br * .6;
    c += crust * m * near * .9;
    col = mix(col, vec4(soft(c), 1.), edge);
  }
  words(col, .004);`,
};
