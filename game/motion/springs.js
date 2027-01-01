// What all motion is made of: springs, and one canvas for whatever flies. Only transforms and opacity are moved, so the browser runs it by itself.
// The rule for everything in here: what a tap asked for is on the screen first. Motion plays on top of it, takes no taps, and the next tap ends it.
import { moves } from '../ui/screens.js';
export const $ = s => document.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)],
  app = $('#app'),
  html = document.documentElement;
export const box = e => {
  const a = app.getBoundingClientRect(),
    r = e.getBoundingClientRect();
  return {
    x: r.left - a.left,
    y: r.top - a.top,
    w: r.width,
    h: r.height,
    cx: r.left - a.left + r.width / 2,
    cy: r.top - a.top + r.height / 2,
  };
};
export const later = (fn, ms) => setTimeout(fn, ms),
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mix = (a, b, k) => a + (b - a) * k;

/* ---------- springs, written out as CSS easings, so the browser runs them by itself ---------- */
const spring = (z, w = 1) => {
  const p = [];
  for (let i = 0; i <= 32; i++) {
    const t = (i / 32) * 5.2 * w,
      d = Math.sqrt(1 - z * z);
    p.push(
      i === 32
        ? 1
        : +(1 - Math.exp(-z * t * 1.6) * (Math.cos(d * t * 1.6) + (z / d) * Math.sin(d * t * 1.6))).toFixed(4),
    );
  }
  return `linear(${p.join(',')})`;
};
export const OK = CSS.supports('transition-timing-function', 'linear(0,1)'),
  SOFT = OK ? spring(0.72) : 'cubic-bezier(.2,1.3,.4,1)',
  BOUNCY = OK ? spring(0.46, 1.15) : 'cubic-bezier(.2,1.7,.4,1)',
  OUT = 'cubic-bezier(.2,.8,.2,1)';
/** Safari can't hand linear(...) to the part of it that moves things by itself: the page has to do it, and an iPhone shows what the page does at 60 pictures a second, not at 120. So there a spring is written into the frames, point by point, and the browser runs those alone.
    In CSS, where frames can't be written, it gets the nearest curve. window.pdSafari = true does the same in Chrome, for tests. */
const PLAIN = OK && !!(window.GestureEvent || window.pdSafari),
  NUM = /-?(?:\d*\.)?\d+(?:e-?\d+)?/g,
  curve = new Map(),
  points = e => {
    if (!curve.has(e)) curve.set(e, e.slice(7, -1).split(',').map(Number));
    return curve.get(e);
  };
/** The value k of the way from a to b, or null when the two aren't written alike. A bare 0 takes the unit of the other one. */
const rest = f =>
    f.replace(/([a-zA-Z]+)\(([^)]*)\)/g, (_, n, v) => `${n}(${v.replace(NUM, /^scale/.test(n) ? 1 : 0)})`),
  between = (a, b, k) => {
    a = String(a);
    b = String(b);
    if (a === 'none') a = rest(b);
    else if (b === 'none') b = rest(a);
    const x = a.match(NUM) || [],
      y = b.match(NUM) || [];
    if (!x.length || x.length !== y.length) return null;
    const p = a.split(NUM),
      q = b.split(NUM);
    let out = '';
    for (let i = 0; i < p.length; i++) {
      const same =
        p[i] === q[i]
          ? p[i]
          : i && +x[i - 1] === 0 && q[i].endsWith(p[i])
            ? q[i]
            : i && +y[i - 1] === 0 && p[i].endsWith(q[i])
              ? p[i]
              : null;
      if (same == null) return null;
      out += same + (i < x.length ? +mix(+x[i], +y[i], k).toFixed(4) : '');
    }
    return out;
  };
/** Frames with springs in them, as frames without. Every property goes its own way, from the frame that names it to the next one that does. */
export const plain = frames => {
  if (!PLAIN || !frames.some(f => /^linear\(/.test(f.easing))) return frames;
  const n = frames.length,
    at = frames.map((f, i) => f.offset ?? i / (n - 1)),
    out = [];
  for (const p of new Set(frames.flatMap(Object.keys))) {
    if (/^(offset|easing|composite)$/.test(p)) continue;
    const l = frames.map((f, i) => [f, at[i]]).filter(([f]) => p in f);
    l.forEach(([f, o], i) => {
      const [z, e] = l[i + 1] || [],
        c = z && /^linear\(/.test(f.easing) && points(f.easing),
        v = c && c.map(k => between(f[p], z[p], k));
      if (!c || v.includes(null))
        return out.push({ offset: o, [p]: f[p], easing: c ? 'cubic-bezier(.2,1.5,.4,1)' : f.easing || 'linear' });
      v.slice(0, -1).forEach((x, j) =>
        out.push({ offset: o + ((e - o) * j) / (v.length - 1), [p]: x, easing: 'linear' }),
      );
    });
  }
  return out.sort((a, b) => a.offset - b.offset);
};
html.style.setProperty('--soft', PLAIN ? 'cubic-bezier(.3,1.25,.5,1)' : SOFT);
html.style.setProperty('--bouncy', PLAIN ? 'cubic-bezier(.2,1.7,.4,1)' : BOUNCY);
/** Chrome moves an <svg> by itself only when it is told with `transform`. With translate, rotate or scale the page has to do it, in every frame. */
const whole = f => {
  const { translate: t, rotate: r, scale: s, ...o } = f,
    l = v => v.trim().split(/\s+/).join(',');
  return t || r || s
    ? { ...o, transform: `translate(${l(t || '0 0')}) rotate(${r || '0deg'}) scale(${l(s || '1')})` }
    : f;
};
/** While an animation waits for its delay, and again when it ends, the browser asks the page for a frame. So the wait is written into the animation as its first stretch, and those of one moment end together, in steps of a tenth of a second. */
const late = (f, ms, easing, delay, end = 0) => {
  const all = Math.max(end, Math.ceil((ms + delay) / 100) * 100),
    to = (delay + ms) / all;
  return [
    [
      { ...f[0], easing: 'linear' },
      { ...f[0], offset: delay / all, easing },
      { ...f[1], offset: to },
      ...(to < 1 ? [f[1]] : []),
    ],
    all,
  ];
};
export const go = (e, frames, duration, easing = SOFT, delay = 0, o = {}) => {
  if (!e) return;
  if (e.ownerSVGElement === null) frames = frames.map(whole);
  if (frames.length === 2 && !o.fill && frames.every(f => f.offset == null && !f.easing)) {
    [frames, duration] = late(frames, duration, easing, delay, o.end);
    /* o.end: when everything around it ends too */ delay = 0;
    easing = 'linear';
  }
  if (PLAIN && frames.length === 2 && /^linear\(/.test(easing)) {
    frames = [{ ...frames[0], easing }, frames[1]];
    easing = 'linear';
  }
  return e.animate(plain(frames), { duration, easing, delay, fill: 'backwards', ...o });
};
/** Everything of one moment, by the clock: every frame says at which millisecond it is, and all of them last T. So the page has one start and one end, and nothing to do in between. It stands at its first frame until somebody plays it. */
export const hold = (e, T, frames) => {
  const l = [
      ...(frames[0].at ? [{ ...frames[0], at: 0, easing: 'linear' }] : []),
      ...frames,
      ...(frames.at(-1).at < T ? [{ ...frames.at(-1), at: T }] : []),
    ].map(({ at, ...f }) => ({ ...f, offset: Math.min(1, at / T) })),
    a = e.animate(plain(e.ownerSVGElement === null ? l.map(whole) : l), { duration: T, fill: 'backwards' });
  a.pause();
  return a;
};

/* ---------- one canvas for what flies now and then ---------- */
export const fx = (() => {
  const c = Object.assign(document.createElement('canvas'), { id: 'fx' }),
    g = c.getContext('2d');
  let live = [],
    raf = 0,
    half = false,
    W = 0,
    H = 0,
    d = 1;
  c.hidden = true;
  app.append(c);
  const tick = now => {
    if (!fx.chip && (half = !half)) {
      raf = requestAnimationFrame(tick);
      return;
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    live = live.filter(p => {
      const k = (now - p.t) / p.ms;
      if (k >= 1) {
        p.end?.();
        return false;
      }
      if (k >= 0) {
        g.save();
        p.draw(g, k, now);
        g.restore();
      }
      return true;
    });
    if (live.length) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      c.hidden = true;
    }
  };
  return {
    chip: false,
    /* set by living-pepper.js: without a graphics chip every picture of the canvas is copied by the page, so it has fewer dots and every second picture */ add(
      ms,
      draw,
      delay = 0,
      end,
    ) {
      if (!moves.on) return;
      if (!raf) {
        W = app.clientWidth;
        H = app.clientHeight;
        d = fx.chip ? Math.min(1.5, devicePixelRatio || 1) : 1;
        c.width = W * d;
        c.height = H * d;
        c.hidden = false;
        raf = requestAnimationFrame(tick);
      }
      live.push({ t: performance.now() + delay, ms, draw, end });
    },
    clear() {
      live = [];
      loose?.stop();
    },
  };
})();
export const HEART = new Path2D('M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z'),
  STAR = 'M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z';
/** Little shapes thrown out of points, inside `host`. Each is a thing of its own that the browser moves by itself, so a hundred of them cost the page one start and one end.
    add() can happen long before, while nothing else is going on; play() then only sets them off. T: how long all of it lasts. */
const AT = [0, 0.15, 0.3, 0.45, 0.65, 0.82, 1],
  drawn = new Map(),
  shaped = (d, c) => {
    const k = d + c;
    if (!drawn.has(k))
      drawn.set(
        k,
        `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 24 24"><path d="${d}" fill="${c}" stroke="#0f0d0e" stroke-width="3" paint-order="stroke"/></svg>`)}")`,
      );
    return drawn.get(k);
  };
export function thrower(host) {
  const b = document.createElement('div'),
    all = [];
  b.className = 'scraps';
  b.inert = true;
  b.hidden = true;
  let on = [],
    set = [];
  const stop = () => {
    const l = on;
    on = [];
    set = [];
    b.hidden = true;
    l.forEach(a => a.cancel());
  };
  return {
    stop,
    get full() {
      return set.length;
    },
    add(
      x,
      y,
      T,
      {
        n = 10,
        colors = ['#fff'],
        size = 9,
        far = 70,
        d,
        up = 0,
        ms = 520,
        fall = 0,
        wait = 0,
        turn = 0 /* of a step: for a ring made in pieces */,
      } = {},
    ) {
      if (on.length) stop();
      if (!b.isConnected) host().append(b);
      b.hidden = false;
      for (let i = 0; i < n; i++) {
        const a = ((i + turn + rnd(-0.3, 0.3)) / n) * 6.283,
          r = far * rnd(0.6, 1.1),
          s = rnd(0.7, 1.25),
          spin = rnd(-5, 5),
          vx = Math.cos(a) * r,
          vy = Math.sin(a) * r - up * rnd(0.5, 1),
          last = Math.min(ms * rnd(0.8, 1.15), T - wait),
          e = (all[set.length] ||= b.appendChild(document.createElement('i'))),
          c = colors[i % colors.length];
        e.style.cssText =
          `width:${size}px;height:${size}px;margin:${-size / 2}px;` +
          (d ? `background:${shaped(d, c)};outline:0` : `background:${c}`);
        const at = k => {
            const o = 1 - (1 - k) ** 3,
              z = s * (k < 0.15 ? k / 0.15 : k > 0.65 ? (1 - k) / 0.35 : 1);
            return {
              transform: `translate(${(x + vx * o).toFixed(1)}px,${(y + vy * o + fall * k * k).toFixed(1)}px) rotate(${(spin * k).toFixed(2)}rad) scale(${Math.max(0.01, z).toFixed(3)})`,
              offset: Math.min(1, (wait + k * last) / T),
            };
          },
          l = AT.map(at);
        if (wait) l.unshift({ ...l[0], offset: 0 });
        if (l.at(-1).offset < 1) l.push({ ...l.at(-1), offset: 1 });
        set.push(new Animation(new KeyframeEffect(e, l, { duration: T }), document.timeline));
      }
    },
    play() {
      if (!set.length) return;
      on = set;
      set = [];
      for (const a of on) a.play();
      on[0].onfinish = stop;
    },
  };
}
/** The same at once, over whatever is there. */
let loose = null;
export function burst(x, y, o) {
  if (!moves.on) return;
  loose ||= thrower(() => app);
  loose.stop();
  loose.add(x, y, (o.ms || 520) * 1.15, o);
  loose.play();
}
