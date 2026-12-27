// Pepper, alive: one picture of her, bent a little in every frame by a small WebGL program. The same for every outfit, no art of its own.
import { E } from './engine.js';
import * as ui from './ui.js';
import { EYES } from './eyes.js';
import { $, box, burst, clamp, fx, go, later, rnd } from './moves.js';
const { app, moves } = ui, MOST = 9e5; // dots she is drawn with at most
/* ---------- Pepper, alive: one picture, bent a little in every frame. The same for all 28 outfits, no new art ---------- */
export const rig = (() => {
  const VS = 'attribute vec2 p;uniform vec4 w;varying vec2 P;void main(){P=(w.xy+vec2(p.x*.5+.5,.5-p.y*.5)*w.zw)*vec2(500.,629.);gl_Position=vec4(p,0,1);}';
  const FS = `precision highp float;varying vec2 P;uniform sampler2D T;uniform vec4 e0,e1;uniform vec2 g,ear;uniform float br,tilt,lid,t;
  vec2 rot(vec2 p,vec2 c,float a){p-=c;float s=sin(a),k=cos(a);return vec2(p.x*k-p.y*s,p.x*s+p.y*k)+c;}
  vec4 tx(vec2 p){return texture2D(T,p/vec2(500.,629.));}
  vec4 eye(vec4 c,vec2 s,vec4 e){vec2 d=(s-e.xy)/e.zw;float r=dot(d,d);if(r>1.45)return c;
    vec2 q=s-g*vec2(9.,5.)*max(0.,1.-r*.8);if(r<1.)c=tx(q);
    float y=-1.25+2.75*lid-.28*(1.-d.x*d.x);float on=smoothstep(.06,-.06,d.y-y)*smoothstep(1.42,1.2,r)*step(.02,lid);
    vec4 fur=tx(vec2(mix(e.x,s.x,.75),e.y-e.w*(1.75+.2*d.y)));c=mix(c,fur,on);
    float arc=abs(d.y-(-.12+.62*d.x*d.x));c=mix(c,vec4(.86,.92,.3,1.),smoothstep(.17,.09,arc)*smoothstep(.95,.85,abs(d.x))*smoothstep(.86,.98,lid));return c;}
  void main(){vec2 s=P;float bell=(P.y-345.)/80.;s.y+=br*3.2*smoothstep(420.,190.,P.y);s.x=250.+(s.x-250.)/(1.+br*.017*exp(-bell*bell));
    float tm=smoothstep(315.,395.,s.x)*smoothstep(270.,345.,s.y);s+=tm*vec2(cos(t*1.25)*3.,sin(t*1.25)*6.);
    float m=smoothstep(338.,262.,s.y);s=rot(s,vec2(248.,312.),-tilt*m);s-=m*g*vec2(7.,5.);vec2 f=s-vec2(248.,247.);s-=m*g*vec2(9.,6.)*exp(-dot(f,f)/9000.);
    float a=smoothstep(196.,150.,s.y)*smoothstep(62.,30.,abs(s.x-170.));s=rot(s,vec2(188.,196.),a*ear.x);a=smoothstep(196.,150.,s.y)*smoothstep(62.,30.,abs(s.x-328.));s=rot(s,vec2(312.,196.),a*ear.y);
    if(s.x<0.||s.y<0.||s.x>500.||s.y>629.){gl_FragColor=vec4(0.);return;}vec4 c=tx(s);c=eye(c,s,e0);c=eye(c,s,e1);gl_FragColor=c;}`;
  const cv = Object.assign(document.createElement('canvas'), { className: 'rig' }), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }), tex = new Map(), eyes = new Map(); let U = null, wants = null, host = null, src = '', raf = 0, win = [0, 0, 1, 1], bw = 1, bh = 1;
  if (gl) { const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(x)); gl.attachShader(P, x); }, P = gl.createProgram(); sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS); gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(P, 'p'), 2, gl.FLOAT, false, 0, 0); U = {}; for (const k of ['w', 'e0', 'e1', 'g', 'ear', 'br', 'tilt', 'lid', 't']) U[k] = gl.getUniformLocation(P, k); }
  /** Where the eyes are in each outfit's picture: measured when the game is built. */
  const mid = [[208, 243, 25, 24], [286, 242, 25, 24]];
  function upload(s, img) { if (tex.has(s)) return tex.get(s); const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); eyes.set(s, EYES[s.replace(/^.*\/|\..*$/g, '')] || mid); tex.set(s, x); if (tex.size > 5) { const [k, o] = tex.entries().next().value; tex.delete(k); gl.deleteTexture(o); } return x; }
  const st = { q: 1, g: [0, 0], to: [0, 0], tilt: 0, tiltTo: 0, ear: [0, 0], earV: [0, 0], lid: 0, blink: -1e4, shut: 0, sleepy: 0, happy: false, held: 0, next: 1500, flick: 2600, wander: 0, t0: performance.now() };
  function draw(now) {
    raf = 0; if (!host) return; if (!host.isConnected || !moves.on) return stop(); raf = requestAnimationFrame(draw); if (document.hidden || host.closest('[inert]')) return;
    const t = now - st.t0;
    if (t > st.next) { st.blink = now; st.next = t + (Math.random() < .22 ? 260 : rnd(1700, 4600)); }
    if (t > st.flick) { const i = Math.random() < .5 ? 0 : 1; st.earV[i] = (i ? 1 : -1) * rnd(.09, .13); st.flick = t + rnd(1800, 5200); }
    if (now > st.held && t > st.wander) { st.to = Math.random() < .35 ? [0, 0] : [rnd(-1, 1), rnd(-.6, .7)]; st.tiltTo = rnd(-.045, .045); st.wander = t + rnd(1100, 2600); }
    const k = now < st.held ? .2 : .085; for (const i of [0, 1]) { st.g[i] += (st.to[i] - st.g[i]) * k; st.earV[i] += (-st.ear[i] * .24); st.earV[i] *= .8; st.ear[i] += st.earV[i]; } st.tilt += (st.tiltTo - st.tilt) * .07;
    const b = (now - st.blink) / 190, bl = b < 1 && b > 0 ? Math.sin(b * Math.PI) * 1.25 : 0, want = st.happy || now < st.shut ? 1 : st.sleepy ? .52 : 0; st.lid += (want - st.lid) * .35; const L = Math.min(1, Math.max(bl, st.lid)), e = eyes.get(src);
    gl.viewport(0, 0, cv.width, cv.height); gl.bindTexture(gl.TEXTURE_2D, tex.get(src)); gl.uniform4f(U.w, ...win); gl.uniform4f(U.e0, ...e[0]); gl.uniform4f(U.e1, ...e[1]); const q = st.q += ((host.classList.contains('alive') ? .22 : 1) - st.q) * .12; /* world.js lays its light over the plain picture: under it she holds almost still, or the light would miss her */ gl.uniform2f(U.g, st.g[0] * q, st.g[1] * q); gl.uniform2f(U.ear, st.ear[0] * q, st.ear[1] * q); gl.uniform1f(U.br, .5 + .5 * Math.sin(t / 1000 * (st.sleepy ? 1.5 : 2.3))); gl.uniform1f(U.tilt, st.tilt * q); gl.uniform1f(U.lid, L); gl.uniform1f(U.t, t / 1000 % 600); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (cv.parentNode === host && !host.classList.contains('rigged')) host.classList.add('rigged');
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; host?.classList.remove('rigged'); if (cv.parentNode) cv.remove(); host = null; }
  /** Moves her into this .pep. What is on the screen is measured, so only that part is drawn. */
  function mount(h) {
    if (!gl || !moves.on || !h || h === host) return; const img = h.querySelector('img'); if (!img) return; const s = img.getAttribute('src');
    if (!img.complete || !img.naturalWidth) { img.addEventListener('load', () => { if (h.isConnected && ui.cur.contains(h)) mount(h); }, { once: true }); return; }
    // a picture the program hasn't seen is unpacked beside the tap, never inside it; until then the plain picture shows
    if (!tex.has(s)) { stop(); wants = h; fetch(s).then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'premultiply' })).catch(() => createImageBitmap(img, { premultiplyAlpha: 'premultiply' })).then(b => { try { upload(s, b); } catch { return; } b.close(); if (wants === h && h.isConnected && ui.cur.contains(h)) mount(h); }, () => {}); return; }
    wants = null; stop(); host = h; src = s; upload(s, img); const v = tex.get(s); tex.delete(s); tex.set(s, v);
    const W = h.offsetWidth, H = h.offsetHeight, wide = h.closest('#watch,#end') ? null : box(h), cur = ui.cur.getBoundingClientRect(), off = wide && h.closest('.poster') ? 0 : 0;
    let x0 = .06, x1 = .98, y0 = .03, y1 = .8; if (wide && h.closest('#home')) { const p = h.closest('.poster').getBoundingClientRect(), r = h.getBoundingClientRect(); x0 = Math.max(x0, (p.left - r.left) / r.width - .01); x1 = Math.min(x1, (p.right - r.left) / r.width + .01); }
    win = [x0, y0, x1 - x0, y1 - y0]; bw = win[2] * W; bh = win[3] * H; const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MOST / (bw * bh))); cv.width = Math.max(1, bw * d | 0); cv.height = Math.max(1, bh * d | 0);
    cv.style.cssText = `left:${x0 * 100}%;top:${y0 * 100}%;width:${win[2] * 100}%;height:${win[3] * 100}%`; h.append(cv); st.sleepy = 0; draw(performance.now());
  }
  /** Where she looks, in app coordinates. */
  function look(x, y, ms = 1400) { if (!host) return; const r = box(host), dx = (x - (r.x + r.w * .496)) / (r.w * .42), dy = (y - (r.y + r.h * .39)) / (r.h * .4); st.to = [clamp(dx, -1.15, 1.15), clamp(dy, -.9, 1.1)]; st.tiltTo = clamp(dx, -1, 1) * .05; st.held = performance.now() + ms; }
  return { knows: h => tex.has(h.querySelector('img')?.getAttribute('src')), mount, stop, look, st, get host() { return host; }, blink: () => { st.blink = performance.now(); }, squeeze: ms => { st.shut = performance.now() + ms; }, flick: (a = .16) => { st.earV = [-a, a]; } };
})();
app.addEventListener('pointermove', e => { if (moves.on) { const a = app.getBoundingClientRect(); rig.look(e.clientX - a.left, e.clientY - a.top); awake(); } }, { passive: true });
app.addEventListener('pointerdown', e => { if (moves.on) { const a = app.getBoundingClientRect(); rig.look(e.clientX - a.left, e.clientY - a.top); awake(); } }, { passive: true });
new MutationObserver(() => { rig.st.happy = !!$('.petted'); }).observe($('#pager'), { subtree: true, attributes: true, attributeFilter: ['class'] });
let dozeT = 0, zz = 0; export function awake() { clearTimeout(dozeT); clearInterval(zz); if (rig.st.sleepy) { rig.st.sleepy = 0; rig.flick(.2); } dozeT = later(() => { if (!rig.host || !moves.on || !/^(play|home)$/.test(ui.cur.id)) return; rig.st.sleepy = 1; zz = setInterval(() => { if (!rig.host || !rig.st.sleepy) return clearInterval(zz); const r = box(rig.host), x = r.x + r.w * .66, y = r.y + r.h * .24; fx.add(1900, (g, k) => { g.globalAlpha = k > .75 ? (1 - k) * 4 : 1; g.translate(x + Math.sin(k * 7) * 9 + k * 24, y - 66 * k); g.rotate(-.15); g.font = `900 ${18 + 16 * k}px Anybody,sans-serif`; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#0f0d0e'; g.fillStyle = '#fff'; g.strokeText('Z', 0, 0); g.fillText('Z', 0, 0); }); }, 900); }, 14000); }
/** The Pepper of the screen in front. */
export const mine = () => { const c = ui.cur; return c.id === 'home' ? $('.poster.on .pep') : c.querySelector('.pep'); };
E.on('win', () => clearTimeout(dozeT));
