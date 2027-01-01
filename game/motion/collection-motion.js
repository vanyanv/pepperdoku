// What makes it a treat to go through what is yours: the album, one card up close, the wardrobe. screen-changes.js and poster-motion.js call it, album.js asks it for the next card.
// Only motion and light. What a tap asked for is there without it, and nothing in here runs for somebody who asked for less motion.
import { $$ } from '../lib/dom.js';
import { randomBetween, randomItem } from '../lib/random.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { item } from '../data/pieces.js';
import { S, tone, quiet, wake } from '../sound/opening-sounds.js';
import { BOUNCY, SOFT, STAR, app, box, burst, go, later, thrower } from './springs.js';
import { cardSmall } from '../art.js';
/** How rare it is, 0 to 9 like the cards, also for an outfit, and the light that goes with it. The same light as in an opening. */
export const rank = t => (t.outfit ? [0, 1, 2, 4, 8, 9][t.kind - 10] : t.kind);
export const GLOW = [
  '#dfe8ff',
  '#5b8bff',
  '#ff6a3c',
  '#3dff8f',
  '#ffd02e',
  '#ffb21a',
  '#ff86c8',
  '#ffffff',
  '#a878ff',
  '#ffe9a8',
];
const heard = f => {
  if (!E.S.set.sound) return;
  quiet(true);
  wake();
  try {
    f();
  } catch {}
};
const bit = (host, cls, css, inside = '') => {
  const e = document.createElement('i');
  e.className = cls;
  e.style.cssText = css;
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = inside;
  host.append(e);
  return e;
};
const here = s => ui.cur === s && ui.moves.on;

/* ---------- the album ---------- */
/** Light runs over the rare ones, and over one of them now and then as long as somebody looks. */
function glint(e, wait = 0, all = 620) {
  if (!e.isConnected) return;
  const g = bit(
      e,
      'glint',
      `-webkit-mask:url(${cardSmall(e.dataset.id)}) center/contain no-repeat;mask:url(${cardSmall(e.dataset.id)}) center/contain no-repeat`,
      '<i></i>',
    ),
    a = go(
      g.firstChild,
      [
        { transform: 'translateX(-130%) skewX(-18deg)' },
        { transform: 'translateX(-130%) skewX(-18deg)', offset: wait / all, easing: 'cubic-bezier(.4,0,.5,1)' },
        { transform: 'translateX(330%) skewX(-18deg)', offset: (wait + 620) / all },
        { transform: 'translateX(330%) skewX(-18deg)' },
      ],
      all,
      'linear',
    );
  a.onfinish = a.oncancel = () => g.remove();
}
let idle = 0;
function shimmer(s) {
  clearTimeout(idle);
  idle = later(
    () => {
      if (!here(s) || document.hidden) return;
      const l = $$('.pg-grid .kard', s).filter(
        e => !e.closest('[inert]') && e.dataset.id && rank(item(e.dataset.id)) > 1,
      );
      if (l.length) glint(randomItem(l));
      shimmer(s);
    },
    randomBetween(2200, 4200),
  );
}
const met = new Set(); /* the new ones that have already come in */
/** The cards lie on one pile and fan out to their places. What a pack has just brought comes last, one at a time, from above, and lands with its own light. l: [element, its box], measured before. */
export function deal(s, l) {
  const g = s.querySelector('.pg-leaf:not([inert]) .pg-grid, .pg>.pg-grid');
  if (!g || !l.length) return;
  const G = g.getBoundingClientRect(),
    mx = G.left + G.width / 2,
    my = G.top + G.height * 0.62;
  const fresh = l
      .filter(([e]) => e.matches('.kard') && e.querySelector('strong') && !met.has(e.dataset.id))
      .slice(0, 6),
    old = l.filter(x => !fresh.includes(x));
  fresh.forEach(([e]) => met.add(e.dataset.id));
  old.forEach(([e, r], i) =>
    go(
      e,
      [
        {
          translate: `${mx - r.left - r.width / 2}px ${my - r.top - r.height / 2}px`,
          rotate: `${randomBetween(-13, 13)}deg`,
          scale: '.82',
        },
        { translate: '0 0', rotate: '0deg', scale: '1' },
      ],
      520,
      SOFT,
      30 + i * 17,
      { end: Math.ceil((550 + old.length * 17) / 100) * 100 },
    ),
  );
  if (old.length > 1) heard(() => S.slide());
  const rare = old.filter(([e]) => e.matches('.kard') && rank(item(e.dataset.id)) > 1).slice(0, 8);
  later(() => here(s) && rare.forEach(([e], i) => glint(e, i * 70, 620 + (rare.length - 1) * 70)), 560); // one start and one end for all of them
  const T = 730 + (fresh.length - 1) * 230,
    DROP = 'cubic-bezier(.5,0,.85,.4)';
  fresh.forEach(([e, r], i) => {
    const at = 460 + i * 230,
      t = item(e.dataset.id),
      k = rank(t),
      up = `translate(${(mx - r.left - r.width / 2) * 0.25}px,-46px) scale(2) rotate(${i % 2 ? 11 : -11}deg)`;
    e.style.zIndex = 9;
    later(() => {
      e.style.zIndex = '';
    }, T + 60);
    go(
      e,
      [
        { transform: up, opacity: 0 },
        { transform: up, opacity: 0, offset: at / T, easing: DROP },
        { opacity: 1, offset: (at + 188) / T, easing: DROP },
        { transform: 'scale(1)', opacity: 1, offset: (at + 270) / T },
        { transform: 'scale(1)', opacity: 1 },
      ],
      T,
      'linear',
    ); /* the wait is in the frames, and nothing but transform and opacity: else the page draws every picture of it */
    later(() => {
      if (!here(s) || !e.isConnected) return;
      const w = bit(
          g,
          'thud',
          `left:${r.left - G.left}px;top:${r.top - G.top}px;width:${r.width}px;height:${r.height}px;--g:${GLOW[k]}`,
        ),
        a = go(
          w,
          [
            { opacity: 1, scale: '.9' },
            { opacity: 0, scale: String(1.3 + k * 0.05) },
          ],
          460 + k * 40,
          'cubic-bezier(.1,.7,.3,1)',
          0,
          { fill: 'both' },
        );
      a.onfinish = a.oncancel = () => w.remove();
      go(e, [{ scale: '1.06 .9' }, { scale: '1' }], 380, BOUNCY);
      for (const [o, q] of l)
        if (o !== e) {
          const dx = q.left - r.left,
            dy = q.top - r.top,
            d = Math.hypot(dx, dy);
          if (d < r.width * 1.7)
            go(o, [{ translate: `${(dx / d) * 5}px ${(dy / d) * 5}px` }, { translate: '0 0' }], 340, BOUNCY);
        } /* the ones beside it feel it */
      ui.feel('light');
      heard(() => {
        S.land(i);
        if (k) S.rare(Math.min(k, 6));
      });
      if (k > 1) glint(e, 60, 680);
    }, at + 270);
  });
  shimmer(s);
  hand(g);
}
/** The card under the finger, or under the mouse, leans towards it. */
function hand(g) {
  if (g.hand) return;
  g.hand = true;
  let on = null;
  const off = () => {
    if (on) {
      on.style.rotate = '';
      on = null;
    }
  };
  g.addEventListener('pointermove', e => {
    const k = e.target.closest?.('.kard,.place');
    if (k !== on) off();
    if (!k || !ui.moves.on) return;
    on = k;
    const w = k.offsetWidth,
      h = k.offsetHeight,
      r = g.getBoundingClientRect(),
      x = ((e.clientX - r.left - k.offsetLeft) / w) * 2 - 1,
      y = ((e.clientY - r.top - k.offsetTop) / h) * 2 - 1;
    k.style.rotate = `${-y.toFixed(2)} ${x.toFixed(2)} 0 ${(Math.hypot(x, y) * 13).toFixed(1)}deg`;
  });
  for (const n of ['pointerleave', 'pointercancel', 'pointerup']) g.addEventListener(n, off);
}

/* ---------- one card ---------- */
/** The light behind a card that is up close. How much of it there is says how rare it is. */
const stars = thrower(() => app);
ui.onShow(() => {
  if (!/^(one|shared)$/.test(ui.cur.id)) stars.stop();
});
export function shine(s, id, wait = 0) {
  const d = s.querySelector('.deal'),
    t = item(id);
  if (!d || !t) return;
  const k = rank(t);
  stars.stop();
  s.querySelector('.aura')?.remove();
  const a = document.createElement('div');
  a.className = `aura${k > 3 ? ' top' : ''}`;
  a.inert = true;
  a.style.cssText = `--g:${GLOW[k]};--o:${[0.18, 0.4, 0.55, 0.65, 0.8, 0.85, 0.85, 0.5, 0.95, 1][k]}`;
  a.innerHTML = '<i></i><b></b>';
  d.prepend(a);
  go(
    a,
    [
      { opacity: 0, scale: '.3' },
      { opacity: 1, scale: '1' },
    ],
    620,
    SOFT,
    wait,
    { fill: 'backwards' },
  );
  /* the stars are made while it flies, a third at a time, and only set off when it lands. The card itself is on its way then, its place isn't */
  let set = 0;
  const ms = 620 + k * 30,
    n = 8 + k * 2;
  if (k > 1)
    for (const j of [0, 1, 2])
      later(
        () => {
          if (!here(s) || !a.isConnected) return;
          const r = box(d);
          stars.add(r.cx, r.cy, ms * 1.15, {
            n: Math.ceil((n - j) / 3),
            turn: j / 3,
            colors: j % 2 ? [GLOW[k], '#fff'] : ['#fff', GLOW[k]],
            d: STAR,
            size: 15 + k,
            far: r.w * 0.72,
            ms,
          });
          set++;
        },
        wait + 90 + j * 60,
      );
  later(() => {
    if (!here(s) || !a.isConnected) return;
    heard(() => {
      S.land(0);
      if (k) S.rare(Math.min(k, 6));
    });
    if (set) stars.play();
  }, wait + 330);
}
/** The card is thrown off to one side, and the next one comes from the other. swap() puts it there. */
let busy = 0;
export function toss(k, dir, swap) {
  if (!ui.moves.on || !k?.isConnected) return swap();
  if (performance.now() - busy < 200) return;
  busy = performance.now();
  const s = ui.cur,
    ink = getComputedStyle(s).backgroundColor,
    w = s.clientWidth;
  heard(() => S.slide());
  ui.feel('light');
  k.classList.add('came');
  s.querySelector('.aura')?.remove();
  go(
    k,
    [{ transform: 'none' }, { transform: `translate(${dir * w}px,-5%) rotate(${dir * 19}deg)` }],
    170,
    'cubic-bezier(.4,0,.9,.7)',
    0,
    { fill: 'both' },
  ).onfinish = () => {
    if (ui.cur !== s) return;
    swap();
    const n = s.querySelector('.deal .kard'),
      old = document.createElement('i');
    old.className = 'inkin';
    old.style.background = ink;
    s.prepend(old);
    go(old, [{ opacity: 1 }, { opacity: 0 }], 260, 'linear', 0, { fill: 'both' }).onfinish = () => old.remove();
    if (!n) return;
    n.classList.add('came');
    go(
      n,
      [{ transform: `translate(${-dir * w * 0.9}px,3%) rotate(${-dir * 14}deg)` }, { transform: 'none' }],
      460,
      SOFT,
    );
    if (n.of) shine(s, n.of, 60);
  };
}

/* ---------- the wardrobe ---------- */
/** The lights go on, and everything of hers drops in on its hanger and swings out. */
export function hang(s) {
  const g = s.querySelector('.suits');
  if (!g) return;
  const H = g.clientHeight,
    l = $$('.own img', g)
      .filter(e => e.parentNode.offsetTop - g.scrollTop < H)
      .slice(0, 18);
  l.forEach((e, i) => {
    e.style.transformOrigin = '50% 0';
    go(
      e,
      [{ transform: `translateY(-104%) rotate(${i % 2 ? 9 : -9}deg)` }, { transform: 'none' }],
      640,
      BOUNCY,
      40 + i * 26,
    );
  });
  const d = bit(s, 'lights', '');
  go(d, [{ opacity: 1 }, { opacity: 0 }], 520, 'ease-out', 60, { fill: 'both' }).onfinish = () => d.remove();
  heard(() => {
    S.slide();
    [0, 1, 2, 3].forEach(i =>
      later(() => tone(520 + i * 130 + randomBetween(0, 40), 0.12, 0.03, { type: 'triangle' }), 170 + i * 60),
    );
  });
}
/** She has something new on: a ring of light from where she stands, and the rarer it is, the more of it. e: her picture. */
export function flourish(e, id) {
  const t = item(id),
    s = ui.cur;
  if (!t || id === 'none' || s.id !== 'wardrobe') return;
  const k = rank(t);
  heard(() => {
    S.slide();
    if (k) S.rare(Math.min(k, 6));
  });
  if (k > 1) ui.feel('success');
  if (s.matches('.alive')) return;
  /* outfit-stage.js lights her */ const r = box(e),
    z = Math.min(r.w, r.h),
    c = GLOW[k];
  s.querySelector('.spot2')?.remove();
  const p = document.createElement('div');
  p.className = 'spot2';
  p.inert = true;
  p.style.cssText = `left:${r.cx - z * 0.9}px;top:${r.y + r.h * 0.46 - z * 0.9}px;width:${z * 1.8}px;height:${z * 1.8}px;--g:${c};--o:${0.25 + k * 0.08}`;
  p.innerHTML = '<i></i>'.repeat(k > 3 ? 3 : k > 1 ? 2 : 1) + (k > 3 ? '<b></b>' : '');
  s.querySelector('.fit').before(p);
  [...p.querySelectorAll('i')].forEach((i, n) =>
    go(
      i,
      [
        { transform: 'scale(.25)', opacity: 1 },
        { transform: `scale(${1 + k * 0.04})`, opacity: 0 },
      ],
      620 + k * 30,
      'cubic-bezier(.1,.7,.3,1)',
      n * 130,
      { fill: 'both' },
    ),
  );
  const b = p.querySelector('b');
  if (b)
    go(
      b,
      [
        { opacity: 0, transform: 'scale(.4)' },
        { opacity: 1, transform: 'none' },
      ],
      700,
      SOFT,
      0,
    );
  if (k < 4) later(() => p.remove(), 1100);
  burst(r.x + r.w * 0.5, r.y + r.h * 0.44, {
    n: 10 + k * 3,
    d: STAR,
    colors: ['#fff', c, '#ffbe14'],
    size: 17 + k,
    far: r.w * (0.4 + k * 0.025),
    ms: 560 + k * 40,
  });
}
