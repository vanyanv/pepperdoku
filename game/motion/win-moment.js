// The one big moment: the square of the last Pepper opens and is the poster, and she is the big Pepper on it. Then the treats fill their row.
// Also in here: how the row fills on any poster, and how a new line comes into the strip over the board.
//   by the clock, in ms after the last Pepper was found: 40 the others hop, top to bottom   340 she jumps   470 (OPEN) her square opens   930 she stands   about 1420 the last treat is in
//   A tap, a key, a turned phone or another screen ends it at once: everything lies at its end already, the motion is only laid over it.
//   Less motion: nothing of this runs, screens.js shows the poster at once.
import { $, $$ } from '../lib/dom.js';
import { clamp, easeInOut } from '../lib/math.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { rig } from './living-pepper.js';
import { OUT, box, go, hold, later } from './springs.js';
/** When her square opens. Six hops fit in before, on a large board eleven quicker ones. */
export const OPEN = 470;
/** When the poster is made, unseen: so that making it and moving it are the work of two different pictures. */
export const MAKE = OPEN - 70;
const TICK = 90,
  STEP = 200,
  MOVE = 320,
  MOMENT = 460,
  IN = 'cubic-bezier(.5,0,.9,.5)',
  LAND = 'cubic-bezier(.2,1.35,.4,1)';

/* ---------- treats ---------- */
/** Treats go from Pepper into their places, one after the other, and a full row lights up. `from`: her middle, seen from the corner of the screen `s`. at: when the first one leaves. Gives everything that moves, as [thing, frames], when the last of it ends, and off(). */
export function treats(s, from, at) {
  const row = s.querySelector('.treats'),
    cells = row ? $$('.cell.new', row) : [];
  if (!cells.length) return { list: [], end: 0, off() {} };
  const gap = Math.min(TICK, 450 / cells.length),
    o = box(s),
    to = cells.map(e => {
      const q = box(e);
      return { cx: q.cx - o.x, cy: q.cy - o.y };
    }),
    all = $$('.cell', row),
    full = row.matches('.ready') && all.every(e => e.matches('.on')),
    lit = full ? $$('small,[data-open]', row) : [],
    list = [],
    more = [],
    sky = document.createElement('div');
  sky.className = 'fishes';
  sky.inert = true;
  row.classList.add('due');
  cells.forEach((e, k) => {
    const g = e.appendChild(document.createElement('b')),
      i = sky.appendChild(document.createElement('i')),
      t = at + k * gap,
      land = t + 360,
      q = to[k];
    more.push(g);
    const way = p => {
      const m = easeInOut(p),
        up = 150 * Math.sin(Math.PI * p) * (1 - p);
      return `translate(${(from.x + (q.cx - from.x) * m).toFixed(1)}px,${(from.y + (q.cy - from.y) * m - up).toFixed(1)}px) rotate(${(Math.sin(p * 6) * 22).toFixed(1)}deg) scale(${(1.9 - 0.9 * m).toFixed(2)})`;
    };
    list.push(
      [
        i,
        [
          { transform: way(0), opacity: 0, at: t - 1 },
          ...[0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(p => ({ transform: way(p), opacity: 1, at: t + p * 360 })),
          { transform: way(1), opacity: 0, at: land + 1 },
        ],
      ],
      [
        g,
        [
          { transform: 'scale(1,2)', opacity: 0, at: land - 1 },
          { transform: 'scale(1,2)', opacity: 1, at: land, easing: LAND },
          { transform: 'none', opacity: 1, at: land + STEP },
        ],
      ],
    );
  });
  let end = at + (cells.length - 1) * gap + 360 + STEP;
  s.append(sky);
  if (full) {
    // one run through the row, and the words are lit
    const at = end - STEP + 60;
    all.forEach((e, k) =>
      list.push([
        e,
        [
          { transform: 'none', at: at + k * 14, easing: OUT },
          { transform: 'translateY(-28%)', at: at + k * 14 + 80, easing: IN },
          { transform: 'none', at: at + k * 14 + 190 },
        ],
      ]),
    );
    for (const e of lit)
      list.push([
        e,
        [
          { transform: 'scale(.6)', opacity: 0, at: at - 1 },
          { transform: 'scale(.6)', opacity: 1, at, easing: LAND },
          { transform: 'none', opacity: 1, at: at + MOVE },
        ],
      ]);
    end = at + Math.max(MOVE, all.length * 14 + 190);
  }
  return {
    list,
    end,
    off() {
      row.classList.remove('due');
      sky.remove();
      more.forEach(e => e.remove());
    },
  }; // at rest none of these can be seen, so off() has time
}

/* ---------- the win ---------- */
let last = -1,
  found = 0,
  running = null;
E.on('found', i => {
  last = i;
  found = performance.now();
});
E.on('start', () => {
  last = -1;
});
const square = () => {
  const n = E.G?.n;
  return n && last >= 0 && $('#cells').children[(last / n) | 0]?.children[last % n];
};
/** Does this poster come out of a board that was just solved? */
export const due = (b, a) => b.id === 'end' && a.id === 'play' && !!E.G?.won && !E.R && !!square();
export const opening = () => running?.s || null;
/** Whatever is still moving lies at its end. */
export const rest = () => running?.done();
/** Where her face is on the poster, in her own box, and how wide she is to the eye. */
const face = c => {
  const p = c.querySelector('.pep');
  return p
    ? [p.offsetLeft + p.offsetWidth * 0.496, p.offsetTop + p.offsetHeight * 0.385, p.offsetWidth * 0.6]
    : [c.offsetWidth * 0.447, c.offsetHeight * 0.36, c.offsetWidth];
};
/** On a computer the board has the whole window and the poster has not. The window stays as it is (#app.field) until the next screen, and the poster lies in the middle of it: see moment.css.
    The poster stands in its place from the first moment, and only looks as if it came out of her square. What it gives back ends when everything rests. */
export function open(s) {
  rest();
  const life = new Animation(new KeyframeEffect(null, null, 1e5)),
    born = performance.now(),
    early = born - found < MAKE - 30;
  let all = [],
    tidy = () => {};
  life.pause();
  const me = (running = {
    s,
    done() {
      if (running !== me) return;
      running = null;
      clearTimeout(next);
      removeEventListener('pointerdown', tap, true);
      for (const [t, k] of ENDS) t.removeEventListener(k, me.done);
      s.style.opacity = '';
      tidy();
      all.forEach(a => a.cancel());
      life.cancel();
      s.classList.add('rest');
      const pep = s.querySelector('.pep');
      if (ui.cur === s && ui.moves.on && pep) rig.mount(pep);
    },
  });
  /** The tap that ends it does only that, unless it is on a button that can already be seen. */
  const tap = e => {
    if (e.button || !e.isPrimary) return;
    me.done();
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('button'),
      b = performance.now() - born > 270 && t && s.contains(t) && !t.matches('.poster') ? t : null;
    if (!b) e.stopPropagation();
    const click = v => {
        off();
        if (b?.contains(v.target)) return;
        v.stopPropagation();
        v.preventDefault();
        b?.click();
      },
      off = () => {
        removeEventListener('click', click, true);
        removeEventListener('pointerdown', off, true);
      };
    addEventListener('click', click, true);
    later(() => addEventListener('pointerdown', off, true));
  };
  const ENDS = [
      [window, 'keydown'],
      [window, 'resize'],
      [document, 'visibilitychange'],
    ],
    next = later(
      () => {
        if (running === me) [all, tidy] = move(s);
      },
      clamp(OPEN - born + found, 16, 90),
    );
  addEventListener('pointerdown', tap, true);
  for (const [t, k] of ENDS) t.addEventListener(k, me.done);
  if (early) queueMicrotask(me.done); /* somebody tapped on the board already */
  else s.style.opacity = 0;
  return life;
}
/** What opens. Always there, between the board and the poster: a new thing among the screens has every one of them styled anew. */
const door = document.createElement('i');
door.className = 'door';
ui.app.append(door);
function move(s) {
  const q = s.querySelector('.in'),
    p = s.querySelector('.poster'),
    cat = p.querySelector('.cat'),
    f = p.querySelector('.fit'),
    slab = s.querySelector(':scope>.slab'),
    acts = s.querySelector(':scope>.acts'),
    low = $$('.treats', q),
    tags = $$('.extras>*', q);
  // all reads first
  const c = box(square()),
    at = box(s),
    I = box(p),
    b = cat && box(cat),
    h = cat && face(cat),
    o = f?.clientWidth && box(f),
    wide = ui.app.classList.contains('field') && ui.wide.matches,
    A = wide ? { x: 0, y: 0, w: ui.app.clientWidth, h: ui.app.clientHeight } : I,
    t = /^\d+:\d\d/.test(f?.textContent) && o && $('#time').clientWidth && box($('#time')),
    clock = t && (wide || t.x + t.w <= I.x + I.w + 1) && t,
    /* beside the board it would come from behind the words */ S = box(slab),
    side = ui.land.matches,
    tops = low.map(e => box(e)),
    drop = I.h - Math.min(S.y - I.y, ...tops.map(r => r.y - I.y)) + 8,
    look = getComputedStyle(p),
    [ink, moon] = [look.backgroundColor, look.backgroundImage];
  const fish = treats(
      s,
      b ? { x: b.x + h[0] - at.x, y: b.y + h[1] + b.h * 0.16 - at.y } : { x: I.cx - at.x, y: I.cy - at.y },
      MOMENT + 40,
    ),
    T = Math.max(700, fish.end) + 40,
    list = [];
  door.style.backgroundColor = ink;
  door.style.backgroundImage = moon;
  Object.assign(door.style, {
    left: A.x + 'px',
    top: A.y + 'px',
    width: A.w + 'px',
    height: A.h + 'px',
    visibility: 'visible',
  });
  p.style.background = 'none';
  s.style.background = 'transparent';
  list.push([
    door,
    [
      {
        transform: `translate(${(c.x - A.x).toFixed(1)}px,${(c.y - A.y).toFixed(1)}px) scale(${(c.w / A.w).toFixed(4)},${(c.h / A.h).toFixed(4)})`,
        at: 0,
        easing: 'cubic-bezier(.3,.7,.1,1)',
      },
      { transform: 'translate(0px,0px) scale(1,1)', at: 260 },
    ],
  ]);
  if (cat) {
    cat.style.transformOrigin = `${h[0]}px ${h[1]}px`;
    list.push([
      cat,
      [
        {
          transform: `translate(${(c.cx - b.x - h[0]).toFixed(1)}px,${(c.cy - b.y - h[1]).toFixed(1)}px) scale(${((c.w * 1.6) / h[2]).toFixed(4)})`,
          at: 0,
          easing: 'cubic-bezier(.3,.8,.4,1)',
        },
        { transform: 'translate(0px,-10px) scale(1.05)', at: MOMENT * 0.62, easing: 'ease-in-out' },
        { transform: 'translate(0px,0px) scale(1)', at: MOMENT },
      ],
    ]);
  }
  if (o) {
    f.style.transformOrigin = '0 0';
    list.push([
      f,
      [
        {
          transform: clock
            ? `translate(${(clock.x - o.x).toFixed(1)}px,${(clock.y - o.y).toFixed(1)}px) scale(${(clock.w / o.w).toFixed(4)},${(clock.h / o.h).toFixed(4)})`
            : 'translate(0px,-130%) scale(1,1)',
          opacity: 0,
          at: 39,
        },
        {
          transform: clock
            ? `translate(${(clock.x - o.x).toFixed(1)}px,${(clock.y - o.y).toFixed(1)}px) scale(${(clock.w / o.w).toFixed(4)},${(clock.h / o.h).toFixed(4)})`
            : 'translate(0px,-130%) scale(1,1)',
          opacity: 1,
          at: 40,
          easing: LAND,
        },
        { transform: 'translate(0px,0px) scale(1,1)', opacity: 1, at: 40 + MOVE },
      ],
    ]);
  }
  const come = (e, x, y, at = 90, ms = 240) =>
    e &&
    list.push([
      e,
      [
        { transform: `translate(${x},${y})`, at, easing: OUT },
        { transform: 'translate(0px,0px)', at: at + ms },
      ],
    ]); // words and buttons are one piece: nothing moves away under a finger
  for (const e of [slab, acts]) come(e, side ? `${S.w + 8}px` : '0px', side ? '0px' : `${drop}px`);
  for (const e of low) come(e, '0px', `${drop}px`);
  for (const e of tags)
    list.push([
      e,
      [
        { transform: 'translate(-104%,0px)', opacity: 0, at: 319 },
        { transform: 'translate(-104%,0px)', opacity: 1, at: 320, easing: OUT },
        { transform: 'translate(0px,0px)', opacity: 1, at: 320 + STEP },
      ],
    ]);
  s.style.opacity = '';
  const all = [...list, ...fish.list].map(([e, l]) => hold(e, T, l));
  all.forEach(a => a.play());
  all[0].onfinish = rest;
  return [
    all,
    () => {
      door.style.visibility = '';
      p.style.background = s.style.background = '';
      if (cat) cat.style.transformOrigin = '';
      if (f) f.style.transformOrigin = '';
      later(fish.off, 260); // that lays the row out, which isn't for the moment in which everything lands
    },
  ];
}

/* ---------- the strip over the board ---------- */
let told = '',
  toldAt = 0,
  touched = -1e4;
for (const t of ['pointerdown', 'pointerup'])
  addEventListener(
    t,
    () => {
      touched = performance.now();
    },
    { capture: true, passive: true },
  );
/** A new line that comes by itself comes up into its place. Not after a touch: there the board answers (a hint, a mistake, an undo), one thing moves at a time, and every motion costs pictures. And not when they follow each other faster than anybody reads. */
const strip = new MutationObserver(() => {
  const e = $('#msg'),
    t = e?.textContent,
    now = performance.now();
  if (!t || t === told) return;
  const quick = now - toldAt < 260;
  told = t;
  toldAt = now;
  if (quick || now - touched < 200 || !ui.moves.on || ui.cur.id !== 'play' || E.G?.won) return;
  line?.cancel();
  line = go(
    e,
    [
      { transform: 'translateY(9px)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    STEP,
    OUT,
  );
});
let line = null;
const heed = () => {
  const e = $('#msg');
  if (e && heed.of !== e) {
    heed.of = e;
    told = e.textContent;
    strip.observe(e, { childList: true, characterData: true, subtree: true });
  }
};
E.on('start', heed);
heed();
E.on('start', () => {
  toldAt = performance.now();
}); // the first line comes with its board
