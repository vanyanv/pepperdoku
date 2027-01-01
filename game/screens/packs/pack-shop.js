// Packs, treats, stars, the odds, opening a pack, and what was in it.
//
// The opening itself is a page of its own, opening/, in a frame. It gets five cards, plays, and hands back. While the pack screen is
// quiet, the frame and the pictures of the next pack are fetched ahead (the pack is dealt from a seed, so what it will hold is
// known), so a tap opens it at once. Nothing ever waits for the frame: when it is late, broken or can't draw, the five cards are
// simply shown, and they were written down before anything moved.
import { E } from '../../state/game.js';
import { audio } from '../../sound/game-sounds.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { LIST, LOOKS, SHELF, item } from '../../data/pieces.js';
import {
  BIG,
  BY,
  DAILY,
  DRESSED,
  FULL,
  GOLDEN,
  HARD,
  PACKS,
  RUNGS,
  SEVENTH,
  SURE,
  empty,
  isPack,
  openStep,
  packAt,
  packSteps,
  step,
} from '../../rules/packs.js';
import { bookOf } from '../../rules/old-chests.js';
import { alive, face, kindOf, lacking, lend, look, marks, parcel, tight, whole as set_ } from '../album/album.js';
import { night } from '../../ui/night-mode.js';
import { early } from '../../state/first-steps.js';
import { PACK } from '../home/home.js';
import * as ui from '../../ui/screens.js';
const {
  $,
  FISH,
  INK,
  VIEW,
  app,
  closeSheet,
  each,
  feel,
  go,
  home,
  lazy,
  onShow,
  pep,
  row,
  setBack,
  sheet,
  show,
  some,
  toast,
  topper,
} = ui;

const NAPS = () => {
  const n = cards.dailies || 0;
  return n % 7 || (n && E.S.daily[E.dayKey()] ? 7 : 0);
};

/* ---------- treats and stars: what playing pays, and what it buys ---------- */
let shopping = '';
ui.onShow((id, was) => {
  if (id === 'treats' || id === 'stars') {
    if (was !== 'treats' && was !== 'stars') shopping = was;
  }
}); // Back from here leads to the packs or the cards, if that is where the player was
const leaveCoins = () => (/^(packs|album)$/.test(shopping) ? go(shopping) : home(3));
VIEW.treats = () => {
  const { treats: today, most, toGo } = cards.day,
    done = !!E.S.daily[E.dayKey()],
    t = cards.treats,
    packs = (t / PACK) | 0,
    pay = (n, t, small, more = '') =>
      `<div class="pay"><b>${n}</b><span>${t}<small>${small}</small>${more}</span></div>`;
  return {
    ink: 'marigold',
    cls: 'sign',
    title: 'Treats',
    note: `${packs ? `Enough for ${packs > 1 ? `${packs.toLocaleString('en-US')} card packs` : 'one card pack'}.` : `${some(PACK - t, 'more treat', 'more treats')} buy a card pack.`} Levels pay however many you play.`,
    back: leaveCoins,
    body: `<div class="list plain"><div class="acchead" style="--c:${INK('marigold')}"><span class="fit"><span>${t.toLocaleString('en-US')}</span></span>${topper('party', 92, -44)}</div>
      ${pay(DAILY, 'Daily puzzle', done ? 'Done for today' : 'Today’s is waiting')}
      ${pay(SEVENTH, 'Every 7th daily', `${7 - toGo} of 7. It’s fine to miss a day`)}
      ${pay(1, 'Any level', `2 for ${FULL} perfect ones a day`)}
      ${pay(HARD, 'Hard level', `Big levels pay ${BIG}`)}
      ${pay('1 to 5', 'Endless, Rush and more', today >= most ? 'That’s all for today' : `Up to ${most} a day`, `<span class="bowl" role="img" aria-label="${today} of ${most} today"><i style="transform:scaleX(${Math.min(1, today / most)})"></i></span>`)}
      ${pay('1 to 15', 'A card you already have', 'It turns into treats')}
      ${cards.free ? pay(cards.free, cards.free > 1 ? 'Free packs' : 'Free pack', 'For any pack you like') : ''}</div>`,
    acts: [
      packs || cards.free
        ? ['Open a pack', () => go('packs'), 'go']
        : [`Play level ${(E.S.lvl + 1).toLocaleString('en-US')}`, () => E.play(), 'go'],
      ['What stars do', () => go('stars')],
    ],
    wire: tight,
  };
};
const next = () => `Play level ${(E.S.lvl + 1).toLocaleString('en-US')}`;
const a_ = t => `${/^[aeiou]/.test(t) && !/^u[a-z]i/.test(t) ? 'an' : 'a'} ${t}`;
VIEW.stars = () => {
  const have = cards.stars,
    rows = RUNGS.map((name, r) => ({ r, name: r === 8 ? 'Outfits' : name, l: lacking(r) })).map(o => ({
      ...o,
      from: o.l.length ? cards.wish(o.l[0].id) : 0,
      to: o.l.length ? cards.wish(o.l.at(-1).id) : 0,
    })),
    open = rows.filter(o => o.l.length),
    can = open.filter(o => o.from <= have),
    next = [...open].sort((a, b) => a.from - b.from).find(o => o.from > have);
  return {
    ink: 'violet',
    cls: 'sign',
    title: some(have, 'star'),
    note: !open.length
      ? 'You have everything there is.'
      : `Every pack gives you a star. ${can.length ? 'Pick any piece you are missing.' : `${next.from - have} more for ${a_(next.r === 8 ? 'outfit' : `${next.name.toLowerCase()} card`)}.`}`,
    back: leaveCoins,
    body: `<div class="list plain"><div class="acchead" style="--c:${INK('violet')}"><span class="fit"><span>Make a wish</span></span>${pep('icedragon')}</div>${rows.map(o => `<button class="row wishrow ${o.l.length && o.from <= have ? '' : 'dim'}" data-r="${o.r}">${marks(o.r)}<span>${o.name}<small>${o.l.length ? `${o.l.length.toLocaleString('en-US')} to find` : 'You have them all'}</small></span>${o.l.length ? `<b>${o.from}${o.to > o.from ? ` to ${o.to}` : ''}${STAR}</b>` : ''}</button>`).join('')}</div>`,
    acts: [
      ['Open a pack', () => go('packs'), 'go'],
      ['What treats do', () => go('treats')],
    ],
    wire: s =>
      each(s, '[data-r]', e => {
        feel('light', 1);
        go('wishes', +e.dataset.r);
      }),
  };
};
const STAR =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#c9a9ff" d="M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z"/></svg>';
/** Treats, stars and free packs, top left. It opens the page that explains them. */
const coins = e => {
  feel('light', 1);
  const at = e.currentTarget.querySelector('[data-stars]').previousElementSibling;
  go(e.detail && e.clientX >= at.getBoundingClientRect().left - 4 && !e.target.closest('em') ? 'stars' : 'treats');
}; // a finger on the stars gets the stars
const purse = () => {
  const t = cards.treats,
    s = cards.stars,
    f = cards.free;
  return `<button class="purse" data-purse aria-label="${some(t, 'treat')}, ${some(s, 'star')}${f ? `, ${some(f, 'free pack')}` : ''}. How to earn more">${FISH}<span>${t.toLocaleString('en-US')}<small>${t === 1 ? 'treat' : 'treats'}</small></span>${STAR}<span data-stars>${s.toLocaleString('en-US')}<small>${s === 1 ? 'star' : 'stars'}</small></span>${f ? `<em>${f} free</em>` : ''}</button>`;
};

/* ---------- packs ---------- */
/** The next packs come from the server, 20 or more at a time. */
const off = () => navigator.onLine === false,
  wait = () =>
    off()
      ? people.on()
        ? 'Opening a pack needs a connection, so what’s inside is safe on your account. Your treats are waiting.'
        : 'You’ve opened every pack on this phone. Go online for a moment and Pepper fetches the next ones. Your treats are safe.'
      : 'Pepper is fetching your next packs. Give her a few seconds, then tap again.';
/** What the big button says for a pack: [text, look]. */
/** What the big button says for a pack: [text, look]. */
const offer = p => {
  const w = cards.why(p),
    n = PACKS[p].price;
  return w === 'free'
    ? ['Open one free', 'go']
    : w === 'yes'
      ? [`<span class="vh">Open for ${n} treats</span><span aria-hidden="true">Open for ${n}</span>${FISH}`, 'go']
      : w === 'wait'
        ? [off() ? 'Go online for more' : 'Fetching packs…', 'off']
        : ['Get treats', 'go'];
};
const press = p => {
  const w = cards.why(p);
  if (w === 'free' || w === 'yes') tear(p);
  else if (w === 'empty') go('treats');
  else toast(wait(), 4000);
};
/** All packs in the order they stand in, on the grid and when swiping: by price, what is only here for a while first, what isn't sold today last. */
const shelf = () => SHELF;
const found = p => {
  const { have, all } = cards.set(p);
  return have === all ? `All ${all} found` : `${have} of ${all} found`;
};
const when = p => LOOKS[p].when;
let last = 0,
  zoomed = null; // the pack that is seen up close, or null on the grid
/** Every pack at once: go('packs'). One of them up close: go('packs', 4). from: what the X does there, for whoever sent the player to that pack. Without it, it leads to the grid. */
VIEW.packs = (p, from) => (p == null ? all(from) : one(p, from));

/* All packs on one screen, by price. The grid is always whole: when a row would have a gap, its first pack is wide. */
/** What a price means for this player right now. */
const enough = price => {
  const t = cards.treats,
    n = Math.floor(t / price).toLocaleString('en-US'),
    f = price <= 15 ? cards.free : 0;
  if (PACKS.some((P, p) => P.price === price && cards.why(p) === 'wait'))
    return off() ? 'Go online for more' : 'Fetching packs…';
  return f
    ? `${f} free${t >= price ? `, then ${n}` : ''}`
    : t >= price
      ? `Enough for ${n}`
      : `${price - t} more needed`;
};
let exit = null; // where the X on the grid leads, when that isn't Cards. exit.row: a row of treats sent the player here, and exit.main is what the big button after the pack says and does
/* The grid (.pk-all) and the pack up close (.pk-one) are two layers of one screen. Whichever isn't seen is built while nothing else is going on, laid out and moved aside (.off), so a tap only swaps them:
 * building the other one in the tap took a tenth of a second on a slow phone. Both set the sizes for themselves in shop.css, so the change of screen doesn't reach what is in them. */
const layer = k => $(`#packs>.in>.${k}`),
  make = html => {
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content.firstElementChild;
  };
let visit = 0; // a new number each time this screen shows something else: what was still being built for the one before stops
function pick() {
  // the grid as it has to be now
  const order = shelf(),
    prices = [...new Set(order.map(p => PACKS[p].price))],
    deep = n => {
      const l = order.filter(p => PACKS[p].price === n).length;
      return l % 3 === 2 && l === 2 ? 1 : Math.ceil(l / 3);
    };
  return `<div class="pk-all"><div class="pick" style="--rows:48px ${prices.map(n => `auto repeat(${deep(n)},minmax(var(--row),1fr))`).join(' ')}"><div class="top">${purse()}<button class="btn small" data-album>My cards</button></div>${prices
    .map(n => {
      const l = order.filter(p => PACKS[p].price === n),
        rest = l.length % 3;
      return `<h2>${n} treats each<small>${enough(n)}</small></h2>${l
        .map((p, i) => {
          const w = rest === 2 && l.length === 2 ? 3 : i ? 2 : rest === 2 ? 4 : rest ? 6 : 2;
          return `<button class="${w > 2 ? 'wide' : ''} ${w === 4 ? 'first' : ''}" style="--c:${INK(LOOKS[p].ink)};grid-column:span ${w}" data-p="${p}" aria-label="${LOOKS[p].name}, ${n} treats. ${when(p)}. ${found(p)}"><span class="art"><img decoding="async" width="400" height="690" src="screens/packs/opening/a/s${LOOKS[p].file}.webp" alt="">${w > 2 ? `<em>${when(p).replace(/ (\d+)$/, '\u00a0$1')}</em>` : ''}</span><b>${LOOKS[p].name}</b><small>${w > 2 ? found(p) : found(p).replace(' found', '')}</small></button>`;
        })
        .join('')}`;
    })
    .join('')}</div></div>`;
}
const arm = (e, html) => {
  e.html = html;
  e.querySelector('[data-album]').onclick = () => {
    feel('light', 1);
    go('album');
  };
  e.querySelector('[data-purse]').onclick = coins;
  each(e, '[data-p]', e => {
    feel('light', 1);
    closer(e);
  });
  e.querySelectorAll('[data-p]').forEach(e => {
    e.onpointerdown = () => fetch_(+e.dataset.p);
  });
  return e;
};
const PICK = ['Pick a pack', 'Tap a pack to see it up close. All have the same chances.'];
function all(from) {
  if (from || !NEAR.has(ui.cur.id)) exit = from || null;
  const here = ui.cur.id === 'packs' && (layer('pk-all') || layer('pk-one')),
    html = pick(),
    old = here ? layer('pk-all') : null,
    up = here ? layer('pk-one') : null;
  zoomed = null;
  visit++;
  if (here && old?.html !== html) {
    const e = arm(make(html), html);
    if (old) old.replaceWith(e);
    else up.before(e);
  } else old?.classList.remove('off');
  if (up && !moving) up.classList.add('off');
  return {
    ink: 'k',
    cls: 'grid',
    title: PICK[0],
    note: PICK[1],
    back: () => (exit ? exit() : home(3)),
    keep: !!here,
    body: html,
    wire: s => {
      const my = visit,
        live = () => my === visit && ui.cur === s;
      if (!here) arm(layer('pk-all'), html);
      else pin(s, 'pk-all');
      const p = shelf().find(p => cards.can(p));
      if (p != null) soon(p, 900);
      setTimeout(() => {
        if (live()) s.classList.add('lit');
      }, 600);
      s.sized = null;
      s.again = () => {
        if (moving) return;
        const y = s.querySelector('.pick').scrollTop,
          on = document.activeElement?.dataset?.p;
        go('packs');
        s.querySelector('.pick').scrollTop = y;
        if (on) s.querySelector(`[data-p="${on}"]`)?.focus({ preventScroll: true });
      };
      (async () => {
        await still;
        await nap(1000);
        await calmly();
        if (!live()) return;
        pin(s, 'pk-all');
        const order = shelf(),
          d = upper(s, order);
        for (let k = 0; k < order.length; k++) {
          await calmly();
          if (!live()) return;
          fill(d, order, k);
        }
        await calmly();
        if (!live()) return;
        const { wide } = measure(d, s.querySelector('.slab b'), order),
          said = new Set();
        for (let k = 0; k < order.length; k++) {
          await calmly();
          if (!live()) return;
          const p = order[k],
            n = LOOKS[p].name,
            o = offer(p),
            t = document.createElement('div');
          t.className = 'dry';
          t.ariaHidden = 'true';
          t.innerHTML = `<div class="slab"><b>${n}</b><b style="font-stretch:${wide[k]}">${n}</b><i>${note(p)}</i></div>${said.has(o[0]) ? '' : ui.buttons([[o[0], 0, o[1]], ['See inside'], ['Odds']])}`;
          said.add(o[0]);
          s.append(t);
          await calmly();
          t.remove();
        }
      })(); // words that were never on the screen take longer than a frame, so each of them is laid out once here, unseen
    },
  };
}
const nap = ms => new Promise(r => setTimeout(r, ms)),
  calmly = () => new Promise(r => setTimeout(() => idle(r), 90)); // one small piece at a time, the frame of the opening gets ready meanwhile
/* The way in and out: the color of the tapped pack grows over the grid, and the pack with it. Going back, it shrinks to its place. The same as the outfits (wardrobe.js):
 * only transforms and opacity move, each in a layer of its own, so the page has nothing to do between the first picture and the last. */
const small_ = p => `background:url(screens/packs/opening/a/s${LOOKS[p].file}.webp) 0 0/100% 100%`; // the grid's picture, until the large one is there
const ZOOM = {
  duration: 260,
  delay: -16,
  /* the first picture has moved already */ easing: 'cubic-bezier(.3,.7,.1,1)',
  fill: 'both',
};
/** Over when nothing zooms. Until then nothing is fetched, built or drawn ahead. */
let still = Promise.resolve(),
  moving = null;
const zoom = () => {
  let over;
  const my = (moving = {});
  still = new Promise(r => {
    over = () => {
      if (moving === my) moving = null;
      r();
    };
  });
  setTimeout(over, 600);
  hold();
  return over;
};
/** The large picture of the pack a finger is on. Half of the wait is over before it lifts. */
let near = { p: -1 };
const fetch_ = p => {
  if (near.p === p) return;
  const i = new Image(),
    my = (near = { p, i, ready: false });
  i.fetchPriority = 'high';
  i.src = `screens/packs/opening/a/w${LOOKS[p].file}.webp`;
  i.decode().then(
    () => {
      my.ready = true;
    },
    () => {
      if (near === my) near = { p: -1 };
    },
  );
};
/** A block of ink over the grid, and how it lies on one pack there. */
const block = (r, b, p) => {
  const e = document.createElement('i');
  e.className = 'inkb';
  e.style.cssText = `background:${INK(LOOKS[p].ink)};height:${b.height}px`;
  return [e, `translate(${r.left - b.left}px,${r.top - b.top}px) scale(${r.width / b.width},${r.height / b.height})`];
};
/** Where the large pack lies, and from there to its place in the grid. b: the box both screens fill. All of it is read before anything is written. */
const HERE = 'translateX(-50%) translate(0,0) scale(1) rotate(-5deg)',
  mid = w => [w.offsetTop + w.offsetHeight / 2, w.offsetWidth],
  there_ = (small, w0, [y, wide], b) =>
    `translateX(-50%) translate(${small.left + small.width / 2 - b.left - b.width / 2}px,${small.top + small.height / 2 - b.top - y}px) scale(${w0 / wide}) rotate(-3deg)`;
let tidy = null;
const settle = () => {
  const f = tidy;
  tidy = null;
  f?.();
}; // what is left to do after a zoom, at the latest when the next one begins
function closer(e) {
  settle();
  const p = +e.dataset.p,
    pic = e.querySelector('img'),
    r = e.getBoundingClientRect(),
    small = pic.getBoundingClientRect(),
    w0 = pic.offsetWidth,
    grid = e.closest('.pick'),
    floor = grid.parentNode,
    b = grid.getBoundingClientRect();
  const over = zoom(),
    s = go('packs', p);
  if (ui.calm.matches || !s?.querySelector) {
    over();
    floor.classList.add('off');
    return;
  }
  ui.hush(180);
  const up = layer('pk-one'),
    card = up.querySelector('.now'),
    w = card.querySelector('.w'),
    from = there_(small, w0, geo.mid, b),
    [k, tile] = block(r, b, p);
  e.classList.remove('down');
  floor.classList.add('ghost');
  up.classList.add('bare');
  up.before(k);
  const l = [
    w.animate([{ transform: from }, { transform: HERE }], ZOOM),
    k.animate([{ transform: tile }, { transform: 'none' }], ZOOM),
  ];
  for (const e of [...card.querySelectorAll('.fit,.tag'), ...up.querySelectorAll('.pips,.zoom')])
    e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], {
      duration: ZOOM.duration,
      delay: ZOOM.delay,
    });
  tidy = () => {
    l.forEach(a => a.cancel());
    up.classList.remove('bare');
    floor.classList.replace('ghost', 'off');
    k.remove();
  };
  const mine = tidy;
  l[1].onfinish = () => {
    over();
    idle(() => {
      if (tidy === mine) settle();
    });
  }; // the packs hide the rest by now
}
function back() {
  settle();
  const p = last,
    up = layer('pk-one'),
    side = up.querySelector('.side'),
    card = side.querySelector('.now'),
    w = card?.querySelector('.w'),
    { rotate, translate } = w ? getComputedStyle(w) : {},
    at = w && (geo?.mid || mid(w));
  const over = zoom(),
    s = go('packs');
  const e = s.querySelector(`[data-p="${p}"]`),
    grid = e.closest('.pick');
  e.focus({ preventScroll: true });
  if (grid.scrollHeight > grid.clientHeight) e.scrollIntoView({ block: 'nearest' });
  if (!card || ui.calm.matches) {
    over();
    up.classList.add('off');
    return;
  }
  ui.hush(180);
  const pic = e.querySelector('img'),
    r = e.getBoundingClientRect(),
    small = pic.getBoundingClientRect(),
    w0 = pic.offsetWidth,
    b = grid.getBoundingClientRect(),
    [k, tile] = block(r, b, p);
  up.classList.add('bare', 'ghost');
  side.before(k);
  const l = [
    w.animate(
      [
        { transform: HERE, rotate, translate },
        { transform: there_(small, w0, at, b), rotate: '0deg', translate: '0 0' },
      ],
      ZOOM,
    ) /* from wherever it hung */,
    k.animate([{ transform: 'none' }, { transform: tile }], ZOOM),
    up.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], {
      duration: ZOOM.duration,
      delay: ZOOM.delay,
      fill: 'both',
    }),
  ];
  tidy = () => {
    up.classList.add('off');
    up.classList.remove('bare', 'ghost');
    k.remove();
    card.classList.remove('now');
    l.forEach(a => a.cancel());
  };
  const mine = tidy;
  l[2].onfinish = () => {
    over();
    idle(() => {
      if (tidy === mine) settle();
    });
  };
}

/** What every pack up close has in common, once it is known: how wide the screen is, how wide each name gets, and where the pack lies on it. */
let geo = null;
ui.onResize(() => {
  geo = null;
});
const measure = (d, title, order, tx = app.style.getPropertyValue('--tx')) =>
  geo?.tx === tx
    ? geo
    : (geo = {
        tx,
        W: d.clientWidth,
        wide: ui.heads(
          title,
          order.map(p => LOOKS[p].name),
        ),
        mid: mid(d.querySelector('.w')),
      });
const slide = (p, here) =>
  `<span class="fit"><span>${LOOKS[p].does}</span></span><img class="w" ${here ? 'fetchpriority="high"' : `fetchpriority="low" data-src="screens/packs/opening/a/w${LOOKS[p].file}.webp"`} decoding="${here && near.p === p && near.ready ? 'sync' : 'async'}" width="640" height="1130" style="${small_(p)}" src="${here ? `screens/packs/opening/a/w${LOOKS[p].file}.webp` : `screens/packs/opening/a/s${LOOKS[p].file}.webp`}" alt="${LOOKS[p].name} pack"><small class="tag">${found(p)}</small>`; // here: with the large picture from the start
const fill = (d, order, k) => {
  const c = d.children[k];
  if (c && !c.firstChild) {
    c.innerHTML = slide(order[k]);
    ui.fit(c.firstChild);
  }
};
const upstairs = (order, i, hot) =>
  `<div class="pk-one ${i < 0 ? 'off' : ''}"><div class="side" tabindex="0" role="group" aria-label="Packs, swipe sideways">${order.map((p, k) => `<div ${k === i ? 'class="now"' : ''} data-n="${p}" style="--ink:${INK(LOOKS[p].ink)}">${k === i ? slide(p, hot) : ''}</div>`).join('')}</div>${purse()}<button class="zoom" data-all><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M1 1h6v10H1zM9 1h6v10H9zM17 1h6v10h-6zM1 13h6v10H1zM9 13h6v10H9zM17 13h6v10h-6z"/></svg>All packs</button><span class="pips ${cards.free ? 'less' : ''}" aria-hidden="true">${order.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span><button class="arr l" ${i ? '' : 'disabled'} aria-label="Pack before"><svg viewBox="0 0 20 32" aria-hidden="true"><path d="M17 3L5 16l12 13" fill="none" stroke="currentColor" stroke-width="6"/></svg></button><button class="arr r" ${i < order.length - 1 ? '' : 'disabled'} aria-label="Next pack"><svg viewBox="0 0 20 32" aria-hidden="true"><path d="M3 3l12 13L3 29" fill="none" stroke="currentColor" stroke-width="6"/></svg></button></div>`;
/** The strip of packs on the layer up close, which is made when it isn't there yet, or stands in another order. */
/** The height of the slab under each of the two stays with it while the other one is there: another one styles and lays out all of it anew. */
const pin = (s, k) => {
  const e = layer(k),
    more = s.style.getPropertyValue('--more') || '0px';
  if (e.more !== more) e.style.setProperty('--more', (e.more = more));
};
const upper = (s, order, i = -1, hot) => {
  let e = layer('pk-one');
  if (e?.order !== order.join()) {
    e?.remove();
    e = make(upstairs(order, i, hot));
    e.order = order.join();
    e.news = news;
    e.style.setProperty('--more', (e.more = '0px'));
    s.querySelector('.in').append(e);
  }
  return e.querySelector('.side');
};

const note = p => {
  const n = LIST.filter(t => t.outfit && t.pack === p).length;
  return `${cards.why(p) === 'empty' ? `${some(PACKS[p].price - cards.treats, 'more treat', 'more treats')} needed` : when(p)}. ${cards.set(p).all} cards to find${n ? `, and ${n} outfits` : ''}. Five in each pack.`;
};
function one(p, from) {
  const order = shelf();
  if (from?.row || (!NEAR.has(ui.cur.id) && ui.cur.id !== 'inside')) exit = from?.row ? from : null;
  let i = Math.max(0, order.indexOf(p));
  last = zoomed = p = order[i];
  const hot = !moving || (near.p === p && near.ready),
    here = ui.cur.id === 'packs' && (layer('pk-all') || layer('pk-one')),
    my = ++visit; // hot: growing out of the grid, a picture that isn't there yet comes when it is over
  if (here) {
    const d = upper(ui.cur, order, i, hot);
    fill(d, order, i);
    if (hot) {
      const w = d.children[i].querySelector('.w');
      if (w.dataset.src) {
        w.decoding = 'sync';
        w.src = w.dataset.src;
        delete w.dataset.src;
      }
    }
    layer('pk-one').classList.remove('off');
    if (!moving) layer('pk-all')?.classList.add('off');
  }
  return {
    ink: LOOKS[p].ink,
    title: LOOKS[p].name,
    note: note(p),
    back: from || back,
    keep: !!here,
    body: here ? '' : upstairs(order, i, hot),
    acts: [
      [
        offer(p)[0],
        () => {
          way = exit?.row ? { main: exit.main, back: exit } : { back: () => go('packs', order[i], from) };
          press(order[i]);
        },
        offer(p)[1],
      ],
      ['See inside', () => go('inside', order[i], () => go('packs', order[i], from))],
      ['Odds', () => odds(order[i])],
    ],
    wire: s => {
      const up = layer('pk-one'),
        d = up.querySelector('.side'),
        title = s.querySelector('.slab b'),
        says = s.querySelector('.slab i'),
        b = s.querySelector('.acts button'),
        pips = [...up.querySelectorAll('.pips i')],
        arr = up.querySelectorAll('.arr'),
        live = () => my === visit && ui.cur === s;
      let rests = 0;
      const early = Object.assign(document.createElement('b'), { ariaHidden: 'true' });
      early.style.cssText = 'position:absolute;top:0;visibility:hidden'; // a name in a width that was never on the screen takes longer than a frame: each of them is laid out once here, before a finger swipes to it
      up.order = order.join();
      if (here) pin(s, 'pk-one');
      const size = () => measure(d, title, order);
      size(); // once, so nothing is measured while a finger moves
      // The pack in front comes first, then the frame it opens in, and the other large pictures one by one after it, the nearest first. Until then they show the grid's.
      // The tap only builds the pack in front; the others come right after, and at the latest with the finger that swipes to them.
      const sides = () => {
        fill(d, order, i - 1);
        fill(d, order, i + 1);
      };
      const large = k => {
          fill(d, order, k);
          const e = d.children[k].querySelector('.w'),
            u = e.dataset.src,
            was = e.src;
          if (u) {
            delete e.dataset.src;
            e.src = u;
            e.onerror = () => {
              e.onerror = null;
              e.src = was;
            }; /* offline: the grid's stays */
          }
          return e;
        },
        there = e =>
          e.complete
            ? 0
            : new Promise(r => {
                for (const n of ['load', 'error']) e.addEventListener(n, r, { once: true });
              });
      (async () => {
        await still;
        if (live()) large(i);
        await nap(250);
        /* the page still slides in */ if (live()) pin(s, 'pk-one');
        const l = [i, i + 1, i - 1, i + 2, i - 2].filter(k => order[k] != null);
        /* the opening gets ready meanwhile, so one thing at a time: a finger that is faster builds its own neighbors */ for (const k of l) {
          await calmly();
          if (!live()) return;
          fill(d, order, k);
        }
        for (const k of l) {
          if (!live()) return;
          if (k === i || !navigator.connection?.saveData) await there(large(k));
          await calmly();
          if (!live()) return;
          Object.assign(early, { textContent: LOOKS[order[k]].name }).style.fontStretch = size().wide[k];
          title.parentNode.append(early);
        }
        early.remove();
        if (layer('pk-all')) return;
        const html = pick(),
          e = arm(make(html), html),
          g = e.firstChild,
          all = [...g.children];
        e.classList.add('off');
        e.html = '';
        g.replaceChildren();
        up.before(e);
        for (const c of all) {
          await calmly();
          if (!live()) return;
          g.append(c);
        }
        e.html = html;
        const t = make(
          `<div class="slab" style="visibility:hidden;padding-bottom:var(--sb)"><b>${PICK[0]}</b><i>${PICK[1]}</i></div>`,
        );
        e.append(t);
        await calmly();
        const over = t.scrollHeight - t.clientHeight;
        t.remove();
        if (live() && over > 1) e.style.setProperty('--more', (e.more = over + 'px'));
      })(); // and last the grid, a pack at a time, for the way back
      const mine = () => {
        up.querySelector('.purse').outerHTML = purse();
        up.querySelector('[data-purse]').onclick = coins;
        up.querySelector('.pips').classList.toggle('less', !!cards.free);
        d.querySelectorAll('[data-n]').forEach(e => {
          const t = e.querySelector('.tag');
          if (t) t.textContent = found(+e.dataset.n);
        });
      };
      const facts = () => {
        const p = (last = zoomed = order[i]),
          [t, c] = offer(p);
        large(i);
        sides();
        clearTimeout(rests);
        rests = setTimeout(() => {
          if (live()) {
            s.style.setProperty('--ink', INK(LOOKS[p].ink));
            if (!navigator.connection?.saveData)
              for (const k of [i + 1, i - 1])
                if (order[k] != null)
                  idle(() => {
                    if (live()) large(k);
                  });
          }
        }, 400);
        /* the packs hide it, and it styles the whole screen anew: once the swipe is over */ if (ui.cur === s)
          ui.around(LOOKS[p].ink);
        title.textContent = LOOKS[p].name;
        title.style.fontStretch = size().wide[i];
        says.textContent = note(p);
        if (b.innerHTML !== t) b.innerHTML = t;
        b.className = c;
        if (c === 'off') b.setAttribute('aria-disabled', 'true');
        else b.removeAttribute('aria-disabled');
        pips.forEach((e, k) => {
          e.classList.toggle('on', k === i);
          d.children[k].classList.toggle('now', k === i);
        });
        arr[0].disabled = !i;
        arr[1].disabled = i === order.length - 1;
        soon(p);
      };
      d.onpointerdown = sides;
      d.onclick = e => {
        if (e.target.closest('.side>[data-n]') && !tearing) {
          feel('light', 1);
          go('inside', order[i], () => go('packs', order[i], from));
        }
      };
      /* a tap on the pack itself looks inside, too */ const to = k => {
        sides();
        d.scrollTo({ left: k * d.clientWidth, behavior: ui.calm.matches ? 'instant' : 'smooth' });
      };
      b.addEventListener(
        'pointerdown',
        () => {
          if (state === 'off' && cards.can(order[i])) boot();
        },
        { passive: true },
      ); // somebody quicker than soon()
      arr[0].onclick = () => {
        feel('light', 1);
        to(i - 1);
      };
      arr[1].onclick = () => {
        feel('light', 1);
        to(i + 1);
      };
      up.querySelector('[data-all]').onclick = () => {
        feel('light', 1);
        back();
      };
      up.querySelector('[data-purse]').onclick = coins;
      d.scrollLeft = i * size().W;
      d.onscroll = () => {
        const { W } = size();
        if (!live() || d.clientWidth !== W) return;
        const k = Math.max(0, Math.min(order.length - 1, Math.round(d.scrollLeft / W)));
        if (k !== i) {
          i = k;
          facts();
          feel('selection');
        } else {
          if (Math.abs(d.scrollLeft - i * W) > 2) sides();
          soon(order[i], 500);
        }
      };
      if (here) {
        pips.forEach((e, k) => {
          e.classList.toggle('on', k === i);
          d.children[k].classList.toggle('now', k === i);
        });
        arr[0].disabled = !i;
        arr[1].disabled = i === order.length - 1;
        if (up.news !== news) mine();
      }
      up.news = news;
      s.again = () => {
        mine();
        facts();
      };
      s.sized = () => {
        d.scrollLeft = i * size().W;
        facts();
      };
      soon(p); // the page was written with this pack in front
    },
  };
}
let news = 0;
/* the counts on a page that isn't seen are old after this */ E.on('cards', () => {
  news++;
  if (ui.cur.id === 'packs' && !tearing) $('#packs').again?.();
});
E.on('people', () => {
  if (ui.cur.id === 'packs') $('#packs').again?.();
});
for (const e of ['online', 'offline'])
  addEventListener(e, () => {
    if (ui.cur.id === 'packs') $('#packs').again?.();
  });
ui.onResize(() => {
  if (ui.cur.id === 'packs') $('#packs').sized?.();
  else if (ui.cur.id === 'open' && frame) post({ do: 'fit', st: px('--st'), sb: px('--sb') });
}); // turned: the notch is somewhere else now

/* ---------- the odds, worked out from the rules every time ---------- */
const often = c => {
  if (c > 0.995) return 'Every pack';
  const n = 1 / c;
  if (n >= 1.75) return `1 in ${Math.round(n).toLocaleString('en-US')} packs`;
  let best = [1, 2];
  for (let b = 2; b < 9; b++) {
    const a = Math.round(c * b);
    if (a < b && Math.abs(a / b - c) < Math.abs(best[0] / best[1] - c) - 0.012) best = [a, b];
  }
  return `${best[0]} in ${best[1]} packs`;
};
function odds(p) {
  const line = (r, name, says) => `<tr><th scope="row">${marks(r)}${name}</th><td>${says}</td></tr>`,
    sure = (n, most) => (most - n < 2 ? 'the next one, for sure' : `at the latest in ${most - n} packs`);
  sheet(
    `<h2>In every pack</h2><p>Five cards. Three are regular, and these come in the other two. Every pack has the same chances${cards.odds(p).length < 8 ? `, and what ${LOOKS[p].name} doesn’t have yet counts for the kind below it` : ''}.</p><table class="odds">${cards
      .odds(p)
      .filter(o => o.rung)
      .map(o => line(o.rung, o.name, often(o.chance)))
      .join(
        '',
      )}${line(8, 'Outfit, on top', often(1 / DRESSED))}</table><p class="after">${cards.odds(p).some(o => o.rung === 4) ? `Your next legendary comes ${sure(cards.dull, BY)}, your` : `${LOOKS[p].name} has no legendary yet, so yours waits for another pack. Your`} next outfit comes ${sure(cards.bare, SURE)}. 1 pack in ${GOLDEN} is golden: all five are full art or better. A pack brings the ones you’re missing first. Treats come from playing. They are never sold.</p>${row('ok', 'Got it', '', 'quiet')}`,
    { ok: closeSheet },
  );
}

/* ---------- the frame a pack is opened in ---------- */
let frame = null,
  state = 'off',
  readyFor = '',
  due = 0,
  late = 0,
  opening = null; // state: off, coming, ready, or plain when this phone can't draw it
const NEAR = new Set(['gift', 'packs', 'open', 'haul', 'treats', 'stars', 'one']),
  SHOP = new Set(['packs', 'haul']),
  HEX = { tomato: '#ff5a36', cobalt: '#4f7dff', marigold: '#ffbe14', pink: '#ff8cbe', leaf: '#2fbf6b' };
const at = p => new URL(p, document.baseURI).href,
  post = m => {
    frame?.contentWindow?.postMessage(m, location.origin);
  }; // in braces: Safari takes a last call in place of its caller, and then the message seems to come from the frame itself
/** Everything the frame has to know about a card. */
const told = ({ id, outfit }) => {
  const t = item(id);
  if (outfit)
    return {
      id: 'f_' + id,
      name: t.name,
      r: 7,
      o: t.kind - 10,
      rung: t.rung,
      kind: kindOf(t),
      world: t.world,
      glow: t.glow,
      f: at(`l/o_${id}-f.webp`),
      ray: HEX[t.ink] || HEX.cobalt,
    };
  return {
    id,
    name: t.name,
    r: t.kind,
    rung: t.rung,
    kind: kindOf(t),
    film: t.art === 'v' ? at(`l/${id}.mp4`) : '',
    heard: t.art === 'v' && LOOKS[t.first].heard ? at(`l/${id}.mp3`) : '',
  };
};
function boot() {
  // the frame loads, and gets its shaders ready
  if (frame || state === 'plain') return;
  state = 'coming';
  lend();
  frame = Object.assign(document.createElement('iframe'), {
    className: 'openf',
    title: 'Opening your pack',
    src: 'screens/packs/opening/index.html',
  });
  $('#open').className = 'scr';
  $('#open').replaceChildren(frame);
}
/** Gives the graphics memory back. */
function drop() {
  clearTimeout(due);
  clearTimeout(late);
  if (!frame) return;
  post({ do: 'free' });
  const f = frame;
  frame = null;
  readyFor = '';
  if (state !== 'plain') state = 'off';
  setTimeout(() => f.remove(), 60);
}
const idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60));
/** A while after the last move on the pack screen, or with the five cards on it: the frame, then the next pack's pictures. Treats, stars and a single card only keep the frame. */
function soon(p, wait = 350) {
  clearTimeout(due);
  due = setTimeout(
    () =>
      idle(() => {
        if (!SHOP.has(ui.cur.id) || !cards.can(p)) return;
        if (state === 'off') boot();
        else if (state === 'ready' && !(ui.cur.id === 'packs' && zoomed == null))
          warm(p); /* the grid only gets the frame ready, so a pack grows out of it with nothing else to do */
      }),
    wait,
  );
}
/** Whatever moves on the page, the frame waits with its work until it is still again. */
let held = 0;
const hold = e => {
  if ((state !== 'ready' && state !== 'coming') || opening || (e?.type === 'pointermove' && !e.buttons)) return;
  const t = performance.now();
  if (t - held > 80) {
    held = t;
    post({ do: 'hold' });
  }
};
for (const e of ['scroll', 'touchmove', 'pointermove', 'pointerdown'])
  document.addEventListener(e, hold, { capture: true, passive: true });
/** cards.peek(p), a few milliseconds at a time: it plays the whole log again, and somebody with hundreds of packs waited for that. It only says which pictures to fetch; what a pack holds is worked out by cards.open(). */
let played = { key: '' },
  asked = 0;
async function peek(p, my) {
  const C = E.S.packs,
    key = [C.seed, C.keys, C.log, E.S.cards.log].join('|');
  if (C.log.length < 200) return cards.peek(p);
  const w = cards.can(p);
  if (!w) return null;
  const T = { list: LIST, seed: C.seed, from: C.seed ? -1 : 0, keys: C.keys, free: Infinity, most: Infinity };
  if (played.key !== key) {
    const old = bookOf(E.S.cards),
      b = empty([...Object.keys(old.own), ...Object.keys(old.shiny)]);
    let t = performance.now();
    for (const x of packSteps(C.log)) {
      if (!step(b, T, x)) break;
      if (performance.now() - t > 4) {
        await new Promise(r => setTimeout(() => idle(r), 24));
        await still;
        if (my !== asked) return null;
        t = performance.now();
      }
    }
    played = { key, b };
  }
  const b = played.b,
    r = step({ ...b, own: { ...b.own }, dry: [...b.dry] }, T, openStep(PACKS[p].id, w === 'free'));
  return r ? r.got.map(g => ({ id: g.item.id, outfit: g.item.outfit })) : null;
}
async function warm(p) {
  if (navigator.connection?.saveData) return;
  const my = ++asked,
    l = await peek(p, my);
  if (!l || my !== asked || opening || state !== 'ready' || !SHOP.has(ui.cur.id)) return;
  const k = p + l.map(c => c.id).join();
  if (k === readyFor) return;
  readyFor = k;
  setTimeout(() => {
    if (readyFor === k && state === 'ready' && !opening) post({ do: 'warm', p, cards: l.map(told), ...room() });
  }, 24);
}
/** How large the frame will be: it has no size of its own while nobody sees it. */
const room = () => ({
  w: app.clientWidth,
  h: app.clientHeight,
  st: px('--st'),
  sb: px('--sb'),
  tx: +app.style.getPropertyValue('--tx') || 1,
});
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
  const m = e.data?.pack;
  if (m === 'ready') {
    state = 'ready';
    if (!opening) post({ do: 'size', ...room() });
    if (opening?.wait) return;
    if (opening) begin();
    else soon(last, 0);
  } else if (m === 'plain') {
    state = 'plain';
    const f = frame;
    frame = null;
    f.remove();
    if (opening) haul();
  } else if (m === 'playing') {
    clearTimeout(late);
    setTimeout(
      () =>
        idle(() => {
          if (opening) cards.treats;
        }),
      400,
    );
  } // counted now, or it waits for the tap that leads to the five cards
  else if (m === 'opened' && opening) haul(); // not when the player left it: the five cards are there already, and came a second time
});
const far = {};
ui.onResize(() => {
  for (const k in far) delete far[k];
});
const px = k => (far[k] ??= tall(k)),
  tall = k => {
    const e = document.createElement('i');
    e.style.cssText = `position:absolute;height:var(${k})`;
    app.append(e);
    const h = e.offsetHeight;
    e.remove();
    return h;
  };
let keys = false;
for (const k of ['keydown', 'pointerdown'])
  addEventListener(
    k,
    () => {
      keys = k === 'keydown';
    },
    { capture: true, passive: true },
  ); // somebody without a finger or a mouse sees which button has the focus in there, from the start
const begin = () => {
  const { p, got } = opening;
  opening.sent = true;
  clearTimeout(late);
  late = setTimeout(haul, 2500);
  post({
    do: 'open',
    p,
    cards: got.map(d => ({ ...told(d), fresh: d.fresh })),
    st: px('--st'),
    sb: px('--sb'),
    tx: +app.style.getPropertyValue('--tx') || 1,
    mute: !E.S.set.sound,
    night: night(),
    buzz: E.S.set.buzz !== false,
    keys,
  });
  ui.after(() => {
    if (ui.cur.id === 'open') frame?.focus();
  });
};
const DEEP = { sky: '#35c3d8', violet: '#a06bff' }; // these two are deeper in there, see open.css
/** The present after the third level: the frame is made ready while it is on the screen, and one tap opens the pack, without the shelf in between. */
export const wrap = () => {
    if (state === 'off') boot();
  },
  present = () => (((way = null), cards.can(0)) ? tear(0) : press(0));
/** From a row that says a pack is ready: that pack up close, with its price and the way to all the others. It is the kind that was opened last, or else the first on the shelf that can be. to: { main: [words, fn], back }: how it goes on after the five cards, and where the X leads. */
export const pickNow = to => {
  const from = Object.assign(() => to.back(), { main: to.main, row: true }),
    last = packSteps(E.S.packs.log.slice(-600))
      .filter(isPack)
      .map(packAt)
      .filter(p => SHELF.includes(p))
      .reverse(),
    l = [...last, ...shelf()],
    p = l.find(p => cards.can(p)) ?? l.find(p => cards.why(p) === 'wait') ?? shelf()[0];
  go('packs', p, from);
};
let way = null; // how it goes on after this pack, for whoever sent the player here
let tearing = false; // the pack screen doesn't count again while it is being left
let deck = null; // the last pack: { p, got, stars, back }
/** Opens a pack. It is paid and written down first. */
function tear(p) {
  if (opening) return;
  tearing = true;
  let r;
  try {
    r = cards.open(p);
  } finally {
    tearing = false;
  }
  if (r?.then) return ask(p, r);
  if (!r) return go('packs', p);
  last = p;
  deck = { p, ...r };
  readyFor = '';
  clearTimeout(due);
  feel('light', 1);
  if (state === 'plain') return haul();
  opening = deck;
  boot();
  $('#open').style.setProperty('--ink', DEEP[LOOKS[p].ink] || INK(LOOKS[p].ink));
  setBack('open', haul);
  show('open');
  if (state === 'ready') begin();
  else late = setTimeout(haul, 1200); // not there yet: the cards themselves don't wait
}
/** With an account the server opens the pack. The screen changes at once, and the cards come with the answer. */
async function ask(p, r) {
  last = p;
  readyFor = '';
  clearTimeout(due);
  feel('light', 1);
  const mine = (opening = { p, wait: true }),
    slow = setTimeout(() => toast('One moment…', 0), 1200);
  if (state !== 'plain') {
    boot();
    $('#open').style.setProperty('--ink', DEEP[LOOKS[p].ink] || INK(LOOKS[p].ink));
    setBack('open', haul);
    show('open');
  }
  let no = '';
  try {
    r = await r;
  } catch (e) {
    r = null;
    no = people.why(e);
  }
  clearTimeout(slow);
  if (ui.$('#toast')?.textContent === 'One moment…') toast('');
  if (opening !== mine) return;
  opening = null;
  if (!r) {
    go('packs', p);
    if (no) toast(no, 4000);
    return;
  }
  deck = { p, ...r };
  if (state === 'plain' || mine.skip) return haul();
  opening = deck;
  if (state === 'ready') begin();
  else late = setTimeout(haul, 1200);
}
/** The five cards. Also where every opening ends that couldn't be shown, or that somebody skipped. */
function haul() {
  if (opening?.wait) {
    opening.skip = true;
    return;
  }
  if (!deck) return;
  clearTimeout(late);
  const was = opening;
  opening = null;
  if (was) post({ do: 'stop' });
  go('haul');
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !opening) drop();
  else if (!document.hidden && NEAR.has(ui.cur.id)) {
    if (ui.cur.id === 'packs' && zoomed == null) $('#packs').again?.();
    /* it may be another day */ soon(last);
  }
});
onShow(id => {
  hold();
  if (!NEAR.has(id)) {
    if (!opening) drop();
  } else if (id !== 'open') soon(last, id === 'packs' ? 350 : 700);
});

/* ---------- what was in it ---------- */
let asks = null; // sign-in-steps.js, once it is there
/** One card at a time comes to life, the rarest outfit in the pack, once the cards lie still. */
const lively = (s, got) => {
  const w = t => (t.r > 7 ? t.r + 1 : [2, 3, 4, 5, 6, 7, 5, 0][t.r]),
    i = got.reduce((b, d, i) => (item(d.id).r > 1 && (b < 0 || w(item(d.id)) >= w(item(got[b].id))) ? i : b), -1);
  if (i > -1)
    setTimeout(() => {
      const k = s.querySelectorAll('.haul .kard')[i];
      if (k && ui.cur === s && deck?.got === got) alive(k, item(got[i].id));
    }, 600);
};
VIEW.haul = () => {
  const { p, got, stars, back } = deck,
    set = cards.set(p),
    w = cards.why(p),
    can = w === 'free' || w === 'yes',
    fresh = got.filter(d => d.fresh),
    best = fresh.findLast(d => item(d.id).rung > 0),
    whole = set.have === set.all && fresh.some(d => item(d.id).pack === p && !item(d.id).outfit),
    golden = got.every(d => item(d.id).rung > 2);
  const wants = Math.min(...LIST.filter(t => !cards.own(t.id)).map(t => cards.wish(t.id))),
    stood = `You have ${some(cards.stars, 'star')}${cards.stars >= wants ? ', enough to pick something' : ''}.`; // wants: the least that anything missing costs
  const guest = people.api && !people.on() && !people.young?.() && E.S.lvl < 3 && cards.stars <= stars,
    out = () => (way?.back ? way.back() : home(3)),
    main = way?.main || [next(), () => E.play()]; // guest: somebody's very first pack
  const top = fresh.reduce((b, d) => (!b || item(d.id).rung >= item(b.id).rung ? d : b), null),
    mail = whole ? set_(p) : top && parcel(top.id, true),
    send = mail && ['Share', () => mail.send()]; // the whole pack, or the best of what is new
  lazy('signin')
    .then(m => {
      asks = m;
    })
    .catch(() => {});
  return {
    ink: LOOKS[p].ink,
    title: whole
      ? 'Set complete'
      : golden
        ? 'A golden pack'
        : early(4)
          ? `${fresh.length} new cards`
          : `${set.have} of ${set.all} cards`,
    note: early(4)
      ? `You have ${set.have} of the ${set.all} ${LOOKS[p].name} cards. Find them under Cards.`
      : `${whole ? `All ${set.all} of ${LOOKS[p].name} are yours.` : fresh.length ? `${LOOKS[p].name}: ${fresh.length} new.` : 'Nothing new.'} +${some(stars, 'star')}${back ? `, +${some(back, 'treat')} for cards you had` : ''}. ${stood}${w === 'free' ? ` ${some(cards.free, 'free pack')} left.` : ''}`,
    back: () => {
      if (!(best && asks?.guardCard(best.id, out))) out();
    },
    body: `<span class="fit rword"><span>${whole ? 'All yours' : golden ? 'Golden!' : 'Yours'}</span></span><div class="haul${got.length > 5 ? ' six' : ''}">${got
      .map((d, i) => {
        const t = item(d.id);
        return `<button class="kard print ${look(t)}" style="--i:${i}" aria-label="${t.name}, ${kindOf(t)}${d.fresh ? ', new' : `, ${some(d.back, 'treat')} back`}">${face(t)}<span class="new ${d.fresh ? '' : 'back2'}">${d.fresh ? 'New' : `${FISH}+${d.back}`}</span></button>`;
      })
      .join('')}</div>`,
    acts: early(8)
      ? [
          [...main, 'go'],
          ['My cards', () => go('album', -2)],
        ]
      : guest
        ? [
            ['Keep them safe', () => ui.need('signin').then(m => m?.join(out, () => go('haul'))), 'go'],
            ['My cards', () => go('album', -2)],
            ...(send ? [send] : []),
          ]
        : [
            [...main, 'go'],
            can
              ? [w === 'free' ? 'Next free one' : 'Open another', () => tear(p)]
              : ['My cards', () => go('album', -2)],
            send || (can ? ['My cards', () => go('album', -2)] : ['All packs', () => go('packs')]),
          ], // the next board first. Three at most: her cards are one tap away on each of the five
    wire: s => {
      each(s, '.haul .kard', (e, i) => go('one', got[i].id, () => go('haul')));
      tight(s);
      lively(s, got);
      mail?.ahead(s.querySelector('.acts button:last-child'));
      if (whole && !deck.sung) {
        deck.sung = true;
        setTimeout(() => {
          audio.play('unlock');
          feel('success');
        }, 500);
      }
    },
  };
};
