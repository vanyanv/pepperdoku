// The board: the quilt comes together, a cross is stitched in, Pepper lands, a slip hurts, and a win runs through all of them: what comes after it is in win-moment.js.
import { $, $$ } from '../lib/dom.js';
import { clamp } from '../lib/math.js';
import { randomBetween, randomItem } from '../lib/random.js';
import { whenIdle } from '../lib/waiting.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { rig } from './living-pepper.js';
import { colOf } from '../rules/board-logic.js';
import { BOUNCY, OK, OUT, box, fx, go, hold, later, plain } from './springs.js';
import { OPEN } from './win-moment.js';
const { app, moves } = ui;
/* ---------- the board ---------- */
let sewing = null,
  spot = null; // spot: where the board is, read once a board and never in the middle of a move
/** The patches as things of their own: exactly what #art and #lines show, without the prints. Read from the drawing, so every board style has its own.
    Each is a small drawing in its place on the board, so that the browser can move it by itself. */
function pieces(n) {
  const [thin, over] = $$('#lines>path'),
    fills = $$('#art>path').slice(0, n),
    own = new Int8Array(n * n),
    N = n * 40,
    soft = !over.getAttribute('stroke'),
    at = (e, ...l) => l.map(k => `${k}="${e.getAttribute(k)}"`).join(' ');
  const L = fills.map((p, k) => {
    const d = p.getAttribute('d');
    let x = 0,
      y = 0,
      s = 0,
      l = N,
      t = N,
      r = 0,
      b = 0;
    for (const [, a, c, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
      x += (+a + w / 2) * w;
      y += (+c + 20) * w;
      s += +w;
      l = Math.min(l, a);
      t = Math.min(t, c);
      r = Math.max(r, +a + +w);
      b = Math.max(b, +c + 40);
      for (let i = 0; i < w / 40; i++) own[(c / 40) * n + a / 40 + i] = k;
    }
    x /= s;
    y /= s;
    return {
      fill: p.getAttribute('fill'),
      cloth: soft ? '' : d,
      in: '',
      out: '',
      x,
      y,
      l: l - 4,
      t: t - 4,
      w: r - l + 8,
      h: b - t + 8,
      at: Math.hypot(x - N / 2, y - N) / N,
      r: (k % 2 ? 1 : -1) * randomBetween(0.2, 0.5),
    };
  });
  for (let i = 0; i < n * n; i++) {
    const q = L[own[i]],
      x = i % n,
      y = (i / n) | 0,
      X = x * 40,
      Y = y * 40,
      same = (dx, dy) => x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n && own[i + dx + dy * n] === own[i];
    if (same(1, 0)) q.in += `M${X + 40} ${Y}v40`;
    else q.out += `M${X + 40} ${Y}v40`;
    if (same(0, 1)) q.in += `M${X} ${Y + 40}h40`;
    else q.out += `M${X} ${Y + 40}h40`;
    if (!same(-1, 0)) q.out += `M${X} ${Y}v40`;
    if (!same(0, -1)) q.out += `M${X} ${Y}h40`;
  }
  if (soft)
    for (const d of over.getAttribute('d').split('z').slice(1)) {
      const m = /M([\d.]+) ([\d.]+)/.exec(d);
      if (m) L[own[((m[2] / 40) | 0) * n + ((m[1] / 40) | 0)]].cloth += d + 'z';
    } // a sewn patch: its own round outline, which starts just inside it
  const e = document.createElement('div'),
    pc = v => `${((v / N) * 100).toFixed(3)}%`;
  e.className = 'sew';
  e.style.visibility = 'hidden';
  e.innerHTML = L.map(
    q =>
      `<svg viewBox="${q.l} ${q.t} ${q.w} ${q.h}" style="left:${pc(q.l)};top:${pc(q.t)};width:${pc(q.w)};height:${pc(q.h)};transform-origin:${(((q.x - q.l) / q.w) * 100).toFixed(2)}% ${(((q.y - q.t) / q.h) * 100).toFixed(2)}%"><path d="${q.cloth}" fill="${q.fill}" fill-rule="evenodd"/><path d="${q.in}" ${at(thin, 'stroke', 'stroke-opacity', 'stroke-width')}/>${soft ? '' : `<path d="${q.out}" ${at(over, 'stroke', 'stroke-width')} stroke-linecap="square"/>`}</svg>`,
  ).join('');
  return { L, e };
}
let ready = null; // the patches of the drawing that is there now, lying on the board unseen
const cut = n => {
  const of = $('#art').firstElementChild;
  if (ready?.of !== of || ready.n !== n) {
    ready?.e.remove();
    ready = { of, n, ...pieces(n) };
    $('#art').after(ready.e);
  }
  return ready;
};
// board-view.js draws the next board while home, or the poster after a board, is quiet. Then this is cut too, so the tap on Play finds it ready.
let cutting = 0;
const quiet = fn => whenIdle(fn, 2000, 200);
const ahead = () => {
  cutting ||= quiet(() => {
    cutting = 0;
    const n = Math.sqrt($$('#cells .c').length);
    if (!moves.on || !$('#play').hidden || !n || !$('#lines').firstElementChild) return;
    try {
      cut(n).e.clientWidth;
    } catch {
      ready = null;
    }
  });
};
new MutationObserver(ahead).observe($('#art'), { childList: true });
ahead();
ui.onShow(id => {
  if (id === 'home') later(ahead, 900);
}); // the same board again: nothing is drawn, but the patches were used up
/** How a patch drops into its place: it swings past it once. */
const sp = k => 1 - Math.exp(-6.2 * k) * Math.cos(9.5 * k),
  DROP = OK ? `linear(${Array.from({ length: 33 }, (_, i) => (i > 31 ? 1 : +sp(i / 32).toFixed(4))).join()})` : BOUNCY;
/** The quilt is sewn together: every patch drops into place, under the marks that are already there. A finger on the board ends it at once.
    All of it starts and ends together, and in between the browser does it alone.
    end: when what moves around it ends. quick: between two boards of a rush, where it is done as soon as the wipe is gone. */
export function sew(wait = 0, quick, end = 0) {
  sewing?.(0);
  if (!moves.on || !E.G || E.G.won || flight) return;
  /* somebody was quicker */ spot = null;
  const { L, e } = cut(E.G.n),
    over = quick ? 80 : 120,
    ms = quick ? 170 : 260,
    last = wait + Math.max(...L.map(q => q.at)) * over + ms,
    all = Math.max(end, last + 160),
    gone = (last + 160) / all;
  ready = null;
  e.style.visibility = '';
  const lines = $('#lines').animate(
    [{ opacity: 0 }, { opacity: 0, offset: last / all }, { opacity: 1, offset: last / all }, { opacity: 1 }],
    all,
  ); // the pieces bring their own lines
  const own = L.map((q, k) => {
    const a = (wait + q.at * over) / all,
      from = `rotate(${q.r.toFixed(3)}rad) scale(.25) translateY(${(-4000 / q.h).toFixed(2)}%)`,
      to = 'rotate(0rad) scale(1) translateY(0%)';
    return e.children[k].animate(
      plain([
        { transform: from, opacity: 0 },
        { transform: from, opacity: 0, offset: a },
        { transform: from, opacity: 1, offset: a, easing: DROP },
        { transform: to, opacity: 1, offset: a + ms / all },
        { transform: to, opacity: 1 },
      ]),
      all,
    );
  });
  let fade = e.animate(
    [{ opacity: 1 }, { opacity: 1, offset: last / all }, { opacity: 0, offset: gone }, { opacity: 0 }],
    { duration: all, fill: 'forwards' },
  );
  const off = () => {
    if (sewing === done) sewing = null;
    e.remove();
    own.forEach(a => a.cancel());
  };
  const done = (sewing = (ms = 160) => {
    sewing = null;
    lines.cancel();
    fade.onfinish = null;
    if (!ms) return off();
    fade.cancel();
    fade = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
    fade.onfinish = off;
  });
  fade.onfinish = off;
}
app.addEventListener(
  'pointerdown',
  e => {
    if (e.target.closest('#board')) sewing?.(90);
  },
  true,
);
/** The middle of a square. From the layout, so a board that is just shaking doesn't change it. */
const cell = i => {
  const n = E.G?.n || 8;
  if (!spot) {
    let e = $('#board'),
      x = e.clientLeft,
      y = e.clientTop,
      w = e.clientWidth;
    while (e && e !== app) {
      x += e.offsetLeft;
      y += e.offsetTop;
      e = e.offsetParent;
    }
    spot = { x, y, w };
  }
  const w = spot.w / n;
  return { x: spot.x + ((i % n) + 0.5) * w, y: spot.y + (((i / n) | 0) + 0.5) * w, w };
};
ui.onResize(() => {
  spot = null;
});
const here = g => moves.on && E.G === g && ui.cur.id === 'play';
let seen =
  -1; /** She looks at what happened, in the next picture: asking where she is in the middle of a move makes the browser lay it out twice. */
const look = i => {
  if (seen < 0)
    requestAnimationFrame(() => {
      const c = E.G && ui.cur.id === 'play' && seen < E.G.st.length ? cell(seen) : null;
      seen = -1;
      if (c) rig.look(c.x, c.y, 1600);
    });
  seen = i;
};
/** What moves again before it is done starts over. Two of a kind on one thing and the browser can't move either by itself: the page then has to, in every frame. */
const last = new WeakMap(),
  again = (e, ...how) => {
    if (!e) return;
    last.get(e)?.cancel();
    const a = go(e, ...how);
    last.set(e, a);
    return a;
  };
/** Something she does with her whole body, around a point low in it. */
const body = (frames, ms, from = '50% 80%') => {
  const w = rig.host;
  if (!w || ui.cur.id !== 'play') return;
  last.get(w)?.cancel();
  w.style.transformOrigin = from;
  const a = again(w, frames, ms, 'ease-in-out');
  a.onfinish = a.oncancel = () => {
    if (last.get(w) === a && w.style.transformOrigin === from) w.style.transformOrigin = '';
  };
};
/** What is landing: the spare square that moves, and the real one, which waits under it when it is Pepper. */
const ALL = 500; // what one landing sets off starts together and ends together: every start and every end of an animation costs the page a few frames
let flight = null;
/** The real square is what counts again. */
function settle() {
  const f = flight;
  flight = null;
  if (!f) return;
  f.an.cancel();
  f.hid?.cancel();
}
/** The mark that just landed. */
export function land(i, pepper, pop, at) {
  sewing?.(0);
  settle();
  const s = E.G,
    was = s.st[i];
  look(i);
  const fly = (an, hid) => {
    const f = (flight = { i, was, an, hid });
    an.onfinish = () => {
      if (flight === f) flight = null;
    };
    return an;
  };
  if (!pepper) {
    if (was === 1) threads([i]);
    return fly(
      pop.animate(
        plain([
          { transform: `${at} scale(1.7) rotate(-28deg)`, opacity: 1, easing: BOUNCY },
          { transform: `${at} scale(1) rotate(0deg)`, opacity: 1 },
        ]),
        260,
      ),
    );
  }
  const n = s.n,
    light = ripple(i, s);
  later(() => {
    if (!here(s) || s.st[i] !== 2) return;
    again(
      $('#play .spot'),
      [
        { translate: '0 0', easing: 'ease-out' },
        { translate: '0 5px', offset: 0.13, easing: 'ease-out' },
        { translate: '0 -2px', offset: 0.27, easing: 'ease-out' },
        { translate: '0 0', offset: 0.4 },
        { translate: '0 0' },
      ],
      ALL,
      'linear',
    );
    light();
    spray(i, n);
    if (!s.won) {
      body(
        [
          { translate: '0 0', scale: '1 1' },
          { translate: '0 3%', scale: '1.04 .95', offset: 0.18 },
          { translate: '0 -5%', scale: '.97 1.05', offset: 0.5 },
          { translate: '0 1%', scale: '1.02 .98', offset: 0.8 },
          { translate: '0 0', scale: '1 1' },
        ],
        ALL,
      );
      rig.squeeze(300);
      rig.flick(0.14);
    }
    again($('#found'), [{ scale: '1.18 1.14' }, { scale: '1' }], 420, BOUNCY);
  }, 125);
  const hid = $('#cells').children[(i / n) | 0]?.children[i % n].animate([{ opacity: 0 }, { opacity: 0 }], {
    duration: ALL + 110,
  });
  return fly(
    pop.animate(
      [
        {
          transform: `${at} translateY(-150%) scale(1.5,1.7) rotate(-9deg)`,
          opacity: 1,
          easing: 'cubic-bezier(.5,0,.9,.6)',
        },
        { transform: `${at} translateY(8%) scale(1.42,.66)`, opacity: 1, offset: 0.206, easing: 'ease-out' },
        { transform: `${at} translateY(-13%) scale(.9,1.2)`, opacity: 1, offset: 0.378, easing: 'ease-in-out' },
        { transform: `${at} translateY(2%) scale(1.08,.94)`, opacity: 1, offset: 0.537 },
        { transform: at, opacity: 1, offset: 0.688 },
        { transform: at, opacity: 1 },
      ],
      { duration: ALL + 125 },
    ),
    hid,
  );
}
/** Spare things that lie on the board, made at the first use and used again. They are drawn at most once a time, and the browser moves them by itself. */
const spare = {};
const some = (name, many) =>
  (spare[name] ??= Array.from({ length: many }, () => {
    const e = document.createElement('i');
    e.className = name;
    $('#pop').before(e);
    return e;
  }));
const going = new Map(),
  run = (e, frames, o) => {
    going.get(e)?.cancel();
    going.set(e, e.animate(frames, o));
  }; // remembered here: asking an element for its animations makes the browser work out the style of the whole page, once for every stitch
/** What she rules out lights up, from her outwards: three rings. They are drawn while she is still in the air, and what this gives back sets them off. Two sets, so the rings of the Pepper before can fade in peace.
    Drawings and not canvases: a canvas that was used once is handed over again with every picture of the page, so after the first Pepper every later move took longer. */
let set = 0;
const SQ = 'h.52a.16.16 0 0 1 .16.16v.52a.16.16 0 0 1-.16.16h-.52a.16.16 0 0 1-.16-.16v-.52a.16.16 0 0 1 .16-.16z'; // a round square, in squares
const rings = () =>
  spare.ring ??
  some('ring', 6).map(e => {
    e.innerHTML = '<svg><path fill-opacity=".72"/><path fill-opacity=".34"/></svg>';
    return e;
  });
function ripple(i, s) {
  const n = s.n,
    x = i % n,
    y = (i / n) | 0,
    l = rings().slice(set, set + 3);
  set = 3 - set;
  later(() => {
    if (!here(s) || s.st[i] !== 2) return;
    const d = ['', '', '', '', '', ''];
    for (let j = 0; j < n * n; j++) {
      const X = j % n,
        Y = (j / n) | 0,
        far = Math.hypot(X - x, Y - y),
        k = far < 2.3 ? 0 : far < 4.3 ? 1 : 2,
        ruled = X === x || Y === y || s.r[j] === s.r[i];
      if (j !== i && s.st[j] !== 2 && (ruled || !k)) d[k * 2 + !ruled] += `M${X + 0.24} ${Y + 0.08}${SQ}`;
    }
    l.forEach((e, k) => {
      const g = e.firstChild;
      g.setAttribute('viewBox', `0 0 ${n} ${n}`);
      g.children[0].setAttribute('d', d[k * 2]);
      g.children[1].setAttribute('d', d[k * 2 + 1]);
      e.style.transformOrigin = `${((x + 0.5) / n) * 100}% ${((y + 0.5) / n) * 100}%`;
    });
  }, 16);
  return () =>
    l.forEach((c, k) => {
      const at = ms => (k * 75 + ms) / ALL;
      run(
        c,
        [
          { opacity: 0, transform: 'scale(.82)' },
          ...(k ? [{ opacity: 0, transform: 'scale(.82)', offset: at(0) }] : []),
          { opacity: 1, transform: 'scale(1)', offset: at(96) },
          { opacity: 0, transform: 'scale(1)', offset: at(320) },
          { opacity: 0, transform: 'scale(1)' },
        ],
        { duration: ALL },
      );
    });
}
/** Crumbs of light where she lands. */
function spray(i, n) {
  some('crumb', 9).forEach((e, k) => {
    const a = ((k + randomBetween(-0.3, 0.3)) / 9) * 6.283,
      r = 575 * randomBetween(0.6, 1.1),
      at = (o, z, q) =>
        `translate(${(i % n) * 500 + Math.cos(a) * r * o}%,${((i / n) | 0) * 500 + 150 + Math.sin(a) * r * o}%) scale(${z}) rotate(${q}deg)`,
      z = randomBetween(0.7, 1.25),
      q = randomBetween(-280, 280);
    run(
      e,
      [
        { transform: at(0, 0.1, 0), opacity: 1 },
        { transform: at(0.6, z, q * 0.3), opacity: 1, offset: 0.21 },
        { transform: at(0.95, z, q * 0.7), opacity: 1, offset: 0.55 },
        { transform: at(1, 0.05, q), opacity: 1, offset: 0.84 },
        { transform: at(1, 0.01, q), opacity: 0 },
      ],
      { duration: ALL, easing: 'linear' },
    );
  });
}
/** Loose threads where stitches go in. A finger that slides over the whole board costs no drawing. They end together, and with the mark that lands. */
let turn = 0;
function threads(list) {
  const n = E.G.n,
    l = some('loose', 16);
  list.slice(-16).forEach((i, k) => {
    const at = `translate(${(i % n) * 100}%,${((i / n) | 0) * 100}%)`;
    const ms = list.length > 2 ? 460 : 260,
      o = q => (k * 14 + q) / ms,
      small = `${at} scale(.62)`,
      big = `${at} scale(1.12)`;
    run(
      l[turn++ % 16],
      [
        ...(k
          ? [
              { transform: small, opacity: 0 },
              { transform: small, opacity: 0, offset: o(0) },
            ]
          : []),
        { transform: small, opacity: 1, offset: o(0), easing: 'ease-out' },
        { transform: `${at} scale(1.05)`, opacity: 0.4, offset: o(110) },
        { transform: big, opacity: 0, offset: o(230) },
        { transform: big, opacity: 0 },
      ],
      { duration: ms },
    );
  });
}
/** Nothing of the last board stays on the next one. */
const sweep = () => {
  settle();
  going.forEach(a => a.cancel());
  going.clear();
};
E.on('cells', ({ list, why }) => {
  if (flight && (why === 'slip' || E.G?.st[flight.i] !== flight.was)) settle(); // taken back, or something more important: nothing may hang over the board that isn't there
  if (!moves.on || ui.cur.id !== 'play' || !list.length) return;
  look(list.at(-1));
  if (list.length < 2 || why === 'undo') return;
  const l = why === 'fill' ? [] : list.filter(i => E.G.st[i] === 1);
  if (l.length) threads(l); // around a found Pepper the ripple says it
});
E.on('start', () => {
  spot = null;
  sweep();
  waves.forEach(a => a.cancel());
  waves = [];
  if (moves.on && E.R?.n && ui.cur.id === 'play') {
    fx.clear();
    const g = E.G;
    ui.after(() => {
      if (here(g)) sew(0, true);
    });
  } /* the last color still covers the board in that picture */
});
E.on('quit', () => {
  sewing?.(0);
  sweep();
});
E.on('slip', i => {
  if (!here(E.G)) return;
  const g = E.G;
  again(
    $('#play .spot'),
    [0, -9, 8, -6, 4, -2, 0].map(x => ({ translate: `${x}px 0` })),
    300,
    'linear',
  );
  rig.squeeze(420);
  rig.flick(-0.2);
  body(
    [
      { rotate: '0deg' },
      { rotate: '-3deg', translate: '-2% 4%' },
      { rotate: '2.4deg', translate: '2% 4%' },
      { rotate: '-1.4deg', translate: '0 3%' },
      { rotate: '0deg', translate: '0 0' },
    ],
    520,
    '50% 70%',
  );
  later(() => {
    const h = here(g) && $$('#lives svg')[Math.max(0, g.treats)];
    if (h) torn(box(h), /tomato|ff5a36/.test($('#play').style.getPropertyValue('--ink')) ? '#fff' : '#ff5a36');
  }, 20);
});
/** The lost heart falls down in two halves, and is gone before it comes to the words under it. */
function torn(r, color) {
  const w = box($('#say')),
    D = w.w && w.x < r.cx + 45 && w.x + w.w > r.cx - 45 && w.y > r.cy ? clamp(w.y - r.cy - 24, 0, 136) : 136;
  halves().forEach((e, k) => {
    const s = k ? 1 : -1;
    e.style.color = color;
    run(
      e,
      Array.from({ length: 11 }, (_, i) => {
        const k = i / 10;
        return {
          transform: `translate(${r.cx - 16 + s * 26 * k}px,${r.cy - 16 - 34 * k + (34 + D) * k * k}px) rotate(${s * 0.8 * k}rad) scale(${(r.w / 28) * 1.35})`,
          opacity: Math.min(1, (1 - k) * 5),
        };
      }),
      { duration: 760 },
    );
  });
}
const halves = () =>
  (spare.half ??= [
    '0 0,50% 0,40.6% 34.4%,59.4% 50%,43.8% 68.8%,50% 100%,0 100%',
    '100% 0,50% 0,40.6% 34.4%,59.4% 50%,43.8% 68.8%,50% 100%,100% 100%',
  ].map(cut => {
    const e = document.createElement('i');
    e.className = 'torn';
    e.innerHTML = ui.HEART.replace('28 28"', '28 28" overflow="visible"');
    e.style.clipPath = `polygon(${cut})`;
    $('#play').append(e);
    return e;
  }));
/** All of these are made while the board lies still: the first cross, or the first Pepper, would have to wait for them. */
let stock = 0;
E.on('start', () => {
  clearTimeout(stock);
  stock = later(
    () =>
      quiet(() => {
        if (!here(E.G) || flight || sewing) return;
        rings();
        some('crumb', 9);
        some('loose', 16);
        halves();
        cell(0);
      }),
    1000,
  );
});
/** The heads on the board aren't stickers: now and then one of them moves. */
setInterval(() => {
  if (!moves.on || ui.cur.id !== 'play' || document.hidden || !E.G || E.over || flight || !$('#sheet').hidden) return;
  const l = $$('#cells .c.p');
  if (l.length)
    waves = [
      go(
        randomItem(l),
        [
          { transform: 'none' },
          { transform: 'translateY(-7%) rotate(-7deg)' },
          { transform: 'translateY(-7%) rotate(7deg)' },
          { transform: 'none' },
        ],
        620,
        'ease-in-out',
      ),
    ];
}, 1700);
let waves = []; // what moves on the squares themselves: they are used again for the next board
/** All found. The others hop once, from top to bottom, as if they were counted, and she is the last: she stays in the air for the moment in which her square opens. If nothing opens (a race goes on, or the next board of a rush is waited for) she comes down again. */
export function hop(cells) {
  const g = E.G;
  if (!g) return;
  const quick = !!E.R,
    last = flight?.was === 2 ? flight.i : -1,
    l = [...cells.keys()].filter(i => g.st[i] === 2 && i !== last),
    step = quick ? 16 : Math.min(50, 300 / Math.max(1, l.length)),
    up = OPEN - 130,
    T = quick ? 60 + l.length * step + 230 : up + 430;
  waves.forEach(a => a.cancel());
  waves = []; // all of them start now and end together
  l.forEach((i, k) => {
    const at = 40 + k * step;
    waves.push(
      hold(cells[i], T, [
        { transform: 'none', at, easing: OUT },
        { transform: 'translateY(-34%) scale(1.08)', at: at + 104, easing: 'cubic-bezier(.5,0,.9,.5)' },
        { transform: 'none', at: at + 230 },
      ]),
    );
  });
  if (last >= 0 && !quick) {
    const f = flight;
    later(() => {
      if (flight === f) settle();
    }, up);
    /* on her own square */ waves.push(
      hold(cells[last], T, [
        { transform: 'none', at: up, easing: OUT },
        { transform: 'translateY(-30%) scale(1.25)', at: OPEN },
        { transform: 'translateY(-30%) scale(1.25)', at: OPEN + 160, easing: 'cubic-bezier(.5,0,.9,.5)' },
        { transform: 'none', at: T },
      ]),
    );
  }
  waves.forEach(a => a.play());
  rig.st.happy = true;
  later(() => {
    rig.st.happy = false;
  }, 900);
  body(
    [
      { translate: '0 0' },
      { translate: '0 -5.5%', scale: '.97 1.05' },
      { translate: '0 0' },
      { translate: '0 -3.5%' },
      { translate: '0 0' },
    ],
    700,
  );
}
