// Pepper, alive: one picture of her, bent a little in every frame by a small WebGL program. The same for every outfit, no art of its own.
// Under the canvas her plain picture stays where it is. It is hidden only while the canvas shows her, and it is all there is whenever that can't be.
import { $ } from '../lib/dom.js';
import { clamp, easeInOut } from '../lib/math.js';
import { randomBetween } from '../lib/random.js';
import { startShader } from '../lib/webgl.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { EYES } from '../data/pepper-eyes.js';
import { pacer } from '../graphics/draw-pace.js';
import { box, fx, later } from './springs.js';
const { app, moves } = ui,
  MOST = 9e5,
  KEEP = 3; // dots she is drawn with at most, and pictures the chip holds: 8 MB each
export const rig = (() => {
  const VS =
    'attribute vec2 p;uniform vec4 w;varying vec2 P;void main(){P=(w.xy+vec2(p.x*.5+.5,.5-p.y*.5)*w.zw)*vec2(500.,629.);gl_Position=vec4(p,0,1);}';
  // w: the part of the picture that is drawn. e0, e1: her eyes. fur: her lids. g: where she looks. br: breath. With everything at 0 it is the plain picture, dot for dot
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
  varying vec2 P;uniform sampler2D T;uniform vec4 e0,e1;uniform vec3 fur;uniform vec2 g,ear,tail;uniform float br,tilt,lid,head;
  vec2 rot(vec2 p,vec2 c,float a){p-=c;float s=sin(a),k=cos(a);return vec2(p.x*k-p.y*s,p.x*s+p.y*k)+c;}
  vec4 tx(vec2 p){return texture2D(T,p/vec2(500.,629.));}
  // the rim of an eye stays, what is in it moves; the lid is as dark as the fur around it and ends in a line of lashes
  vec4 eye(vec4 c,vec2 s,vec4 e){vec2 d=(s-e.xy)/e.zw;float r=dot(d,d);if(r>1.4)return c;if(r<1.)c=tx(s-g*e.zw*vec2(.36,.22)*(1.-r));if(lid<.02)return c;
    float x=d.x*d.x,up=(-1.25+2.75*lid-.28*(1.-x))-d.y;c=mix(c,vec4(fur*mix(1.,.55,smoothstep(.22,.06,up)*(1.-smoothstep(.75,.95,lid))),1.),smoothstep(-.05,.05,up)*smoothstep(1.34,1.1,r));
    float top=d.y+.42-.72*x,low=-.02+.42*x-d.y,in_=smoothstep(1.,.9,abs(d.x));c.rgb*=1.-.6*smoothstep(-.22,-.05,top)*smoothstep(.05,-.05,top)*in_*smoothstep(.86,1.,lid);
    return mix(c,vec4(.88,.93,.28,1.),smoothstep(-.05,.05,min(top,low))*in_*smoothstep(.86,1.,lid));}
  // an ear: all that lies outside the line from its tip down its inner edge. What she wears between the ears stays
  float side(vec2 p){return smoothstep(22.,-1.,dot(p-vec2(168.,96.),vec2(.8,-.6)))*smoothstep(198.,165.,p.y);}
  void main(){vec2 s=P;float bell=(P.y-345.)/80.;s.y+=br*3.2*smoothstep(420.,190.,P.y);s.x=250.+(s.x-250.)/(1.+br*.017*exp(-bell*bell));
    s+=smoothstep(315.,395.,s.x)*smoothstep(270.,345.,s.y)*tail;
    float m=smoothstep(338.,262.,s.y)*head;s=rot(s,vec2(248.,312.),-tilt*m);s-=m*g*vec2(7.,5.);vec2 f=s-vec2(248.,247.);s-=m*g*vec2(9.,6.)*exp(-dot(f,f)/9000.);
    s=rot(s,vec2(190.,190.),side(s)*ear.x);s=rot(s,vec2(306.,190.),side(vec2(496.-s.x,s.y))*ear.y);
    gl_FragColor=eye(eye(tx(s),s,e0),s,e1);}`;
  const MID = [[208, 243, 23, 22], [286, 242, 23, 22], [0, 0, 1, 1], [32, 28, 25], [0, 0], 1],
    NAMES = ['w', 'e0', 'e1', 'fur', 'g', 'ear', 'tail', 'br', 'tilt', 'lid', 'head'],
    tex = new Map(),
    bad = new Set(),
    pace = pacer('pep');
  let cv = null,
    gl = null,
    U = null,
    lost = 0,
    lives = 3; // the chip can take everything back at any time, on iPhones whenever the app was away
  let nap = 0,
    dozed = false,
    busy = false,
    beat = 0,
    was = 0;
  let host = null,
    page = null,
    src = '',
    her = MID,
    raf = 0,
    shown = 0,
    last = 0,
    tick = 0,
    amp = 0,
    lit = 0,
    wants = null,
    turn = 0,
    W = 0,
    H = 0,
    bw = 1,
    bh = 1,
    win = [0, 0, 1, 1];

  /* ---------- the chip ---------- */
  function build() {
    U = null;
    tex.clear();
    if (!gl || gl.isContextLost()) return false;
    const P = gl.createProgram();
    for (const [k, s] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ]) {
      gl.attachShader(P, startShader(gl, k, s));
    }
    gl.bindAttribLocation(P, 0, 'p');
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) {
        lives = 0;
        console.warn(gl.getProgramInfoLog(P));
      }
      return false;
    }
    gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(NAMES.map(k => [k, gl.getUniformLocation(P, k)]));
    return true;
  }
  /** Is there a chip to draw with? Asked before every use; a lost one that doesn't come back by itself is replaced, a few times. */
  function chip() {
    if (U && !gl.isContextLost()) return true;
    if (lives < 1 || (lost && performance.now() - lost < 3000)) return false;
    lives--;
    cv?.remove();
    const c = (cv = Object.assign(document.createElement('canvas'), { className: 'rig' }));
    lost = 0;
    c.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      if (c !== cv) return;
      lost = performance.now();
      U = null;
      tex.clear();
      stop();
    });
    c.addEventListener('webglcontextrestored', () => {
      if (c !== cv) return;
      lost = 0;
      if (build() && moves.on) mount(mine());
    });
    try {
      gl = c.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        failIfMajorPerformanceCaveat: !globalThis.pdSoft,
      });
      if (gl && !globalThis.pdSoft && drawn(gl)) gl = null;
    } catch {
      gl = null;
    }
    if (!gl) {
      lives = 0;
      return false;
    }
    return (fx.chip = build()); // no chip: a computer that would draw her with its processor keeps the plain picture. pdSoft is for tests
  }
  /** Chrome says yes to the question above even when its own processor would do the drawing: then every frame has to be fetched back by the page itself, 8 ms of a 16 ms frame and more. So it is asked by name. */
  const drawn = g => {
    const e = g.getExtension('WEBGL_debug_renderer_info');
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(
      String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)),
    );
  };
  function upload(s, img, flat) {
    while (gl.getError() && !gl.isContextLost());
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !flat);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (gl.getError()) throw 0;
    } catch {
      gl.deleteTexture(x);
      return false;
    }
    tex.set(s, x);
    for (const [k, o] of tex) {
      if (tex.size <= KEEP) break;
      if (k !== s && k !== src) {
        tex.delete(k);
        gl.deleteTexture(o);
      }
    }
    return true;
  }
  /** A picture the chip hasn't seen is unpacked beside the tap, never inside it. Until then the plain one shows, and after a failure for good. */
  async function fetched(h, img, s) {
    const my = ++turn,
      ok = () => my === turn && moves.on && h.isConnected && ui.cur.contains(h);
    wants = h;
    let b = null;
    try {
      if (!img.complete || !img.naturalWidth)
        await new Promise((r, no) => {
          img.addEventListener('load', r, { once: true });
          img.addEventListener('error', no, { once: true });
        });
      if (!ok()) return;
      try {
        const r = await fetch(s);
        if (!r.ok) throw 0;
        b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply' });
      } catch {
        b = null;
        await img.decode();
      } // no line, or an old browser: the picture on the page will do
      for (let ms; ok() && (ms = ui.moving());) await new Promise(r => later(r, ms + 20)); // eight MB for the chip, not while a page is on its way
      if (!ok() || !chip()) return;
      if (!upload(s, b || img, !!b)) {
        if (!gl.isContextLost()) bad.add(s);
        return;
      }
      wants = null;
      mount(h);
    } catch {
    } finally {
      b?.close?.();
      if (my === turn) {
        wants = null;
        if (!h.isConnected && moves.on) mount(mine());
      }
    }
  }

  /* ---------- how she feels. In steps of a sixtieth of a second, so she is the same on every screen ---------- */
  const st = {
    g: [0, 0],
    to: [0, 0],
    tilt: 0,
    tiltTo: 0,
    ear: [0, 0],
    earV: [0, 0],
    lid: 0,
    blink: -1e4,
    shut: 0,
    sleepy: 0,
    happy: false,
    held: 0,
    next: 1500,
    flick: 2600,
    wander: 0,
    breath: 0,
    wag: 0,
  };
  let eyeing = null,
    spot = null,
    spotted = 0;
  function step(now) {
    const s = st.sleepy,
      k = now < st.held ? 0.2 : 0.085;
    for (const i of [0, 1]) {
      st.g[i] += (st.to[i] - st.g[i]) * k;
      st.earV[i] = (st.earV[i] - st.ear[i] * 0.24) * 0.8;
      st.ear[i] += st.earV[i];
    }
    st.tilt += (st.tiltTo - st.tilt) * 0.07;
    st.lid += ((st.happy || now < st.shut ? 1 : s ? 0.52 : 0) - st.lid) * 0.35;
    st.breath = (st.breath + (s ? 1.5 : 2.3) / 60) % 6.2832;
    st.wag = (st.wag + 1.25 / 60) % 6.2832;
    amp = Math.min(1, amp + 1 / 36);
    lit += ((host.classList.contains('alive') ? 1 : 0) - lit) * 0.05; // the light on a fine outfit in the wardrobe (outfit-world.js) lies where the picture has it, so there her head turns half as far
  }
  function mood(now) {
    if (now > st.next) {
      st.blink = now;
      st.next = now + (Math.random() < 0.22 ? 260 : randomBetween(1700, 4600));
    }
    if (now > st.flick) {
      if (!st.sleepy) {
        const i = Math.random() < 0.5 ? 0 : 1;
        st.earV[i] = (i ? 1 : -1) * randomBetween(0.09, 0.13);
      }
      st.flick = now + randomBetween(1800, 5200);
    }
    if (now < st.held) {
      if (eyeing) gaze(now);
    } else {
      eyeing = null;
      if (now > st.wander) {
        st.to = st.sleepy ? [0, 0.4] : Math.random() < 0.35 ? [0, 0] : [randomBetween(-1, 1), randomBetween(-0.6, 0.7)];
        st.tiltTo = st.sleepy ? 0.02 : randomBetween(-0.045, 0.045);
        st.wander = now + randomBetween(1100, 2600);
      }
    }
  }
  /** Where she is on the glass is measured here, at the start of a frame and a few times a second, not on every move of a finger. */
  function gaze(now) {
    if (!spot || now - spotted > 350) {
      spotted = now;
      const r = host.getBoundingClientRect(),
        a = app.getBoundingClientRect();
      spot = [r.left + r.width * 0.496, r.top + r.height * 0.39, r.width * 0.42, r.height * 0.4, a.left, a.top];
    }
    const [x, y, inApp] = eyeing,
      dx = (x + (inApp ? spot[4] : 0) - spot[0]) / spot[2],
      dy = (y + (inApp ? spot[5] : 0) - spot[1]) / spot[3];
    st.to = [clamp(dx, -1.15, 1.15), clamp(dy, -0.9, 1.1)];
    st.tiltTo = clamp(dx, -1, 1) * 0.05;
  }

  /* ---------- drawing ---------- */
  const covered = () => document.hidden || page?.inert || !$('#sheet').hidden,
    wake = () => {
      if (host && !raf && !nap && !covered()) {
        tick = last = 0;
        raf = requestAnimationFrame(draw);
        awake();
      } else if (covered()) rouse();
    };
  const cover = new MutationObserver(wake),
    size = new ResizeObserver(() => {
      if (host && (host.offsetWidth !== W || host.offsetHeight !== H)) {
        frame();
        paint(performance.now());
      }
    });
  document.addEventListener('visibilitychange', wake);
  function draw(now) {
    raf = 0;
    if (!host) return;
    if (!moves.on || page.hidden) return stop();
    if (!host.isConnected) {
      stop();
      return mount(mine());
    }
    if (covered()) return;
    if (!dozed) pace.frame((beat += now - was), 'pep');
    was = now;
    dozed = false; // the pacer counts the frames that came right after another
    if (busy && now - last < 34) {
      busy = false;
      raf = requestAnimationFrame(draw);
      return;
    }
    busy = false; // a finger just did something: this frame is for that, she is drawn in the next one
    if (shown > 1 && !host.classList.contains('rigged')) host.classList.add('rigged'); // her plain picture goes once the live one has been on the glass, which at first is the same
    mood(now);
    if (!tick || now - tick > 250) tick = now - 16.7;
    for (; now - tick > 8.4; tick += 16.667) step(now);
    // a blink, a glance, an ear: every frame. Only breathing, half of them looks the same. More than 60 a second is for nobody
    const quick =
      amp < 1 ||
      now - st.blink < 210 ||
      Math.abs((st.happy || now < st.shut ? 1 : st.sleepy ? 0.52 : 0) - st.lid) > 0.01 ||
      Math.abs(st.earV[0]) + Math.abs(st.earV[1]) > 0.002 ||
      Math.abs(st.to[0] - st.g[0]) + Math.abs(st.to[1] - st.g[1]) > 0.12;
    if (quick) raf = requestAnimationFrame(draw);
    else
      nap = setTimeout(() => {
        nap = 0;
        dozed = true;
        raf = requestAnimationFrame(draw);
      }, 20); // not even asked for the frames she isn't drawn in
    if (now - last >= (quick ? 9 : 30)) paint((last = now));
  }
  function paint(now) {
    const x = tex.get(src);
    if (!x || !U) return stop();
    const d = dense(),
      w = Math.max(1, Math.round(bw * d)),
      h = Math.max(1, Math.round(bh * d));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const b = (now - st.blink) / 190,
      L = Math.min(1, Math.max(b < 1 && b > 0 ? Math.sin(b * Math.PI) * 1.25 : 0, st.lid)),
      [l, r, , fur, ears, head] = her,
      a = easeInOut(amp),
      ear = i => clamp(st.ear[i], -0.17, 0.17) * ears[i] * a;
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.uniform4f(U.w, ...win);
    gl.uniform4f(U.e0, ...l);
    gl.uniform4f(U.e1, ...r);
    gl.uniform3f(U.fur, fur[0] / 255, fur[1] / 255, fur[2] / 255);
    gl.uniform2f(U.g, st.g[0] * a, st.g[1] * a);
    gl.uniform2f(U.ear, ear(0), ear(1));
    gl.uniform2f(U.tail, Math.cos(st.wag) * 3 * a, Math.sin(st.wag) * 6 * a);
    gl.uniform1f(U.br, (0.5 + 0.5 * Math.sin(st.breath)) * a);
    gl.uniform1f(U.tilt, st.tilt * a);
    gl.uniform1f(U.lid, L);
    gl.uniform1f(U.head, head * (1 - 0.5 * lit));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    shown++;
  }
  /** Dots for each CSS pixel. Never so few that the picture is made more than twice as small at once, which would flicker. */
  const dense = () => Math.min(Math.max(pace.dots('pep'), 620 / W), Math.sqrt(MOST / (bw * bh)));
  /** Draws only the part of her picture that isn't empty and that the screen shows, and a little around it for when she hops. */
  function frame() {
    W = host.offsetWidth;
    H = host.offsetHeight;
    if (!W || !H) return false;
    const [a, b, c, d] = her[2],
      clip = host.closest('.count,.poster,.scr'),
      board = clip.matches('.count');
    let x = 0,
      y = 0;
    for (let e = host; e && e !== clip && clip.contains(e); e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    const top = clip.closest('#pager') ? 0.03 : 1; // over a word that moves with the scrolling Chrome cut her ears off, unless the canvas starts well above it
    const m = board ? 9 : 0.1,
      x0 = Math.max(0, a - 0.02, -x / W - m),
      y0 = Math.max(0, Math.min(b - 0.02, top), -y / H - 0.13),
      x1 = Math.min(1, c + 0.02, (clip.clientWidth - x) / W + m),
      y1 = Math.min(1, d + 0.02, (clip.clientHeight - y) / H + 0.13);
    if (x1 <= x0 || y1 <= y0) return false;
    win = [x0, y0, x1 - x0, y1 - y0];
    bw = win[2] * W;
    bh = win[3] * H;
    cv.style.cssText = `left:${x0 * 100}%;top:${y0 * 100}%;width:${win[2] * 100}%;height:${win[3] * 100}%`;
    if (board) {
      const X = ((0.79 - x0) / win[2]) * 100,
        Y = ((0.46 - y0) / win[3]) * 100;
      cv.style.clipPath = `polygon(0 0,100% 0,100% ${Y}%,${X}% ${Y}%,${X}% 100%,0 100%)`;
    }
    return true; // as the plain one on the board is cut in play.css
  }
  function stop() {
    turn++;
    wants = null;
    cancelAnimationFrame(raf);
    clearTimeout(nap);
    raf = nap = 0;
    cover.disconnect();
    size.disconnect();
    rouse();
    host?.classList.remove('rigged');
    cv?.remove();
    host = page = null;
  }
  /** Moves her into this .pep. */
  function mount(h) {
    if (!moves.on || !h || h === host || h === wants) return;
    const img = [...h.querySelectorAll('img')].find(i => !/-s\.webp/.test(i.src)),
      s = img?.getAttribute('src');
    if (!s || bad.has(s) || !chip()) return stop();
    const live = host?.classList.contains('rigged') && s === src && amp;
    if (!tex.has(s)) {
      stop();
      fetched(h, img, s);
      return;
    }
    stop();
    host = h;
    page = h.closest('.scr');
    src = s;
    her = EYES[s.replace(/^.*\/|\..*$/g, '')] || MID;
    const v = tex.get(s);
    tex.delete(s);
    tex.set(s, v);
    if (!frame()) return stop();
    amp = live || 0;
    lit = 0;
    if (!live) st.lid = 0;
    st.sleepy = 0;
    spot = null;
    shown = tick = last = 0;
    [...h.querySelectorAll('img')].pop().after(cv);
    paint(performance.now());
    if (!host) return;
    cover.observe(page, { attributes: true, attributeFilter: ['inert', 'hidden'] });
    cover.observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'] });
    /* the page gets inert only when the sheet lies still */ size.observe(h);
    wake();
  }
  /** Where she looks: at a point of the app, or of the window. */
  function look(x, y, ms = 1400, inApp = true) {
    if (!host) return;
    eyeing = [x, y, inApp];
    st.held = performance.now() + ms;
  }
  return {
    knows: h => tex.has([...h.querySelectorAll('img')].pop()?.getAttribute('src')),
    mount,
    stop,
    look,
    st,
    get host() {
      return host;
    },
    get up() {
      return !!(raf || nap);
    },
    give() {
      busy = true;
    },
    blink: () => {
      st.blink = performance.now();
    },
    squeeze: ms => {
      st.shut = performance.now() + ms;
    },
    flick: (a = 0.16) => {
      st.earV = [-a, a];
    },
  };
})();
/** The Pepper of the screen in front. */
export function mine() {
  const c = ui.cur;
  return c.id === 'home' ? $('.poster.on .pep') : c.querySelector('.pep');
}

/* ---------- what she notices ---------- */
let held = false; // a finger that rests on the glass keeps her eyes on it
const see = e => {
  if (!moves.on) return;
  rig.give();
  rig.look(e.clientX, e.clientY, held ? 6e4 : 1400, false);
  awake();
};
addEventListener('pointermove', see, { passive: true });
addEventListener(
  'pointerdown',
  e => {
    held = true;
    see(e);
  },
  { passive: true },
);
for (const k of ['pointerup', 'pointercancel'])
  addEventListener(
    k,
    () => {
      if (held) {
        held = false;
        rig.st.held = Math.min(rig.st.held, performance.now() + 1400);
      }
    },
    { capture: true, passive: true },
  );
addEventListener(
  'keydown',
  () => {
    if (moves.on) awake();
  },
  { passive: true },
);
new MutationObserver(() => {
  rig.st.happy = !!$('.petted');
}).observe($('#pager'), { subtree: true, attributes: true, attributeFilter: ['class'] });

/* ---------- dozing off, after 14 seconds without a touch ---------- */
const DOZE = 14000;
let touched = 0,
  dozeT = 0,
  zz = 0;
function rouse() {
  clearInterval(zz);
  zz = 0;
  if (rig.st.sleepy) {
    rig.st.sleepy = 0;
    return true;
  }
}
/** Somebody is there. One timer for however many moves of a finger. */
export function awake() {
  touched = performance.now();
  if (rouse()) rig.flick(0.2);
  dozeT ||= later(tired, DOZE);
}
function tired() {
  dozeT = 0;
  const rest = DOZE - (performance.now() - touched);
  if (!moves.on || !rig.up || held || !/^(play|home)$/.test(ui.cur.id)) {
    if (held) awake();
    return;
  }
  if (rest > 30) {
    dozeT = later(tired, rest);
    return;
  }
  rig.st.sleepy = 1;
  zz = setInterval(() => {
    if (!rig.up || !rig.st.sleepy) return rouse();
    const r = box(rig.host),
      x = r.x + r.w * 0.66,
      y = r.y + r.h * 0.24;
    fx.add(1900, (g, k) => {
      if (!rig.up) return;
      g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      g.translate(x + Math.sin(k * 7) * 9 + k * 24, y - 66 * k);
      g.rotate(-0.15);
      g.font = `900 ${18 + 16 * k}px Anybody,sans-serif`;
      g.lineWidth = 6;
      g.lineJoin = 'round';
      g.strokeStyle = '#0f0d0e';
      g.fillStyle = '#fff';
      g.strokeText('Z', 0, 0);
      g.fillText('Z', 0, 0);
    });
  }, 900);
}
E.on('win', awake);
