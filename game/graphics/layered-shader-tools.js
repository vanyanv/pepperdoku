// Helpers of layered-shader.js, for the graphics chip: noise, the lights of the room, a ray that meets layers one behind the other, and Pepper's own small movements.
// All lengths are card widths, the middle of the card is 0, 0. z: how far a layer is in front of the card, below 0 behind it.

export const LAYER_TOOLS = `float sat(float x) {
  return clamp(x, 0., 1.);
}
vec3 sat(vec3 x) {
  return clamp(x, 0., 1.);
}
uvec2 h2(ivec2 p) {
  uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return uvec2(n, n * 48271u ^ (n >> 15));
}
vec2 hash(ivec2 p) {
  uvec2 h = h2(p);
  h ^= h >> 14;
  return vec2(h & 0xffffu) / 65535.;
}
float vn(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i).x, hash(i + ivec2(1, 0)).x, f.x), mix(hash(i + ivec2(0, 1)).x, hash(i + ivec2(1, 1)).x, f.x),
             f.y);
}
vec3 hue(float h) {
  return .5 + .5 * cos(6.2832 * (h + vec3(0., .33, .67)));
}
/* the room the card is held in: two strip lights, a window, a dark floor */
float room(vec3 r, float s) {
  float a = dot(r.xy, vec2(-.42, .9)), b = dot(r.xy, vec2(.92, .38));
  return .12 + .08 * sat(r.y + .4) + 1.75 * exp(-pow((a - .17) / (.07 + s), 2.)) * (.07 / (.07 + s * .55)) +
         1.3 * exp(-pow((b - .27) / (.045 + s), 2.)) * (.045 / (.045 + s * .4)) +
         .6 * exp(-pow((a + .34) / (.10 + s), 2.)) + .5 * exp(-pow((b + .36) / (.05 + s), 2.));
}
float box(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
vec2 gx, gy;
vec3 ro, rd;
vec4 T(sampler2D s, vec2 u, float k) {
  return textureGrad(s, u, gx * k, gy * k);
}
vec2 hit(float z) {
  return (ro + rd * ((z - ro.z) / rd.z)).xy;
}
vec2 uv(vec2 p) {
  return vec2(p.x + .5, .5 - p.y / 1.4);
}
float in1(vec2 u) {
  vec2 a = step(vec2(0.), u) * step(u, vec2(1.));
  return a.x * a.y;
}
float L(vec3 c) {
  return dot(c, vec3(.3, .59, .11));
}
/* small lights in the air, in cells. Each comes and goes in its own time */
float dust(vec2 p, float n, float up, int seed) {
  p *= n;
  p.y -= uT * up;
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p) - .5, r = hash(i + seed), r2 = hash(i + seed + 771);
  vec2 q = f - (r - .5) * .6;
  float d = length(q), t = .5 + .5 * sin(uT * (.7 + r2.x * 2.) + r2.y * 40.), s = .018 + .045 * r2.x * r2.x;
  return step(.45, r2.y) * t * t *
         (smoothstep(s * 2.2, 0., d) * .9 +
          smoothstep(s * 1.6, 0., abs(q.x)) * smoothstep(s * 7., 0., abs(q.y)) * .35 +
          smoothstep(s * 1.6, 0., abs(q.y)) * smoothstep(s * 7., 0., abs(q.x)) * .35);
}
vec2 herUV(vec2 p) {
  vec2 u = vec2(.5 + (p.x - uHer.x) / uHer.z, .5 - (p.y - uHer.y) / (1.4 * uHer.z));
  vec2 c = u - vec2(.5, .62);
  float w = dot(c, c);
  /* she breathes, and the far ends of her, tail and fur, sway more than the middle */
  u.y += .0035 * sin(uT * 1.7) * smoothstep(.75, .1, u.y);
  u.x += w * .045 * sin(uT * 1.15 + u.y * 3.1);
  u.y += w * .022 * sin(uT * .9 + u.x * 4.);
  return u;
}
vec4 her(float z) {
  vec2 p = hit(z), u = herUV(p);
  float a = textureLod(tHer, u, 6.).a * in1(u);
  p = hit(z + .055 * a * a);
  u = herUV(p);
  return T(tHer, u, 1. / uHer.z) * in1(u);
}`;
