// Small shapes and noises for the graphics chip, which all effects are made of: sparks, snow, petals, bubbles, lightning, fire.
// In all of them: p or s is a place (0 to 1 from top to bottom, and even in both directions), t the time in seconds, k how the card or the phone is tilted.
// Both have to be declared before. Most cells of a pattern are empty: those are left at once.
//
// Comments and white space may change freely. Everything else is frozen by tests/golden-graphics.mjs.

/** s: how many cells, v: how fast it falls or rises. hue: a color of the rainbow, h1, h2, vn: noise. Needed by everything else here. */
export const SHAPES = `float h1(vec2 p) {
  p = fract(p*vec2(123.34, 456.21));
  p += dot(p, p+45.32);
  return fract(p.x*p.y);
}
vec2 h2(vec2 p) {
  float n = h1(p);
  return vec2(n, h1(p+n+3.1));
}
vec3 hue(float x) {
  return .55+.45*cos(6.2832*(x+vec3(0., .33, .67)));
}
float spark(vec2 p, float s) {
  vec2 g = floor(p*s), f = fract(p*s)-.5;
  vec2 h = h2(g);
  if (h.y < .45)return 0.;
  f -= (h-.5)*.7;
  float on = pow(max(0., sin(h.x*40.+dot(k, vec2(9., 7.))*(h.y+.4)+t*.7)), 18.);
  if (on < .001)return 0.;
  float d = length(f);
  return on*(smoothstep(.16, 0., d)+.8*smoothstep(.45, 0., abs(f.x)+abs(f.y)*9.)+.8*smoothstep(.45, 0., abs(f.y)+abs(f.x)*9.))
    *step(.45, h.y);
}
float flakes(vec2 p, float s, float v) {
  p.x += sin(p.y*3.+t*.6)*.03;
  p.y -= t*v;
  vec2 g = floor(p*s), f = fract(p*s)-.5, h = h2(g);
  if (h.y < .62)return 0.;
  f -= (h-.5)*.6;
  return smoothstep(.02+.09*h.x, 0., length(f))*step(.62, h.y);
}
float vn(vec2 p) {
  vec2 g = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(h1(g), h1(g+vec2(1., 0.)), f.x), mix(h1(g+vec2(0., 1.)), h1(g+1.), f.x), f.y);
}
float mots(vec2 p, float s, float v, float sw, float z) {
  p.x += sin(p.y*4.+t*.8)*sw;
  p.y += t*v;
  vec2 g = floor(p*s), f = fract(p*s)-.5, h = h2(g);
  if (h.y < .55)return 0.;
  f -= (h-.5)*.6;
  return smoothstep(z*(.4+h.x), 0., length(f))*step(.55, h.y)*(.6+.4*sin(t*3.+h.x*40.));
}
float petal(vec2 p, float s, float v) {
  p.x += sin(p.y*3.+t*.7)*.06+t*.03;
  p.y -= t*v;
  vec2 g = floor(p*s), f = fract(p*s)-.5, h = h2(g);
  if (h.y < .6)return 0.;
  f -= (h-.5)*.5;
  float a = t*(h.x+.4)*2.+h.y*6.;
  f = mat2(cos(a), -sin(a), sin(a), cos(a))*f;
  f.y *= 1.8+1.2*sin(t*2.+h.x*9.);
  return smoothstep(.15, .11, length(f))*step(.6, h.y);
}
float ring(vec2 p, float s, float v) {
  p.x += sin(p.y*5.+t)*.02;
  p.y += t*v;
  vec2 g = floor(p*s), f = fract(p*s)-.5, h = h2(g);
  if (h.y < .62)return 0.;
  f -= (h-.5)*.45;
  float R = .1+.14*h.x, d = length(f);
  return (smoothstep(.03, 0., abs(d-R))*.7+smoothstep(R, 0., d)*.12+smoothstep(.06, 0., length(f+R*.4))*.9)*step(.62, h.y);
}
float bolt(vec2 s, float sd, float x0) {
  float y = s.y;
  float x = x0+(vn(vec2(y*7., sd))-.5)*.22*smoothstep(0., .25, y+.05)+(vn(vec2(y*26., sd+9.))-.5)*.05;
  float d = abs(s.x-x);
  return (.0022/(d+.0006)+smoothstep(.09, 0., d)*.4)*smoothstep(.66, .5, y);
}
float flash(float o) {
  float x = mod(t+o, 3.7);
  return x < .7 ? pow(1.-x/.7, 2.)*(.55+.45*sin(x*60.)) : 0.;
}
float gold(vec3 b) {
  return clamp((min(b.r, b.g*1.25)-b.b)*2.2-.25, 0., 1.);
}
float cape(vec2 u, float x0, float x1) {
  return smoothstep(x0, x1, abs(u.x-.5));
}`;

/** A beam of light from o, turned by a, w wide. */
export const BEAM = `float cone(vec2 s, vec2 o, float a, float w) {
  vec2 e = s-o;
  float d = atan(e.x, abs(e.y))-a;
  return smoothstep(w, 0., abs(d))*smoothstep(1.15, .1, length(e));
}`;

/** What only the places of outfits need. fl and heat: how much fire covers, and its color; fan: rays; wing: butterflies; bat: one bat */
export const PLACE_SHAPES = `float fire(vec2 s, float h) {
  float y = max(0., .86-s.y);
  if (y > h*2.19)return 0.;
  float n = vn(vec2(s.x*8.+sin(s.y*7.+t*1.3)*.45, s.y*4.2+t*1.9))*.6+vn(vec2(s.x*19.+sin(s.y*13.-t*2.)*.3, s.y*8.+t*3.3))*.4;
  float d = vn(vec2(s.x*38., s.y*17.+t*5.));
  return clamp((n-.5)*2.5+(d-.5)*.55+.66-y/h, 0., 1.);
}
float fl(float f) {
  return smoothstep(.03, .2, f);
}
vec3 heat(float f) {
  return f < .45 ? mix(vec3(.62, .04, .01), vec3(1., .36, .03), f/.45) : mix(vec3(1., .36, .03), vec3(1., .93, .5), (f-.45)/.4);
}
float fan(vec2 e, float n, float v) {
  float a = atan(e.y, e.x);
  return pow(.5+.5*sin(a*n+t*v), 5.);
}
${BEAM}
float wing(vec2 s, float n, float v) {
  vec2 g = vec2(s.x*n, s.y*n+t*v*n);
  vec2 i = floor(g), p = fract(g)-.5;
  float h = h1(i+3.);
  if (h < .6)return 0.;
  p += vec2(sin(t*.9+h*20.), cos(t*.7+h*31.))*.2;
  p.x = abs(p.x)/(.3+.7*abs(sin(t*7.+h*9.)));
  float d = min(length((p-vec2(.09, -.05))*vec2(1., 1.3))-.085, length(p-vec2(.07, .06))-.055);
  return smoothstep(.02, -.02, d)*step(.6, h);
}
float bat(vec2 s, float y, float v, float z) {
  vec2 p = s-vec2(mod(t*v+z, 1.5)-.35, y+sin(t*1.3+z*7.)*.03);
  p /= .06;
  p.x = abs(p.x);
  float f = sin(t*9.+z*5.)*.35;
  float w = smoothstep(.12, .0, abs(p.y+p.x*f)-.32*(1.-p.x)*step(p.x, 1.)*(.7+.3*abs(sin(p.x*9.))))*step(p.x, 1.);
  return max(w, smoothstep(.3, .2, length(p)));
}`;
