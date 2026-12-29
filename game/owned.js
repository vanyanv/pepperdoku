// Shows any card or outfit a player owns, made on the phone out of the pictures the game already ships. Same look and same API as mountCard.
//   const m = mountOwned(canvas, 'soup', { pics: './l/', depth: './d/', lines, font: './anybody.woff2' });  await m.ready;  m.size(w, h);  each frame: m.render(now)
// Everything mountCard has is here too: tilt, press, flip, film, window, light, set, draw, dispose.
// Loads: <id>-b.webp, <id>-f.webp where she is cut out (outfits: o_<id>-…), and <depth><id>.webp (2 KB). The print is drawn (print.js), the etching is worked out by the graphics chip.
import { mountCard, shared } from './foil.js'; import { owned } from './current.js'; import { living } from './living.js'; import { NINE } from './nine.js'; import { SIN } from './sin.js'; import { item } from './data.js'; import { print, font, outline } from './print.js';
const VS = `#version 300 es
layout(location=0) in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;uniform sampler2D a,b,c;uniform vec2 s;in vec2 u;out vec4 o;
float lum(vec3 x){return dot(x,vec3(.3,.59,.11));}`;
// one: which way the strokes of the painting run (double angle, still raw)
const RAW = HEAD + `float l(vec2 d){return lum(textureLod(a,u+d*s,1.6).rgb);}void main(){float x=l(vec2(1,0))-l(vec2(-1,0)),y=l(vec2(0,1))-l(vec2(0,-1));o=vec4(clamp(vec2(x*x-y*y,2.*x*y)*14.,-1.,1.)*.5+.5,0,1);}`;
// two: the depth in two sheets, near and far, and the direction, side by side. b = sheets, c = raw direction
const GEO = HEAD + `void main(){float k=floor(u.x*4.);vec2 v=vec2(fract(u.x*4.),u.y);float r;if(k<2.){vec2 t=textureLod(b,v,0.).rg;r=k<.5?t.x:t.y;}else{vec2 d=vec2(0);for(float i=0.;i<9.;i++){vec2 j=(vec2(mod(i,3.),floor(i/3.))-1.)*.011;d+=(textureLod(c,v+j,1.).rg-.502)+.35*(textureLod(c,v+j*3.,3.).rg-.502)+.12*(textureLod(c,v+j*8.,5.).rg-.502);}d=-d/(length(d)+1e-5);r=(k<2.5?d.x:d.y)*.5+.5;}o=vec4(r);}`;
// three: lines etched along the strokes, and beside them where she is, made sharp on the painting. b = sheets, c = two
const TEX = HEAD + `uvec2 h2(ivec2 p){uvec2 q=uvec2(p)*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;return uvec2(n,n^(n>>15));}
float hs(ivec2 p){uvec2 h=h2(p);return float((h.x^(h.x>>14))&0xffffu)/65535.;}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+ivec2(1,0)),f.x),mix(hs(i+ivec2(0,1)),hs(i+ivec2(1,1)),f.x),f.y);}
vec2 dir(vec2 v){float x=textureLod(c,vec2((clamp(v.x,.004,.996)+2.)*.25,v.y),0.).r*2.-1.,y=textureLod(c,vec2((clamp(v.x,.004,.996)+3.)*.25,v.y),0.).r*2.-1.;float t=.5*atan(y,x);return vec2(cos(t),sin(t));}
void main(){vec2 v=vec2(fract(u.x*2.),u.y);if(u.x<.5){vec2 q=v*s;float r=vn(q/1.35)-.5,n=1.;vec2 d0=dir(v);for(float g=-1.;g<2.;g+=2.){vec2 x=q,d=d0*g;for(float i=0.;i<15.;i++){x+=d*1.05;vec2 e=dir(x/s);d=dot(e,d)<0.?-e:e;float w=1.-i/17.;r+=(vn(x/1.35)-.5)*w;n+=w*w;}}
  float det=lum(textureLod(a,v,.5).rgb)-lum(textureLod(a,v,3.).rgb);o=vec4(clamp(.5+.78*r/sqrt(n)+1.1*det,0.,1.));}
 else{vec3 m=textureLod(a,v,.6).rgb;float w=0.,t=0.;for(float i=0.;i<25.;i++){vec2 j=(vec2(mod(i,5.),floor(i/5.))-2.)*vec2(.0030,.00215);vec3 e=textureLod(a,v+j,.8).rgb-m;float k=exp(-dot(e,e)*70.)+.002;w+=k;t+=k*textureLod(b,v+j,0.).b;}o=vec4(smoothstep(.22,.78,t/w));}}`;
const progs = new WeakMap();
function gpu(g) {
  let p = progs.get(g); if (p) return p; const { gl } = g, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, mk = f => { const q = gl.createProgram(); gl.attachShader(q, sh(gl.VERTEX_SHADER, VS)); const y = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(q, y); gl.linkProgram(q); if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw Error('card: ' + gl.getShaderInfoLog(y)); const u = n => gl.getUniformLocation(q, n); return { q, a: u('a'), b: u('b'), c: u('c'), s: u('s') }; };
  p = { raw: mk(RAW), geo: mk(GEO), tex: mk(TEX), fb: gl.createFramebuffer() }; progs.set(g, p); return p;
}
const wrap = (gl, mips) => { const T = gl.TEXTURE_2D; if (mips) gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); };
/** draws one step into a texture */
function pass(g, p, out, w, h, rgba, [a, b, c], s) {
  const { gl } = g, T = gl.TEXTURE_2D; gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(T, out); rgba ? gl.texStorage2D(T, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.RGBA8, w, h) : gl.texStorage2D(T, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.R8, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gpu(g).fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, out, 0); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(p.q); [a, b, c].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(T, t || g.blank); gl.uniform1i(p['abc'[i]], i); }); gl.uniform2f(p.s, ...s); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(g.p); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(T, out); wrap(gl, true);
}
const canvas = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: !!read })]; };
/** fills what is not known from its surroundings, softly: halve it until nothing is empty, then go back up */
function fill(px, n, ok, w, h) {
  const L = [{ c: Float32Array.from(px, (v, i) => v * ok[i / n | 0]), k: Float32Array.from(ok), w, h }];
  while (L.at(-1).w > 4 && L.at(-1).h > 4) { const a = L.at(-1), W = a.w >> 1, H = a.h >> 1, c = new Float32Array(W * H * n), k = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; for (const j of [2 * y * a.w + 2 * x, 2 * y * a.w + 2 * x + 1, (2 * y + 1) * a.w + 2 * x, (2 * y + 1) * a.w + 2 * x + 1]) { k[i] += a.k[j] / 4; for (let q = 0; q < n; q++) c[i * n + q] += a.c[j * n + q] / 4; } } L.push({ c, k, w: W, h: H }); }
  let up = null; for (const a of L.reverse()) { const o = new Float32Array(a.w * a.h * n); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = y * a.w + x, k = a.k[i], t = up ? Math.min(1, k * 4) : 1; let x0, y0, fx, fy; if (t < 1) { const X = Math.max(0, Math.min(up.w - 1.001, (x + .5) / 2 - .5)), Y = Math.max(0, Math.min(up.h - 1.001, (y + .5) / 2 - .5)); x0 = X | 0; y0 = Y | 0; fx = X - x0; fy = Y - y0; }
    for (let q = 0; q < n; q++) { let v = k > 1e-4 ? a.c[i * n + q] / k : 0; if (t < 1) { const b = (y0 * up.w + x0) * n + q, d = up.w * n, u = (up.o[b] * (1 - fx) + up.o[b + n] * fx) * (1 - fy) + (up.o[b + d] * (1 - fx) + up.o[b + d + n] * fx) * fy; v = v * t + u * (1 - t); } o[i * n + q] = v; } } up = { o, w: a.w, h: a.h }; }
  return up.o;
}
const S = [200, 280];
/** the picture laid out on the card, what is behind her, and the two sheets of depth */
async function lay(c, pics, depth, pause) {
  const f = pics + (c.outfit ? 'o_' : '') + c.id, room = !c.outfit || c.step > 1, get = u => shared.bitmap(u).catch(e => { if (!u.startsWith(depth)) throw e; /* a card without its picture is none: then the printed one stays */ return null; }), [b, her, d] = await Promise.all([room ? get(f + '-b.webp') : null, c.cut ? get(f + '-f.webp') : null, get(depth + c.id + '.webp')]);
  const wide = c.place[0][2] > 950 && c.place.length < 2, A = wide ? 840 : 940, [art, x] = canvas(A, A * 1.4), k = A / 1000, put = (x, im, [X, Y, w], k) => im && x.drawImage(im, X * k, Y * k, w * k, w * 4 / 3 * k), P = c.place[0], Q = c.place[1] || P;
  x.imageSmoothingQuality = 'high'; if (!b) backdrop(x, c, k); put(x, b, P, k); const [far, y] = canvas(500, 700); y.drawImage(art, 0, 0, 500, 700); if (her) { if (!b || c.outfit) { x.save(); x.shadowColor = 'rgba(15,13,14,.5)'; x.shadowBlur = 26 * k; x.shadowOffsetY = 14 * k; put(x, her, Q, k); x.restore(); } else put(x, her, Q, k); }
  await pause(); // small copies to count with
  const small = f => { const [q, z] = canvas(...S, true); f(z, S[0] / 1000); return z.getImageData(0, 0, ...S).data; }, N = S[0] * S[1], dn = small((z, k) => put(z, d, Q, k)), df = her ? small((z, k) => put(z, d, P, k)) : dn, v = i => dn[i * 4] / 255, w = i => df[i * 4] / 255, near = new Float32Array(N), nf = new Float32Array(N); let m;
  if (her) { const al = small((z, k) => put(z, her, Q, k)); m = i => al[i * 4 + 3] / 255; } else m = d ? i => { const t = Math.max(0, Math.min(1, (v(i) - .40) / .20)); return t * t * (3 - 2 * t); } : () => 0;
  for (let i = 0; i < N; i++) { near[i] = m(i); nf[i] = her ? Math.max(0, Math.min(1, (w(i) - .42) / .14)) : near[i]; }
  const grow = (a, up, r) => { const o = new Float32Array(N); for (let y = 0; y < S[1]; y++) for (let x = 0; x < S[0]; x++) { let q = a[y * S[0] + x]; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.max(0, Math.min(S[0] - 1, x + i)), Y = Math.max(0, Math.min(S[1] - 1, y + j)), t = a[Y * S[0] + X]; q = up ? Math.max(q, t) : Math.min(q, t); } o[y * S[0] + x] = q; } return o; };
  await pause(); const inn = grow(near, false, 1); await pause(); const out = grow(nf, true, 2); await pause(); const F = fill(Float32Array.from({ length: N }, (_, i) => Math.max(0, Math.min(1, (v(i) - .56) / .44))), 1, inn.map((x, i) => +(x > .9 && dn[i * 4 + 3] > 250)), ...S); await pause(); const G = d ? fill(Float32Array.from({ length: N }, (_, i) => Math.min(1, w(i) / .44)), 1, out.map((x, i) => +(x < .1 && df[i * 4 + 3] > 250)), ...S) : new Float32Array(N).fill(.3);
  await pause(); const [low, l] = canvas(...S), id = l.createImageData(...S); for (let i = 0; i < N; i++) { id.data[i * 4] = (.08 + .92 * F[i]) * 255; id.data[i * 4 + 1] = (.08 + .92 * G[i]) * 255; id.data[i * 4 + 2] = near[i] * 255; id.data[i * 4 + 3] = 255; } l.putImageData(id, 0, 0);
  let bg = far; await pause(); if (!her) { const px = small(z => z.drawImage(art, 0, 0, ...S)), q = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) q[i * 3 + j] = px[i * 4 + j]; const wider = grow(near, true, 2); await pause(); const r = fill(q, 3, wider.map((x, i) => +(x < .08 && (!d || df[i * 4 + 3] > 250))), ...S); await pause(); const [e, z] = canvas(...S), im = z.createImageData(...S); for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) im.data[i * 4 + j] = r[i * 3 + j]; im.data[i * 4 + 3] = 255; } z.putImageData(im, 0, 0); bg = e; }
  await pause(); let hi = null; if (her) { const [e, z] = canvas(500, 700); put(z, her, Q, .5); hi = e; }
  b?.close?.(); her?.close?.(); d?.close?.(); return { art, bg, low, hi };
}
/** the plain outfits have no room: their own ink, with a pattern in it */
function backdrop(x, c, k) {
  x.save(); x.scale(k, k); x.fillStyle = c.ink; x.fillRect(0, 0, 1000, 1400); x.fillStyle = 'rgba(255,255,255,.26)'; const H = new Path2D('M-70 6C-72 -14 -68 -28 -66 -36L-62 -82L-22 -56Q0 -61 22 -56L62 -82L66 -36C68 -28 72 -14 70 6C66 48 36 66 0 66S-66 48 -70 6Z');
  if (c.step) { x.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, b = a + .1428; x.moveTo(500, 600); x.lineTo(500 + Math.sin(a) * 1500, 600 - Math.cos(a) * 1500); x.lineTo(500 + Math.sin(b) * 1500, 600 - Math.cos(b) * 1500); } x.fill(); }
  else for (let r = 0; r < 10; r++) for (let i = 0; i < 7; i++) { x.save(); x.translate(80 + i * 165 + (r % 2 ? 82 : 0), 70 + r * 142); x.scale(.52, .52); x.fill(H); x.restore(); } x.restore();
}
const breath = () => new Promise(r => setTimeout(r, 0));
/** what a card is made of, for card.js */
function parts(c, { pics, depth, dots, pause }) {
  let laid, plates; const own = x => pause().then(() => x) /* every picture goes to the chip in a moment of its own */, L = () => laid ||= lay(c, pics, depth, pause), P = () => plates ||= font(c.font).then(() => pause()).then(() => print(c, dots)), key = `own:${c.id}:${dots}:${c.line}:`, back = `own:back:${c.shape}:`; let bk; const B = () => bk ||= font(c.font).then(() => pause()).then(() => print({ print: 'back', shape: c.shape }, .8));
  return g => {
    const { gl } = g, T = gl.TEXTURE_2D, up = (id, im, mips) => { gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(T, id); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(T, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); wrap(gl, mips); }; let sheets, geo;
    const gone = t => !t.n || g.lost, made = async () => { const l = await L(), a = g.tex.get(key + 'art'); await a?.done; await pause(); if (!a || gone(a)) return null; sheets ||= (() => { const s = gl.createTexture(); up(s, l.low, false); return s; })(); return { l, a: a.id, sheets }; };
    return {
      tArt: [key + 'art', 'c', () => L().then(own).then(l => l.art)], tBg: [key + 'bg', 'c', () => L().then(own).then(l => l.bg)],
      tGeo: [key + 'geo', 'g', (g, t) => geo = made().then(m => { if (!m || gone(t)) return; const p = gpu(g), r = gl.createTexture(); pass(g, p.raw, r, 256, 358, true, [m.a], [1 / 420, 1 / 588]); pass(g, p.geo, t.id, 1600, 560, false, [null, m.sheets, r], [1, 1]); gl.deleteTexture(r); return null; })],
      tTex: [key + 'tex', 'g', (g, t) => geo.then(made).then(m => { const q = g.tex.get(key + 'geo'); if (!m || gone(t) || !q || gone(q)) return; let s = m.sheets; if (m.l.hi) { const [e, z] = canvas(500, 700); z.fillStyle = '#000'; z.fillRect(0, 0, 500, 700); z.drawImage(white(m.l.hi), 0, 0); s = gl.createTexture(); up(s, e, false); } pass(g, gpu(g).tex, t.id, 1400, 980, false, [m.a, s, q.id], [700, 980]); if (s !== m.sheets) gl.deleteTexture(s); gl.deleteTexture(m.sheets); sheets = null; return null; })],
      tInk: [key + 'ink', 'a', () => P().then(own).then(p => p.ink)], tMask: [key + 'mask', 'c', () => P().then(own).then(p => p.mask)], bInk: [back + 'ink', 'a', () => B().then(own).then(p => p.ink)], bMask: [back + 'mask', 'c', () => B().then(own).then(p => p.mask)]
    };
  };
}
const white = c => { const [e, z] = canvas(c.width, c.height); z.drawImage(c, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#fff'; z.fillRect(0, 0, c.width, c.height); return e; };
/** without a graphics chip: picture and print, flat, cut to its shape */
const flat = (c, o) => async () => { await font(c.font); const l = await lay(c, o.pics, o.depth, o.pause), cut = (p, art) => { const [e, x] = canvas(700, 980); x.save(); x.scale(.7, .7); x.clip(new Path2D(outline(c.shape))); if (art) x.drawImage(art, 0, 0, 1000, 1400); x.drawImage(p.ink, 0, 0, 1000, 1400); if (art && c.place[1] && !c.outfit) { x.save(); x.beginPath(); x.rect(16, 16, 968, 950); x.clip(); x.drawImage(l.hi, 0, 0, 1000, 1400); x.restore(); } if (art && c.eyes) for (const k of [-1, 1]) { const X = 500 + k * 107; x.fillStyle = '#0f0d0e'; x.beginPath(); x.ellipse(X, 1096, 22, 50, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X - 9, 1076, 10, 0, 7); x.fill(); } x.restore(); return e; }; return [cut(print(c, .7), l.art), cut(print({ print: 'back', shape: c.shape }, .7))]; };

export function mountOwned(canvas, id, { pics = './l/', depth = './d/', lines = {}, font: url, dots = 1, pause = breath, sheets = './nine/', sins = './sin/', ...rest } = {}) {
  const n = NINE.get(id) || SIN.get(id); if (n) return mountCard(canvas, n, { ...rest, assets: SIN.has(id) ? sins : sheets }); // printed ahead
  const c = owned(id, lines[id] || ''); if (!c) throw Error('no such card: ' + id); c.font = url; c.living = living(item(id)); [c.pic, c.her] = [c.place[0], c.place[1] || c.place[0]].map(([x, y, w]) => [x / 1000, y / 1400, 1000 / w, 1050 / w]); const o = { pics, depth, dots, pause }; return mountCard(canvas, c, { ...rest, source: parts(c, o), plain: flat(c, o) });
}
/** the chip, once its first program is built */
export const awake = shared.wake;
