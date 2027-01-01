// From screen to screen: how a page arrives, and how home, the board and a card open out of what was tapped.
import { $, $$ } from '../lib/dom.js';
import { clamp } from '../lib/math.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { awake, mine, rig } from './living-pepper.js';
import { due, open, rest } from './win-moment.js';
import { rowIn } from './poster-motion.js';
import { sew } from './board-motion.js';
import { deal, hang, shine } from './collection-motion.js';
import { BOUNCY, OUT, SOFT, box, fx, go, later } from './springs.js';
import { cardSmall } from '../art.js';
const { app, moves } = ui;
/* ---------- from screen to screen ---------- */
let pressed = null;
app.addEventListener(
  'click',
  e => {
    pressed = e.target.closest('.kard,[data-p],button');
  },
  true,
);
// What a change of screen has put on for a moment, and how each of it comes off: when its motion ends, or at once when the next change begins before that.
const undo = new Set();
export const settle = () => [...undo].forEach(f => f());
/** f() exactly once: when `an` is over, or by settle(). */
const once = (an, f) => {
  const end = () => {
    if (undo.delete(end)) f();
  };
  undo.add(end);
  an.addEventListener('finish', end);
  an.addEventListener('cancel', end);
  return an;
};
/** The tap itself only sends the page on its way, which the browser then does alone. Everything that wants to know where something is waits for the picture after it: then asking costs nothing, and in the tap it made the browser lay the page out twice.
    `l` stays unseen until then, so that nothing shows in its place before it comes from somewhere else. The page is still below the edge in that picture, so nobody misses it. */
const then = (b, l, fn) => {
  const h = [...l].map(e => e.animate([{ opacity: 0 }, { opacity: 0 }], 1000)),
    end = () => {
      undo.delete(end);
      h.forEach(a => a.cancel());
    };
  undo.add(end);
  ui.after(() => {
    if (!undo.has(end)) return;
    try {
      if (ui.cur === b && moves.on) fn();
    } finally {
      end();
    }
  });
};
/** The screen that is on its way, and how much of the height it is still below its place, so that leaving or coming back early goes on from there. */
let air = null,
  way = { s: null, at: () => 0 };
/* air: what change() wants to happen once the page is on its way */ const below = (s, or) =>
    way.s === s ? clamp(way.at(), 0, 1) : or,
  done = an => an.effect.getComputedTiming().progress ?? 1;
/** The next color rises from below; what stands on it is moved by somebody else. under: behind the screen and not in it, for one whose own things aren't shown yet. */
function rise(b, ms = 200, under, all = ms) {
  const i = document.createElement('div');
  i.className = 'inkin';
  b.style.background = 'transparent';
  if (under) {
    i.style.cssText = `z-index:5;--ink:${b.style.getPropertyValue('--ink')}`;
    b.before(i);
  } else b.prepend(i);
  const a = i.animate(
    [{ transform: 'translateY(100%)', easing: OUT }, { transform: 'none', offset: ms / all }, { transform: 'none' }],
    all,
  );
  way = { s: b, at: () => (i.isConnected ? 1 - (done(a) * all) / ms : 0) };
  const f = () => {
    b.style.background = '';
    i.remove();
  };
  if (under) return once(a, f);
  const off = () => {
    if (undo.delete(off)) f();
  };
  undo.add(off);
  later(off, 640);
  return a;
} // taking it away lays the page out, so that waits until the card lies still, too
/** Which of these are on the screen once the page is in its place, with their boxes. The page itself is still one height below, so everything is measured from its own top. */
const inView = (l, most = 24, page = ui.cur) => {
  const top = page.getBoundingClientRect().top,
    H = page.clientHeight,
    o = [];
  for (const e of l) {
    const r = e.getBoundingClientRect(),
      y = r.top - top;
    if (r.bottom > top && y < H) o.push([e, r]);
    if (o.length >= most || y > H * 1.2) break;
  }
  return o;
};
/** What is on a new page comes one after the other, the last piece within a third of a second. Taps work the whole time. */
function parts(b) {
  if (!moves.on || ui.cur !== b) return;
  const word = b.querySelector('.in .fit'),
    her = b.querySelector('.in .pep,.in .who,.in .cat,.in .poster>img'),
    id = b.id,
    top = 60;
  if (id === 'play' || id === 'end' || id === 'open' || id === 'haul') return;
  queueMicrotask(() => {
    // moved after everything below has been measured
    if (word && !$('#packs .ghost'))
      go(
        word,
        [
          { translate: id === 'one' ? '0 -140%' : '0 -60%', scale: '1.05 .6' },
          { translate: '0 0', scale: '1 1' },
        ],
        420,
        BOUNCY,
        top,
      );
    if (her && id !== 'one' && id !== 'packs')
      go(
        her,
        [
          { translate: '0 34%', scale: '.94 1.1' },
          { translate: '0 0', scale: '1 1' },
        ],
        460,
        BOUNCY,
        top + 20,
      );
    const t = b.querySelector(':scope>.slab b');
    if (t) {
      go(t, [{ translate: '0 52px' }, { translate: '0 0' }], 340, SOFT, 70);
      go(t.nextElementSibling, [{ translate: '0 60px' }, { translate: '0 0' }], 340, SOFT, 90);
    }
    rowIn(b.querySelector(':scope>.acts'), [{ translate: '0 110%' }, { translate: '0 0' }], 260, SOFT, 40, 20);
  });
  if (id === 'packs') {
    inView($$('.pick>[data-p] .art img', b)).forEach(([e], i) =>
      go(
        e,
        [
          { translate: '0 105%', rotate: '14deg' },
          { translate: '0 0', rotate: '0deg' },
        ],
        480,
        BOUNCY,
        70 + i * 34,
      ),
    );
    return;
  }
  // From here to the album the buttons stay where they are and only what is in them moves: a tap in the first moment finds the right one.
  if (id === 'month') {
    const l = [...b.querySelector('.cal').children].slice(8),
      n = l.findIndex(e => e.classList.contains('t'));
    l.forEach((e, i) => {
      if (!e.matches('button')) return;
      const d = n < 0 ? i / 7 : Math.hypot((i % 7) - (n % 7), ((i / 7) | 0) - ((n / 7) | 0));
      for (const c of e.children) go(c, [{ scale: '.2' }, { scale: '1' }], 320, BOUNCY, 60 + d * 22, { end: 600 });
    });
    return;
  } // the days start one after the other and end together
  if (id === 'levels') {
    const c = b.querySelector('.cur'),
      r = c?.getBoundingClientRect();
    inView($$('.nums button', b), 60)
      .filter(([e]) => e !== c)
      .map(([e, q]) => [e, r ? Math.hypot(q.left - r.left, q.top - r.top) * 0.28 : 0])
      .sort((x, y) => x[1] - y[1])
      .slice(0, 24)
      .forEach(([e, far]) =>
        go(e.querySelector('span'), [{ scale: '.1' }, { scale: '1' }], 300, BOUNCY, 50 + Math.min(200, far), {
          end: 700,
        }),
      );
    /* the nearest: with all sixty, every picture the page draws meanwhile took twice as long */ if (c) {
      go(c.querySelector('img'), [{ translate: '0 80%' }, { translate: '0 0' }], 520, BOUNCY, 160);
      go(c.querySelector('span'), [{ scale: '2' }, { scale: '1' }], 380, BOUNCY, 120, { end: 700 });
    }
    return;
  }
  if (id === 'treats' || id === 'stars' || id === 'endless') {
    inView($$('.line,.wish,.three .kard,.seg,.cap', b), 16).forEach(([e], i) =>
      e.matches('.kard')
        ? [...e.children].forEach(c => go(c, [{ scale: '.6' }, { scale: '1' }], 340, BOUNCY, 40 + i * 14, { end: 600 }))
        : go(
            e,
            [{ translate: e.matches('.seg') ? '0 40%' : '60% 0' }, { translate: '0 0' }],
            e.matches('.seg') ? 240 : 280,
            SOFT,
            e.matches('.seg') ? 0 : 20 + i * 12,
            { end: 600 },
          ),
    );
    return;
  }
  if (id === 'album') {
    const l = inView($$('.pg-leaf:not([inert]) .pg-grid>*,.pg>.pg-grid>*,.pg-shelf>button', b), 24);
    if (l[0]?.[0].dataset.pack)
      l.forEach(([e], i) =>
        go(
          e.firstChild,
          [
            { translate: '0 105%', rotate: '14deg' },
            { translate: '0 0', rotate: '0deg' },
          ],
          460,
          BOUNCY,
          60 + i * 30,
        ),
      );
    else deal(b, l);
    return;
  }
  if (id === 'wardrobe') {
    hang(b);
    $$('.rail button', b)
      .slice(0, 8)
      .forEach((e, i) => go(e, [{ translate: '0 110%' }, { translate: '0 0' }], 360, BOUNCY, 90 + i * 28));
    return;
  }
  // What can be tapped is in its place from the start, only what is in it moves: a tap in the first moment finds the right row.
  const from = `${b.clientWidth * 0.6}px 0`;
  inView($$('.line,.wish,.rq,.table li,.pics>*,.fine,.cap,.part-h,.pf-quip,.pf-facts>div', b), 16).forEach(([e], i) => {
    const row = e.matches('li') ? e.firstElementChild || e : e;
    const pic = e.parentNode.matches('.pics');
    for (const c of pic || row.matches('button,.line,.ask') ? row.children : [row])
      if (!c.querySelector('button'))
        go(
          c,
          [pic ? { scale: '.6' } : { translate: from }, pic ? { scale: '1' } : { translate: '0 0' }],
          340,
          SOFT,
          30 + i * 11,
        );
  });
}
/** What a board needs to arrive ends in one moment, and the page that was left is put away after that: each of these costs the page a few frames, and nothing may cost any while the quilt comes together. */
const ALL = 700,
  LAST = ALL + 60;
/** A board that doesn't come from home slides in like any page, and does the same. */
function onto(b, a, z) {
  const f = a.animate(
    [
      { transform: 'none', easing: OUT },
      { transform: 'translateY(-16%) scale(.95)', offset: 240 / LAST },
      { transform: 'translateY(-16%) scale(.95)' },
    ],
    LAST,
  );
  once(f, () => f.cancel());
  const an = b.animate(
    [
      { transform: `translateY(${z * 100}%)`, easing: OUT },
      { transform: 'none', offset: 220 / LAST },
      { transform: 'none' },
    ],
    LAST,
  );
  way = { s: b, at: () => z * (1 - (done(an) * LAST) / 220) };
  return once(an, () => an.cancel());
}
/** From the poster to the board: she stays, everything around her changes. Only the first poster has her and the number of the level; from any other one she comes up behind the board. */
function carry(b, a) {
  if (ui.wide.matches) ui.refit(a); // on a computer the board is wider than the posters, and the number has just moved with it
  const post = $('.p-level.on'),
    from = post?.querySelector('.pep'),
    to = b.querySelector('#watch .pep'),
    num = post?.querySelector('.fit'),
    name = $('#name'),
    p = from && to && box(from),
    q = p && box(to),
    f = num && box(num),
    t = num && box(name); // all reads first
  if (to) rig.mount(to); // it measures too
  if (p) b.classList.add('coming'); // she comes from outside of her corner
  if (p) {
    from.style.visibility = 'hidden';
    to.style.transformOrigin = '0 0';
    const fly = go(
      to,
      [{ transform: `translate(${p.x - q.x}px,${p.y - q.y}px) scale(${p.w / q.w})` }, { transform: 'none' }],
      430,
      SOFT,
      0,
      { end: ALL },
    );
    once(fly, () => {
      from.style.visibility = to.style.transformOrigin = '';
      fly.cancel();
    });
  } else if (to) go(to, [{ translate: '0 60%' }, { translate: '0 0' }], 420, BOUNCY, 60, { end: ALL });
  if (num) {
    const c = num.cloneNode(true);
    c.className = 'fit flown';
    c.style.cssText = `left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px;right:auto;bottom:auto`;
    app.append(c);
    num.style.visibility = 'hidden';
    once(
      c.animate(
        [
          { transform: 'none', opacity: 1, easing: OUT },
          { opacity: 1, offset: 100 / ALL },
          {
            transform: `translate(${t.x + 14 - f.x}px,${t.y - f.y}px) scale(${t.h / f.h})`,
            opacity: 0,
            offset: 300 / ALL,
          },
          { transform: 'none', opacity: 0 },
        ],
        ALL,
      ),
      () => {
        c.remove();
        num.style.visibility = '';
      },
    );
  }
  once(
    go(
      name,
      [
        { scale: '1.35 .8', opacity: 0 },
        { scale: '1.35 .8', opacity: 0, offset: 90 / ALL, easing: BOUNCY },
        { opacity: 0, offset: 130 / ALL },
        { opacity: 1, offset: 190 / ALL },
        { scale: '1', opacity: 1, offset: 510 / ALL },
        { scale: '1', opacity: 1 },
      ],
      ALL,
      'linear',
    ),
    () => b.classList.remove('coming'),
  );
  go($('#play .bar'), [{ translate: '0 -140%' }, { translate: '0 0' }], 320, SOFT, 40, { end: ALL });
  go($('#play .spot'), [{ translate: '0 105%' }, { translate: '0 0' }], 330, OUT, 0, { end: ALL });
  $$('#mode button').forEach((e, i) =>
    go(e, [{ translate: '0 260%' }, { translate: '0 0' }], 320, SOFT, 40 + i * 24, { end: ALL }),
  );
  go($('#play .talk'), [{ scale: '0' }, { scale: '1' }], 360, SOFT, 200, { end: ALL });
  go($('#play .under'), [{ translate: '0 120%' }, { translate: '0 0' }], 320, SOFT, 50, { end: ALL });
  sew(90, false, ALL);
}
let lastNum = ''; /** The number on the level poster now, to see later whether it changed. */
export const home = () => {
  lastNum = $('.p-level .fit span').textContent;
};
/** When the spring of a turning card has gone a quarter and three quarters of its way, 0 to 1: there it stands on edge, and its sides change. As plain moments, because the browser runs an opacity by itself only without a spring in it. */
const EDGE = [0.25, 0.75].map(v => {
  const p = SOFT.startsWith('linear(') ? SOFT.slice(7, -1).split(',').map(Number) : [0, 0.6, 1],
    i = p.findIndex(x => x >= v);
  return (i - (p[i] - v) / (p[i] - p[i - 1])) / (p.length - 1);
});
let tile =
  null; /** The tapped card leaves its place, turns over once in the air and lies down large: what was tapped is what lands. One that nobody has yet lies face down, and stays so. */
function turn(b, from) {
  tile = from;
  pressed = null;
  air = () => over(b, from);
  return rise(b, 180);
}
function over(b, from) {
  const r = box(from),
    w = from.offsetWidth,
    h = from.offsetHeight,
    m = new DOMMatrix(getComputedStyle(from).transform),
    z = Math.atan2(m.b, m.a) * 57.3;
  go(from, [{ opacity: 0 }, { opacity: 0 }], 240, 'linear');
  const k = b.querySelector('.deal .kard');
  if (!k) return;
  k.classList.add('came');
  const q = box(k),
    no = k.matches('.no'),
    at = (x, y, s, t, o, u) => `translate(${x}px,${y}px) rotate(${o}deg) scale(${s},${t}) rotateY(${u}deg)`;
  const s = no ? 0 : Math.min(w / k.offsetWidth, h / k.offsetHeight);
  /* a card keeps its shape in a place of another one */ go(
    k,
    [
      { transform: at(r.cx - q.cx, r.cy - q.cy, s || w / k.offsetWidth, s || h / k.offsetHeight, z, no ? 0 : -360) },
      { transform: at(0, 0, 1, 1, 0, 0) },
    ],
    520,
    SOFT,
  );
  if (no) return;
  const e = document.createElement('i'),
    half = (v, o) => [
      { opacity: v },
      { opacity: v, offset: EDGE[0] },
      { opacity: o, offset: EDGE[0] },
      { opacity: o, offset: EDGE[1] },
      { opacity: v, offset: EDGE[1] },
      { opacity: v },
    ];
  e.className = 'over';
  e.innerHTML = `<img src="${cardSmall('back')}" alt="">`;
  k.append(e);
  const an = go(e, half(0, 1), 520, 'linear');
  an.onfinish = an.oncancel = () => e.remove();
  go(k.querySelector('.face'), half(1, 0), 520, 'linear');
  shine(b, k.of, 200);
}
/** The album stays drawn under a card that was opened from it (.kept, which screens.js then leaves alone), so that coming back has nothing to build: it was 60 ms on a slow phone. Once somebody goes elsewhere it is moved aside at once, and put away when that page has arrived. */
let shelf = 0;
const aside = b => {
  const l = $('#album.kept');
  if (!l) return;
  clearTimeout(shelf);
  if (b === l) l.ariaHidden = null;
  l.style.transform = /^(one|album)$/.test(b.id) ? '' : 'translateX(-102%)';
  if (b.id !== 'one')
    shelf = later(() => {
      l.classList.remove('kept');
      if (ui.cur !== l) l.hidden = true;
      l.style.transform = '';
      l.ariaHidden = null;
    }, 700);
};
// `inert` would style every card in it anew. So the keyboard is sent on from there: to the title of the page in front, or going backwards to its last button.
$('#album').addEventListener('focusin', e => {
  const s = ui.cur;
  if (s.id === 'one' && $('#album.kept'))
    (s.contains(e.relatedTarget) ? $$('button', s).at(-1) : s.querySelector('.slab b'))?.focus();
});
/** The way in, backwards: the card shrinks into its place, and the page behind it sinks. Every piece moves by itself, and they all start and end together. */
function shrink(b, a, k) {
  const c = getComputedStyle(k),
    t = tile,
    q = box(k.parentNode),
    r = box(t),
    at = (x, y, u, s, v) => ({ transform: `translate(${x},${y}) rotateY(${u}) scale(${s},${v})` }),
    [x = '0px', y = '0px'] = c.translate === 'none' ? [] : c.translate.split(' '),
    from = at(x, y, c.rotate === 'none' ? '0deg' : c.rotate.split(' ').at(-1), 1, 1),
    [sx, sy] = [t.offsetWidth / k.offsetWidth, t.offsetHeight / k.offsetHeight],
    s = k.of && Math.min(sx, sy),
    to = at(`${r.cx - q.cx}px`, `${r.cy - q.cy}px`, '0deg', s || sx, s || sy); // all reads first. It floats, so it leaves from where it is
  const Z = { duration: 260, delay: -16, easing: 'cubic-bezier(.3,.7,.1,1)', fill: 'both' },
    O = { ...Z, easing: 'linear' },
    down = [{ transform: 'none' }, { transform: `translateY(${a.clientHeight}px)` }],
    ink = document.createElement('i');
  tile = null;
  a.style.zIndex = 6;
  b.style.zIndex = 1;
  a.inert = true;
  a.style.background = 'transparent';
  ink.className = 'inkin';
  a.prepend(ink);
  k.style.animation = 'none';
  k.querySelector('video')?.pause();
  const an = ink.animate(down, Z),
    l = [
      an,
      ...[...a.querySelectorAll(':scope>:is(.slab,.acts,.corner),.rword')].map(e => e.animate(down, Z)),
      k.animate([from, to], Z),
      k.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], O),
      t.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }], O),
    ];
  const end = () => {
    if (!undo.delete(end)) return;
    l.forEach(e => e.cancel());
    ink.remove();
    a.style.background = k.style.animation = '';
    if (ui.cur !== a) a.style.zIndex = 0;
  };
  undo.add(end);
  an.addEventListener('finish', () => ui.after(() => ui.after(end)));
  return an; // like fall(): it stays down until screens.js has put it away
}
/** Back in the album: the page falls away, everything lies where it was, and the card drops into its place. */
function lay(b, a) {
  const k = a.querySelector('.deal .kard');
  if (
    k &&
    tile?.isConnected &&
    b.contains(tile) &&
    (k.of || (k.matches('.no') && tile.matches('.no') && tile.dataset.id)) === tile.dataset.id
  )
    return shrink(b, a, k);
  a.style.zIndex = 6;
  b.style.zIndex = 1;
  const an = a.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], {
    duration: 210,
    easing: 'cubic-bezier(.5,0,.8,.5)',
    fill: 'forwards',
  });
  an.addEventListener('finish', () => {
    if (ui.cur !== a) a.style.zIndex = 0;
    an.cancel();
  });
  if (tile?.isConnected && b.contains(tile)) go(tile, [{ scale: '1.22' }, { scale: '1' }], 420, BOUNCY, 60);
  tile = null;
  return an;
}
export function enter(b, a, back) {
  const y = below(a, 0),
    z = below(b, 1);
  settle();
  fx.clear();
  aside(b);
  if (b.id === 'open' || b.id === 'haul') {
    rig.stop();
    return b.animate([{ transform: `translateY(${back ? -100 : 100}%)` }, { transform: 'none' }], {
      duration: 220,
      easing: 'cubic-bezier(.3,.7,.1,1)',
    });
  } // an opening moves by itself, and so does what was in it: nothing of ours comes near them
  if (due(b, a)) {
    awake();
    ui.after(rig.stop);
    return once(open(b), rest);
  } // the board stays where it is, and the poster comes out of it
  awake();
  const off = () => {
    if (rig.host && !ui.cur.contains(rig.host)) rig.stop();
  };
  if (b.id === 'play' && a.id === 'home') {
    then(b, [b], () => carry(b, a));
    return once(rise(b, 190, true, LAST), off);
  }
  air = null;
  const an = change(b, a, y, z, back),
    more = air;
  then(
    b,
    back || b.id === 'end' ? [] : b.id === 'play' ? b.children : b.querySelector(':scope>.in')?.children || [],
    () => {
      more?.();
      if (!back) parts(b);
      const m = b.id !== 'end' && mine();
      /* there she comes alive once she has landed: poster-motion.js */ if (m) rig.mount(m);
      else rig.stop();
    },
  );
  return once(an, off); // she doesn't go on breathing on a screen that is away
}
/** y and z: how far below their places the screen that leaves and the one that comes are now, 0 to 1. */
function change(b, a, y, z, back) {
  if (b.id === 'play') {
    air = () => {
      sew(120, false, ALL);
      go($('#watch .pep'), [{ translate: '0 60%' }, { translate: '0 0' }], 420, BOUNCY, 90, { end: ALL });
    };
    return onto(b, a, z);
  }
  if (b.id === 'one') {
    tile = null;
    if (a.id === 'album') {
      a.classList.add('kept');
      a.ariaHidden = 'true';
    }
    if (pressed?.matches('.kard') && a.contains(pressed)) return turn(b, pressed);
  }
  if (b.id === 'album' && a.id === 'one' && back) return lay(b, a);
  return b.id === 'home' ? fall(b, a, y) : slide(b, a, z);
}
/** Back home: the page falls away, and home comes a step closer. */
function fall(b, a, y) {
  a.style.zIndex = 6;
  b.style.zIndex = 1;
  const an = a.animate([{ transform: `translateY(${y * 100}%)` }, { transform: 'translateY(100%)' }], {
    duration: 210 - 110 * y,
    easing: 'cubic-bezier(.5,0,.8,.5)',
    fill: 'forwards',
  });
  way = { s: a, at: () => y + (1 - y) * done(an) };
  const end = () => {
    if (!undo.delete(end)) return;
    an.cancel();
    if (ui.cur !== a) a.style.zIndex = 0;
  };
  undo.add(end);
  an.addEventListener('finish', () => ui.after(() => ui.after(end))); // it stays down until screens.js has put it away, however long that takes
  go($('#pager'), [{ scale: '.93' }, { scale: '1' }], 360, SOFT);
  const n = $('.p-level .fit span'),
    was = lastNum;
  lastNum = n.textContent;
  air = () => {
    // home.js says which poster only after this
    const on = $('.poster.on'),
      ink = on?.style.getPropertyValue('--ink');
    if (!on) return;
    if (b.style.backgroundColor !== ink) b.style.backgroundColor = ink; // what shows around a poster that is a step away. Not --ink, which everything on home would inherit
    if (!was || n.textContent === was || on !== n.closest('.poster')) return;
    const f = n.parentNode,
      c = f.cloneNode(true);
    c.firstElementChild.textContent = was;
    f.after(c);
    once(
      go(
        c,
        [
          { transform: 'none' },
          { transform: 'translateY(-22%) rotate(-3deg)', offset: 0.25 },
          { transform: 'translateY(170%) rotate(16deg)' },
        ],
        560,
        'cubic-bezier(.4,0,.8,.6)',
        260,
        { fill: 'both' },
      ),
      () => c.remove(),
    );
    const next = once(
      go(
        f,
        [
          { translate: '0 -140%', scale: '.9 1.2' },
          { translate: '0 0', scale: '1 1' },
        ],
        620,
        BOUNCY,
        480,
      ),
      () => next.cancel(),
    );
    later(() => {
      if (ui.cur === b) {
        rig.flick(0.2);
        rig.squeeze(260);
      }
    }, 640);
  };
  return an;
}
/** Every other page comes up from below, over the one before. */
function slide(b, a, z) {
  go(a, [{ transform: 'none' }, { transform: 'translateY(-16%) scale(.95)' }], 240, OUT, 0, { fill: 'none' });
  const an = b.animate([{ transform: `translateY(${z * 100}%)` }, { transform: 'none' }], {
    duration: 220,
    easing: 'cubic-bezier(.2,.8,.2,1)',
  });
  way = { s: b, at: () => z * (1 - done(an)) };
  return once(an, () => an.cancel());
}

/** The picture on a tab does what it stands for. */
const ACT = [
  e => go(e, [{ scale: '.5' }, { scale: '1' }], 420, BOUNCY),
  e => go(e, [{ translate: '0 -9px' }, { translate: '0 0' }], 460, BOUNCY),
  e =>
    go(
      e,
      [{ rotate: '0deg' }, { rotate: '-22deg' }, { rotate: '18deg' }, { rotate: '-10deg' }, { rotate: '0deg' }],
      420,
      'ease-in-out',
    ),
  e => go(e, [{ rotate: '-38deg' }, { rotate: '0deg' }], 520, BOUNCY),
  e => go(e, [{ scale: '1.45 .7' }, { scale: '.7 1.3' }, { scale: '1.15 .9' }, { scale: '1' }], 420, 'ease-in-out'),
  e =>
    go(
      e,
      [
        { translate: '0 8px', scale: '1.2 .7' },
        { translate: '0 -5px', scale: '.9 1.15' },
        { translate: '0 0', scale: '1' },
      ],
      420,
      'ease-out',
    ),
];
let tabAt = 0;
new MutationObserver(() => {
  const l = $$('#index button'),
    i = l.findIndex(b => b.getAttribute('aria-current') === 'page');
  if (i < 0 || i === tabAt) return;
  tabAt = i;
  if (!moves.on) return;
  ACT[i](l[i].querySelector('svg'));
  if (ui.cur.id === 'home') {
    rig.stop();
    rig.mount(mine());
  }
}).observe($('#index'), { subtree: true, attributes: true, attributeFilter: ['aria-current'] });

// Browsers without scroll-driven animations get the same depth from a scroll listener.
if (!CSS.supports('animation-timeline', 'view()')) {
  const p = $('#pager'),
    l = $$('.poster', p).map(e => [e.querySelector('.fit'), ...e.querySelectorAll('.slab>*')]);
  let due = 0;
  p.addEventListener(
    'scroll',
    () => {
      due ||= requestAnimationFrame(() => {
        due = 0;
        if (!moves.on) return;
        const at = p.scrollLeft / p.clientWidth || 0;
        l.forEach((es, i) => {
          const k = clamp(i - at, -1, 1);
          es.forEach((e, j) => {
            e.style.translate = k ? `${(k * (j ? 24 : 46)).toFixed(2)}% 0` : '';
          });
        });
      });
    },
    { passive: true },
  );
}
