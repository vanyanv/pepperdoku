// Pepper's outfits: look through them, try them on, wear one.
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { LIST, LOOKS, PLAIN, PRIZES, item } from '../../data/pieces.js';
import { kindOf, parcel, wish } from '../album/album.js';
import { pacer } from '../../graphics/draw-pace.js';
import * as ui from '../../ui/screens.js';
import { cardSmall, outfitCardSmall, outfitPicture } from '../../art.js';
const { $, HIGH, INK, VIEW, after, cheer, dress, end, feel, fit, go, home, pep } = ui;

const WON = PRIZES.filter(t => t.outfit),
  SUITS = [PLAIN, ...LIST.filter(t => t.outfit)],
  shown = () => [...SUITS, ...WON.filter(t => cards.prizes || cards.own(t.id))];
/** Her pictures, ready to be drawn, so an outfit is there the moment somebody asks for it. The sharp ones take 8 MB each once decoded: only a few
 * stay. The small ones (art/outfits/<id>-s.webp, 7 KB) stay, up to 90: one of them shows in the same frame as the tap, until the sharp one can be drawn. */
const kept = new Map(),
  small = new Map();
function load(id, src, how, all) {
  const i = new Image(),
    p = { i, ready: false };
  i.decoding = how.now ? 'sync' : 'async';
  i.fetchPriority = how.first ? 'high' : 'low';
  i.alt = '';
  p.wait = new Promise((yes, no) => {
    i.onload = yes;
    i.onerror = p.no = no;
  })
    .then(() => i.decode())
    .then(
      () => (p.ready = true),
      () => {
        if (all.get(id) === p) all.delete(id);
        return false;
      },
    );
  i.src = src;
  return p;
}
function picture(id, first) {
  const p = kept.get(id) || load(id, outfitPicture(id), { first }, kept);
  kept.delete(id);
  kept.set(id, p);
  while (kept.size > 6) kept.delete(kept.keys().next().value);
  return p;
}
function tiny(id, first) {
  let p = small.get(id);
  if (!p) p = load(id, outfitPicture(id, 's'), { first, now: true }, small);
  small.delete(id);
  small.set(id, p);
  while (small.size > 90) small.delete(small.keys().next().value);
  return p;
}
/** What was on its way and nobody waits for any more makes room on a slow line. (decode() of a picture that is taken back never ends in Chrome, and then it leaks: so load first.) */
const drop = id => {
  for (const [k, p] of kept)
    if (k !== id && !p.i.complete) {
      p.i.removeAttribute('src');
      p.no();
    }
};

/** A frame later. */
const next = () => new Promise(after);
/** What makes the finest outfits move. Fetched when nothing else is going on, so nobody waits for it later. */
let moves = null;
const world = () =>
  (moves ||= import('../../graphics/outfit-world.js').catch(e => {
    moves = null;
    throw e;
  }));
(window.requestIdleCallback || setTimeout)(() => world().catch(() => {}));
/** Pepper alive, in the place her outfit belongs to: one picture made by the graphics chip, behind everything else on the page. Where that can't be done the poster stays.
 *  show(s, id) puts it there and takes the old one away when the new one is drawn, tilt and press move it. */
let staging = null;
const stage_ = () =>
  (staging ||= import('../../graphics/outfit-stage.js').catch(e => {
    staging = null;
    throw e;
  }));
(window.requestIdleCallback || setTimeout)(() => stage_().catch(() => {}));
const theatre = s => {
  const room = document.createElement('div'),
    pace = pacer('stage'),
    sheet = $('#sheet');
  room.className = 'scene';
  room.setAttribute('aria-hidden', 'true');
  s.querySelector('.in').prepend(room);
  let now = null,
    turn = 0,
    raf = 0,
    from = 0,
    W = 0,
    H = 0,
    lit = 0,
    left = 0;
  const here = () => room.isConnected && ui.cur === s,
    covered = () => document.hidden || s.inert || !sheet.hidden,
    size = () => {
      W = room.clientWidth;
      H = room.clientHeight;
      now?.m.size(W, H, pace.dots('stage'));
    },
    eye = new ResizeObserver(size);
  eye.observe(room);
  const end = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    turn++;
    now?.m.dispose();
    now = null;
    eye.disconnect();
    cover.disconnect();
    document.removeEventListener('visibilitychange', wake);
    room.remove();
  };
  /** Nobody sees it: not even a frame is asked for, and here it is told when to go on. When the page was left the chip gets its memory back a moment later, not while the next page moves. She's built anew when somebody comes back. */
  const wake = () => {
      if (!here()) {
        left ||= setTimeout(end, room.isConnected ? 1000 : 450);
        return;
      }
      if (now && !raf && !covered()) {
        from = 0;
        raf = requestAnimationFrame(draw);
      }
    },
    cover = new MutationObserver(wake);
  cover.observe(s, { attributes: true, attributeFilter: ['inert', 'hidden'] });
  cover.observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', wake);
  const draw = t => {
    raf = 0;
    if (!here()) return wake();
    if (covered() || !now) return;
    raf = requestAnimationFrame(draw);
    if (lit < 1) {
      from ||= t - lit * 900;
      lit = Math.min(1, (t - from) / 900);
      now.m.reveal(1 - (1 - lit) ** 2);
      if (lit === 1 && item(now.id).r) now.m.burst();
    }
    if (!ui.calm.matches) {
      pace.frame(t, 'stage');
      now.m.size(W, H, pace.dots('stage'));
    }
    now.m.render(t);
  };
  const put = e => {
    const b = room.getBoundingClientRect(),
      x = (e.clientX - b.left) / b.width,
      y = (e.clientY - b.top) / b.height;
    return [x, y];
  };
  const me = {
    end,
    done: null /* over when she stands there, or never will */,
    burst: () => now?.m.burst(),
    /** lively: what moves on the poster until then has begun. The pictures come at once; what the page itself has to do waits until everything lies still, one piece in a frame. */
    async show(id, lively) {
      const my = ++turn,
        mine = () => my === turn && here();
      let pics = null,
        m = null,
        over;
      me.done = new Promise(r => {
        over = r;
      });
      try {
        const k = await stage_();
        if (!mine()) return;
        pics = k.ahead(id);
        await still;
        await Promise.race([lively?.(), new Promise(r => setTimeout(r, 150))]);
        await next();
        if (!mine()) return;
        const cv = document.createElement('canvas');
        m = k.mountOutfit(cv, id, {
          pics,
          pause: () => new Promise(r => setTimeout(r, 0)),
          revealed: ui.calm.matches ? 1 : 0,
        });
        pics = null;
        const ok = await m.ready;
        if (!ok || !mine()) {
          if (!ok && my === turn) {
            now?.m.dispose();
            now = null;
            room.replaceChildren();
            s.classList.remove('alive');
          }
          return;
        }
        const look = () => {
          m.size(W, H, pace.dots('stage'));
          m.render(performance.now());
        };
        look();
        await next();
        if (!mine()) return; // the first look takes longest, so nothing else happens in that frame
        const was = now;
        now = { m, id };
        m = null;
        size();
        lit = ui.calm.matches ? 1 : 0;
        from = 0;
        now.m.render(performance.now());
        room.append(cv);
        s.classList.add('alive');
        for (const c of [...room.children]) if (c !== cv) c.remove();
        wake();
        after(() => {
          ui.moves.rest?.();
          living?.stop();
          was?.m.dispose();
        });
      } catch {
        if (my === turn) s.classList.remove('alive');
      } finally {
        m?.dispose();
        pics?.then(
          l => l.forEach(b => b.close?.()),
          () => {},
        );
        over();
      }
    },
    press(e, down) {
      const [x, y] = put(e);
      now?.m.press(x, y, down);
      if (down) now?.m.tilt(x * 2 - 1, y * 2 - 1);
      else now?.m.tilt(null);
    },
  };
  return me;
};
/** The outfit as a card, in the corner. It opens the card. */
const mini = o =>
  o.id === 'none' || !cards.own(o.id)
    ? ''
    : `<button class="mini kard print" aria-label="${o.name} as a card"><img class="face" decoding="async" src="${outfitCardSmall(o.id)}" alt=""></button>`;
/** The page of an outfit has its ink once it's hers. Until then it's gray, so nobody takes a try-on for the real thing. */
const inkFor = o => (cards.own(o.id) ? o.ink : 'ash');
const facts = id => {
  const o = item(id),
    own = !!cards.own(id),
    on = cards.wear === id,
    cost = cards.wish(id),
    mail = own && id !== 'none' && parcel(id);
  const rich = cards.free || cards.treats >= 15,
    save = !own && !o.by,
    back = () => go('wardrobe', id);
  return {
    o,
    own,
    on,
    ink: inkFor(o),
    title: on ? 'Wearing it' : own ? 'You have it' : 'Trying it on',
    note: on
      ? 'On every screen, and on the board.'
      : own
        ? 'Wear it, and the game changes color too.'
        : o.by
          ? `${o.by} to get it.`
          : cards.stars >= cost
            ? `Yours for ${cost} stars. You have ${cards.stars}.`
            : `Yours for ${cost} stars, and you have ${cards.stars}. Every pack you open gives you stars.`,
    acts: [
      own && !on
        ? ['Wear it', () => wear(id), 'go']
        : !save
          ? ['Go play', () => home(0), 'go']
          : cards.stars >= cost
            ? [`Get it for ${cost} stars`, () => wish(id), 'go']
            : rich
              ? ['Open a pack', () => (cards.can(o.pack) ? go('packs', o.pack, back) : go('packs', null, back)), 'go']
              : ['Play for treats', () => home(0), 'go'],
      save ? ['What stars do', stars] : ['Random', s => s.to(s.luck())],
      ...(mail ? [['Share', () => mail.send(), '', mail.ahead]] : []),
    ],
  };
};
const stars = () =>
  ui.sheet(
    `<h2 class="ask2">Stars</h2><p>Every pack you open gives you a star. Stars get you the outfit or the card you want.</p>${ui.row('ok', 'Got it', '', 'quiet')}`,
    { ok: ui.closeSheet },
  );
/** The grid's pictures (art/cards/small/o_<id>.webp, 7 KB), all of them fetched and drawn once as soon as nothing else is going on, and then kept: the grid is whole in the first frame. */
const tiles = new Map(),
  tile = id => {
    const k = `${cards.own(id) ? 'o' : 'n'}_${id}`;
    let i = tiles.get(k);
    if (!i) {
      i = new Image(180, 240);
      i.alt = '';
      i.decoding = 'sync';
      i.onerror = () => {
        if (tiles.get(k) === i) tiles.delete(k);
      };
      i.src = cardSmall(k);
      tiles.set(k, i);
    }
    return i;
  };
/** That many are always there, more than a screen shows. In a longer grid the rest comes when it is less than a screen away, and goes again: a thousand would take 170 MB. */
const FIRST = 60;
function hang(g) {
  const l = [...g.querySelectorAll('[data-o]')],
    put = e => {
      if (!e.querySelector('img')) e.prepend(tile(e.dataset.o));
    };
  l.slice(0, FIRST).forEach(put);
  if (l.length <= FIRST) return;
  const eye = new IntersectionObserver(
    es => {
      if (!g.isConnected) return eye.disconnect();
      for (const { target: e, isIntersecting: on } of es)
        if (on) put(e);
        else {
          const i = e.querySelector('img');
          if (i) {
            i.remove();
            for (const [k, x] of tiles) if (x === i) tiles.delete(k);
          }
        }
    },
    { root: g, rootMargin: '100% 0px' },
  );
  l.slice(FIRST).forEach(e => eye.observe(e));
  g.rest = () => eye.disconnect();
  g.around = e => {
    const i = l.indexOf(e);
    l.slice(Math.max(0, i - FIRST / 2), i + FIRST / 2).forEach(put);
  }; // back from an outfit far down: her row is whole in the first frame
}
const early = async () => {
  if (navigator.connection?.saveData) return;
  for (const o of order().slice(0, FIRST)) {
    const i = tile(o.id);
    await i.decode().catch(() => {});
  }
};
(window.requestIdleCallback || setTimeout)(() => early());

/** Every outfit at once: go('wardrobe'). One of them up close: go('wardrobe', 'pirate'). */
VIEW.wardrobe = (id, now) => (id == null ? all() : one(id, now));

/* All outfits on one screen, in two parts. Hers: large, in full color, and what she wears comes first and is as wide as it takes to fill the last row.
 * Still to find: smaller, on charcoal, only her outline in the outfit's ink. */
const order = () => {
  const on = item(cards.wear),
    l = shown().filter(o => o !== on);
  return [on, ...l.filter(o => cards.own(o.id)), ...l.filter(o => !cards.own(o.id))];
};
/** How many next to each other: [upright, on its side], for n of hers and m to find. */
const across = (n, m) => [
  [m ? (n < 4 ? 3 : n < 13 ? 4 : 5) : 5, m ? (n < 7 ? 6 : 10) : 10],
  [m > 18 ? 6 : m > 8 ? 5 : 4, 10],
];
function all() {
  const L = order(),
    hers = L.filter(o => cards.own(o.id)),
    rest = L.filter(o => !cards.own(o.id)),
    own = hers.length - 1,
    [H, M] = across(hers.length, rest.length),
    wide = c => c - ((hers.length - 1) % c),
    rows = (n, c) => Math.ceil(n / c);
  const html = (o, i) => {
    const mine = cards.own(o.id),
      [a, b] = mine ? H : M,
      x = i ? 1 : wide(a),
      y = i ? 1 : wide(b);
    return `<button class="${mine ? 'own' : 'no'} ${x > 1 ? 'wide' : ''} ${y > 1 ? 'wide2' : ''} ${i ? '' : 'on'}" data-o="${o.id}" ${mine ? '' : `data-n="${o.name}"`} style="--c:${INK(o.ink)};--a:${(120 / a) * x};--b:${(120 / b) * y}" aria-label="${o.name}${i ? (mine ? ', yours' : ', not found yet') : ', wearing it'}">${i ? '' : `<em>Wearing<br>${o.name}</em>`}${mine ? `<small>${o.name}</small>` : ''}</button>`;
  };
  const band = (t, n) => `<h2>${t}<b>${n}</b></h2>`;
  return {
    ink: 'k',
    cls: 'grid',
    title: rest.length ? `${own} of ${L.length - 1} outfits` : `All ${L.length - 1} outfits`,
    note: rest.length
      ? 'Tap one to try it on and see how to get it.'
      : 'She has every single one. Tap one to try it on.',
    back: () => home(4),
    body: `<div class="suits ${rest.length ? '' : 'full'}" role="group" aria-label="Outfits" style="--ra:${rows(hers.length, H[0])};--rb:${rows(hers.length, H[1])};--ma:${rows(rest.length, M[0]) || 1};--mb:${rows(rest.length, M[1]) || 1};--mc:${rows(rest.length, 6) || 1}">${band('Found', own)}${hers.map(html).join('')}${rest.length ? band('Still to find', rest.length) + rest.map(o => html(o, 1)).join('') : ''}</div>`,
    wire: s => {
      hang(s.querySelector('.suits'));
      ui.each(s, '[data-o]', e => {
        feel('light', 1);
        closer(e);
      });
      s.querySelectorAll('[data-o]').forEach(e => {
        e.onpointerdown = () => {
          tiny(e.dataset.o, true);
          picture(e.dataset.o, true);
        };
      });
    },
  };
}
/* The way in and out: the ink of the tapped outfit grows over the grid and Pepper grows with it. Going back, both shrink to her place. Only transforms and
 * opacity move, each in a layer of its own, so the page has nothing to do between the first picture and the last, at 60 or at 120 pictures a second. */
const ZOOM = { duration: 260, delay: -16, easing: 'cubic-bezier(.3,.7,.1,1)', fill: 'both' };
/** Over when nothing zooms. Until then nothing is drawn, built or read ahead. */
let still = Promise.resolve(),
  living = null,
  zooming = false;
const world_ = () => still.then(world);
/** A block of ink over the grid, and how it lies on one outfit. */
const block = (r, b, ink) => {
  const e = document.createElement('i');
  e.className = 'inkb';
  e.style.cssText = `background:${INK(ink)};height:${b.height}px`;
  return [e, `translate(${r.left - b.left}px,${r.top - b.top}px) scale(${r.width / b.width},${r.height / b.height})`];
};
/** From her place on the poster to her place in the grid. The middle of her is .44 down the large picture. */
const from = (r, b) => {
  const w = Math.min(r.width, r.height * 0.9);
  return `translate(${r.left + w / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height * 0.44}px) scale(${(w / b.width) * 1.35})`;
};
function closer(e) {
  const id = e.dataset.o,
    r = e.getBoundingClientRect(),
    g = e.closest('.suits'),
    b = g.getBoundingClientRect();
  let over;
  still = new Promise(r => {
    over = r;
  });
  zooming = !ui.calm.matches;
  if (zooming) {
    document.activeElement?.blur?.();
    /* while nothing has changed yet that costs nothing; later the browser styles the whole old page for it */ Object.assign(
      g.style,
      { width: b.width + 'px', height: b.height + 'px', right: 'auto', bottom: 'auto' },
    );
    g.classList.add('ghost');
    g.rest?.();
  }
  const s = go('wardrobe', id);
  zooming = false;
  if (ui.calm.matches || !s?.querySelector) return over();
  ui.hush(180);
  setTimeout(over, 700);
  requestAnimationFrame(() => {
    // still before the first picture: the page is laid out for it anyway, and once is enough
    const p = s.querySelector('.pep');
    if (ui.cur !== s || !p || !g.isConnected) return over();
    const pb = p.getBoundingClientRect(),
      [k, small] = block(r, b, inkFor(item(id)));
    g.after(k);
    p.style.transformOrigin = '50% 44%';
    p.animate([{ transform: from(r, pb) }, { transform: 'none' }], ZOOM).onfinish = a => {
      a.target.cancel();
      p.style.transformOrigin = '';
    };
    s.querySelectorAll('.in>.fit,.mini,.zoom').forEach(e =>
      e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: ZOOM.duration }),
    );
    k.animate([{ transform: small }, { transform: 'none' }], ZOOM).onfinish = () => {
      k.remove();
      g.closest('.under')?.remove();
      after(() => {
        s.heads?.();
        after(() => {
          over();
          if (p.isConnected && ui.cur === s) ui.moves.wake?.();
        });
      });
    }; // one thing in a frame
  });
}
function back(id) {
  living?.stop();
  living = null;
  ui.moves.rest?.(); // she holds still while she shrinks
  const was = $('#wardrobe .pep'),
    { width, height, left, bottom } = getComputedStyle(was),
    pb = was.getBoundingClientRect();
  let e;
  document.activeElement?.blur?.();
  after(() => {
    if (e?.isConnected && ui.cur.contains(e)) e.focus({ preventScroll: true });
  }); /* before go() asks for the same, so the focus goes there once */
  const s = go('wardrobe'),
    g = s.querySelector('.suits');
  e = g.querySelector(`[data-o="${id}"]`);
  if (!e) return;
  g.around?.(e);
  if (g.scrollHeight > g.clientHeight) e.scrollIntoView({ block: 'nearest' });
  if (ui.calm.matches) return;
  ui.hush(180);
  const r = e.getBoundingClientRect(),
    b = g.getBoundingClientRect(),
    [k, small] = block(r, b, inkFor(item(id))),
    h = Object.assign(document.createElement('div'), { className: 'suits ghost floor' });
  h.inert = true;
  h.style.height = b.height + 'px';
  was.classList.remove('now');
  Object.assign(was.style, {
    width,
    height,
    left,
    bottom: 'auto',
    top: pb.top - b.top + 'px',
    transformOrigin: '50% 44%',
  });
  h.append(k, was);
  g.after(h);
  was.animate([{ transform: 'none' }, { transform: from(r, pb) }], ZOOM);
  k.animate([{ transform: 'none' }, { transform: small }], ZOOM);
  h.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: ZOOM.duration }).onfinish = () =>
    h.remove();
}

const one = (id, now = '') => {
  const L = order();
  if (!L.some(o => o.id === id)) id = 'none';
  const f = facts(id),
    st = { at: id, to: null, luck: null },
    zoom = zooming,
    comes = !zoom && !ui.calm.matches && ui.cur.id !== 'wardrobe';
  const mid = L.findIndex(o => o.id === id),
    head = (o, far) =>
      `<img ${far ? 'loading="lazy"' : ''} fetchpriority="low" decoding="async" width="88" height="88" src="${outfitPicture(o.id, o.place ? 'w' : 'h')}" alt="">`,
    heads = L.map((o, i) => {
      const own = cards.own(o.id);
      return `<button class="r${o.r} ${own ? 'own' : ''}" data-o="${o.id}" style="--c:${INK(o.ink)}" ${o.id === id ? 'aria-current="true"' : ''} aria-label="${o.name}${own ? ', yours' : ', not found yet'}">${Math.abs(i - mid) > 6 ? '' : head(o)}</button>`;
    }).join('');
  const body = `<span class="fit"><span>${f.o.name}</span></span>${pep(id, now)}${mini(f.o)}<button class="zoom" data-all><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M1 1h6v10H1zM9 1h6v10H9zM17 1h6v10h-6zM1 13h6v10H1zM9 13h6v10H9zM17 13h6v10h-6z"/></svg>All outfits</button><div class="rail" role="group" aria-label="Outfits">${zoom ? '' : heads}</div>`;
  if (zoom) {
    const e = ui.cur.querySelector('.in');
    e.classList.add('under');
    e.insertAdjacentHTML('beforebegin', `<div class="in">${body}</div>`);
  } // the grid stays in the page until she covers it: moved, it would be laid out and drawn anew
  return {
    keep: zoom,
    ink: f.ink,
    cls: f.own ? '' : 'try',
    title: f.title,
    note: f.note,
    back: () => back(st.at),
    body,
    acts: f.acts.map(([t, fn, c]) => [t, () => fn(st), c]),
    wire: s => {
      f.acts.forEach((a, i) => a[3]?.(s.querySelectorAll('.acts button')[i]));
      const rail = s.querySelector('.rail'),
        by = new Map(),
        word = s.querySelector('.fit'),
        note = s.querySelector('.slab i'),
        title = s.querySelector('.slab b'),
        acts = s.querySelector('.acts'),
        play = theatre(s);
      let turn = 0;
      s.play = play;
      const fill = () => {
        if (!rail.firstChild) rail.innerHTML = heads;
        if (!by.size) for (const b of rail.children) by.set(b.dataset.o, b);
      }; /** The row is laid out whole, with the heads that can be seen; the others come a few in a frame once nothing moves, or all at once when somebody reaches for the row. */
      const more = async all => {
        fill();
        for (const [i, o] of [...L.entries()]
          .filter(([i]) => !rail.children[i].firstChild)
          .sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid))
          .entries()) {
          if (!all && i % 6 === 0) {
            await next();
            if (!rail.isConnected) return;
          }
          const b = by.get(o[1].id);
          if (!b.firstChild) b.innerHTML = head(o[1], true);
        }
      };
      if (!zoom) {
        fill();
        still = comes ? new Promise(r => setTimeout(r, 720)) : next();
      } // a page that comes from below: until it and what is on it lie still
      const corner = () => {
        const e = s.querySelector('.mini');
        if (e)
          e.onclick = () => {
            feel('light', 1);
            const id = st.at;
            go('one', id, () => go('wardrobe', id));
          };
      };
      corner();
      s.querySelector('[data-all]').onclick = () => {
        feel('light', 1);
        back(st.at);
      };
      /** On the poster only what she wears moves and glows. Its ink stays as it is. */
      const glow = () => {
        const o = item(st.at),
          first =
            s.classList.contains('alive') || !o.world || ui.calm.matches
              ? null
              : world_()
                  .then(m => {
                    const p = s.querySelector('.pep');
                    if (
                      p?.isConnected &&
                      ui.cur === s &&
                      rail.isConnected &&
                      item(st.at) === o &&
                      !s.classList.contains('alive')
                    )
                      return (living = m.live(p, o))?.first;
                  })
                  .catch(() => {});
        play.show(o.id, () => first);
      };
      /** Called with the tap, before her picture is there: what moves gets ready next to it. */
      const wake = id => {
        const i = L.findIndex(o => o.id === id);
        if (!ui.calm.matches)
          world_()
            .then(m => {
              if (ui.cur === s && rail.isConnected && st.at === id)
                return m.ready(
                  L[i],
                  [1, -1].map(d => L[(i + d + L.length) % L.length]),
                  L.length > FIRST ? L.slice(Math.max(0, i - 20), i + 20) : L,
                  () => ui.cur === s && s.isConnected,
                  async () => {
                    await new Promise(r => setTimeout(r, 900));
                    await play.done;
                  },
                );
            })
            .catch(() => {});
      };
      glow();
      wake(id);
      let way = 1,
        dice = '';
      st.luck = () => {
        while (!dice || dice === st.at) dice = L[(Math.random() * L.length) | 0].id;
        return dice;
      }; // rolled before the tap, so that one is ready, too
      /** Reads ahead, two at a time so a tap never queues behind it: the small ones around her, the sharp ones that come next (first the way she is going), then the other small ones, up to 40 to each side. */
      let plan = 0;
      const near = async () => {
        const my = ++plan,
          n = L.length,
          i = L.findIndex(o => o.id === st.at),
          at = d => L[(i + d + n) % n].id,
          far = [...L.keys()]
            .slice(1)
            .map(k => (k % 2 ? (k + 1) / 2 : -k / 2))
            .slice(0, 80)
            .map(at),
          low = far.map(id => () => tiny(id).wait),
          high = [at(way), at(-way), st.luck(), at(2 * way)].map(id => () => picture(id).wait);
        const q = [
          () => tiny(st.luck()).wait,
          ...low.splice(0, 8),
          ...high,
          ...(navigator.connection?.saveData ? [] : low),
        ];
        await still;
        await Promise.all(
          [1, 2].map(async () => {
            while (q.length && my === plan && rail.isConnected && ui.cur === s) await q.shift()();
          }),
        );
      };
      const middle = (b, smooth) =>
        rail.scrollTo({
          left: b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2,
          behavior: smooth && !ui.calm.matches ? 'smooth' : 'instant',
        });
      /** Everything but the picture changes at once; the picture, too: the small one when the sharp one is not there yet. The old outfit only stays while neither is. */
      st.to = async to => {
        if (to === st.at) return;
        fill();
        const my = ++turn;
        plan++;
        const was = by.get(st.at),
          b = by.get(to),
          f = facts(to),
          q = tiny(to, true);
        if (!kept.get(to)?.ready) drop(to);
        const p = picture(to, true),
          a = L.findIndex(o => o.id === st.at),
          z = L.findIndex(o => o.id === to),
          k = (z - a + L.length) % L.length;
        way = k * 2 > L.length ? -1 : 1;
        st.at = to;
        feel('selection', 1);
        wake(to);
        const box = [word.clientWidth, word.clientHeight],
          [wide] = ui.heads(title, [f.title]);
        if (box[0]) middle(b, true); // reads first: a look at a box after the ink and the words have changed is one more layout
        was.removeAttribute('aria-current');
        b.setAttribute('aria-current', 'true');
        s.style.setProperty('--ink', INK(f.ink));
        s.classList.toggle('try', !f.own);
        ui.around(f.ink);
        note.textContent = f.note;
        title.textContent = f.title;
        title.style.fontStretch = wide;
        fit(word, f.o.name, box);
        acts.replaceChildren(
          ...f.acts.map(([t, fn, c = '', ahead]) => {
            const e = document.createElement('button');
            e.textContent = t;
            e.className = c;
            e.onclick = () => {
              feel('light', 1);
              fn(st);
            };
            ahead?.(e);
            return e;
          }),
        );
        s.style.setProperty('--an', f.acts.length);
        ui.roomy(s);
        if (!p.ready && !q.ready)
          await new Promise(r => {
            for (const w of [p.wait, q.wait]) w.then(ok => ok && r());
            Promise.all([p.wait, q.wait]).then(r);
          });
        if (my !== turn || !s.isConnected) return;
        const old = s.querySelector('.pep'),
          e = document.createElement('span');
        e.className = 'pep now';
        e.dataset.pep = '';
        if (q.ready) e.append(q.i);
        if (p.ready || !q.ready) e.append(p.i);
        old.replaceWith(e);
        old.replaceChildren();
        if (ui.moves.on) ui.moves.dress(e, to);
        s.querySelectorAll('.spot2').forEach(p => p.remove());
        s.querySelector('.mini')?.remove();
        e.insertAdjacentHTML('afterend', mini(f.o));
        corner();
        glow();
        if (!(await p.wait) || my !== turn) return;
        if (p.i.parentNode !== e) q.i.after(p.i);
        await p.i.decode().catch(() => {});
        requestAnimationFrame(() => {
          if (my === turn) {
            q.i.remove();
            e.dataset.sharp = '';
            near();
          }
        }); // the small one leaves when the sharp one covers it
      };
      rail.onclick = e => {
        const b = e.target.closest('button');
        if (b) st.to(b.dataset.o);
      };
      if (!zoom)
        requestAnimationFrame(() => {
          if (rail.isConnected) middle(by.get(st.at));
        }); // in the first picture, when the page is laid out anyway
      else {
        let done = false;
        s.heads = () => {
          if (done || !rail.isConnected) return;
          done = true;
          fill();
          middle(by.get(st.at));
          rail.animate([{ opacity: 0 }, { opacity: 1 }], 120);
        };
        still.then(() => s.heads());
      }
      still.then(async () => {
        await play.done;
        await new Promise(r => setTimeout(r, 400));
        more();
      }); // the row of heads waits until she has grown
      rail.onscroll = () => {
        if (st.at !== id) {
          rail.onscroll = null;
          more(true);
        }
      };
      rail.onpointerdown = e => {
        more(true);
        const id = e.target.closest('button')?.dataset.o;
        if (id && id !== st.at) {
          tiny(id, true);
          picture(id, true);
        }
      }; // the finger is down: half of the wait is over before it lifts
      {
        const i = s.querySelector('.pep img'),
          q = tiny(id, true);
        if (!i.complete)
          q.wait.then(ok => {
            if (ok && !turn && !i.complete) i.before(q.i);
          });
        i.decode()
          .catch(() => {})
          .then(() => {
            if (!turn) {
              q.i.remove();
              near();
            }
          });
      }
      let x = null;
      const step = d => {
        const i = L.findIndex(o => o.id === st.at);
        st.to(L[(i + d + L.length) % L.length].id);
      };
      s.onpointerdown = e => {
        x = e.target.closest('button,.rail,.slab') ? null : e.clientX;
        if (x !== null) play.press(e, true);
      };
      s.onpointermove = e => {
        if (x !== null) play.press(e, true);
      };
      s.onpointerup = e => {
        if (x !== null) play.press(e, false);
        if (x !== null && Math.abs(e.clientX - x) < 8) play.burst();
        if (x !== null && Math.abs(e.clientX - x) > 40) step(e.clientX < x ? 1 : -1);
        x = null;
      };
      s.onpointercancel = e => {
        if (x !== null) play.press(e, false);
        x = null;
      };
      s.onkeydown = e => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (d) {
          e.preventDefault();
          const in_ = rail.contains(document.activeElement);
          step(d);
          if (in_) by.get(st.at).focus({ preventScroll: true });
        }
      };
    },
  };
};
export function wear(id) {
  if (!cards.setWear(id)) return ui.toast('Your phone couldn’t save that. Check that it has room left.', 4000);
  feel('success', 1);
  after(dress);
  const o = item(id),
    mail = id !== 'none' && parcel(id); // home and the board change behind the poster, after it has been drawn
  const s = end({
    ink: o.ink,
    big: 'Ta-da',
    art: cheer(0),
    numb: HIGH,
    word: 'All dressed',
    main: 'Show me',
    note: `${id === 'none' ? 'Just Pepper, as she is.' : `${o.name} is on.`}${people.on?.() ? ' Your friends see it too.' : ''}`,
    go: () => home(0),
    tabs: [['Change', () => go('wardrobe')], ...(mail ? [['Share', () => mail.send()]] : [])],
    back: () => go('wardrobe'),
  });
  if (mail) mail.ahead(s.querySelector('.acts button:last-child'));
}
