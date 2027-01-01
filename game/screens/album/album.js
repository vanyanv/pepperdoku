// The album, one card on its own, and what a card looks like at every size.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { cards } from '../../state/collection/collection.js';
import { ALBUM, LIST, LOOKS, PRIZES, item, kin } from '../../data/pieces.js';
import { RUNGS } from '../../rules/packs.js';
import { postcard } from '../../parts/share-picture.js';
import * as ui from '../../ui/screens.js';
import {
  DEPTH_FOLDER,
  LARGE_FOLDER,
  cardDepth,
  cardFilm,
  cardMedium,
  cardPepper,
  cardScene,
  cardSmall,
  cardSong,
  nineLivesSheet,
  outfitCardMedium,
  outfitCardSmall,
  outfitPepper,
  outfitScene,
  outfitTile,
  packBack,
  packOnShelf,
  sinPackSheet,
} from '../../art.js';
const { $, FISH, INK, PAW, VIEW, calm, feel, go, home, show, some, toast, wipe } = ui;

/* ---------- a card ---------- */
/** The ground a card stands on, by how rare it is. */
export const INKS = ['leaf', 'cobalt', 'tomato', 'leaf', 'marigold', 'marigold', 'pink', 'paper', 'violet', 'marigold'];
const svg = (d, w = 20) => `<svg viewBox="0 0 ${w} 20" aria-hidden="true"><path fill="#0f0d0e" d="${d}"/></svg>`,
  STAR = svg('M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z'),
  CROWN = svg('M1 4l6 5 5-8 5 8 6-5-2 14H3z', 24),
  HANGER = svg('M12 1a4 4 0 0 1 2 7.500l9 6V18H1v-3.500l9-6V7l2-1-1-2-3 1a4 4 0 0 1 4-4zM12 10.500L6 15h12z', 24);
const PRINTS = [PAW, PAW + PAW, PAW + PAW + PAW, STAR, PAW.repeat(4), STAR + STAR, STAR.repeat(3), CROWN, HANGER];
/** The color of each rung, and its marks: one to four paws, one to three stars, a crown for the family, a hanger for an outfit. They stand beside a card and never on it. */
export const RINK = ['paper', 'cobalt', 'tomato', 'leaf', 'marigold', 'violet', 'sky', 'pink', 'gold'],
  marks = r => `<span class="paws" style="--ri:${INK(RINK[r])}" aria-hidden="true">${PRINTS[r]}</span>`;
/** "Rare", "Movie", "Outfit": how rare a thing is. */
export const kindOf = t => RUNGS[t.rung];
/** Where a thing is found: "Nine Lives", or for the family "in every pack". */
const home_ = t => (t.pack < 0 ? 'won by playing' : kin(t) ? 'in every pack' : LOOKS[t.pack].name);
/** A card nobody has yet lies face down: Pepper's back, her tail a question mark. */
export const turned = p => `<img class="turned" loading="lazy" decoding="async" src="${packBack(p)}" alt="">`;
/** What a card's element is called. An outfit is as rare as a card with the same marks. */
export const look = t => `r${t.r}${t.outfit ? ' suit' : ''}`;
/** Behind the two rarest kinds stands a sun. */
const rays = t => (t.r > 7 ? '<i class="rays"></i>' : '');
/** A printed card is one picture, with its shape, its name and how rare it is in it (tools/print.cjs). small: for the album. */
export const printed = (t, small) =>
  (t.outfit ? (small ? outfitCardSmall : outfitCardMedium) : small ? cardSmall : cardMedium)(t.id);
/** A card or an outfit as in a pack, for the size of a palm. */
export const face = t =>
  `${rays(t)}<img class="face" decoding="async" width="480" height="672" src="${printed(t)}" alt="">`;
const LIES = 560; /* ms until a card that comes in lies still: nothing is built before that */
/** Films on their way, and the last two that came: the one behind "Next" is here before the tap. */
const films = new Map(),
  hush = id => {
    for (const [k, f] of films)
      if (k !== id && !f.here) {
        films.delete(k);
        f.stop.abort();
      }
  }; // one that nobody waits for any more makes room on a slow line
function reel(id, priority) {
  let f = films.get(id);
  if (!f) {
    const stop = new AbortController();
    f = {
      stop,
      here: false,
      film: fetch(cardFilm(id), { signal: stop.signal, priority }).then(r => {
        if (!r.ok) throw Error(r.status);
        return r.blob();
      }),
    };
    f.film.then(
      () => {
        f.here = true;
      },
      () => {
        if (films.get(id) === f) films.delete(id);
      },
    );
  }
  films.delete(id);
  films.set(id, f);
  if (films.size > 2) {
    const [k, old] = films.entries().next().value;
    films.delete(k);
    if (!old.here) old.stop.abort();
  }
  return f.film;
}
const moving = t => t.art === 'v' && !calm.matches && !navigator.connection?.saveData;
/** The card itself, for the graphics chip: foil that answers to the light, depth, and what lives in the painting. Its picture lies there until the card can take over, in the same place. */
let print = null;
const press = () =>
  (print ||= Promise.all([
    import('../../graphics/owned-card.js').then(async m => {
      await m.awake();
      return m;
    }),
    fetch('lines.json')
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({})),
  ]).catch(e => {
    print = null;
    throw e;
  }));
const ROOM = 0.8,
  FONT =
    'anybody.woff2'; /* how much of its canvas a card takes: the rest is for the corners that lean out, and its shadow */
const PRESS = { pics: LARGE_FOLDER, depth: DEPTH_FOLDER, font: FONT, room: ROOM };
/** The pack opening is a page in a frame (screens/packs/opening/): it shows the same card, made here. pause: waits for a quiet moment, between two steps of the work */
export const lend = () => {
  window.pdCard ||= async (canvas, id, pause) => {
    const [m, lines] = await press();
    return m.mountOwned(canvas, id, { ...PRESS, lines, pause });
  };
  press().catch(() => {});
};
/** The chip gets its first program while somebody looks at the album and nothing moves, and not while the first card flies. */
ui.onShow(id => {
  if (id === 'album' && !print && !navigator.connection?.saveData)
    setTimeout(() => {
      if (ui.cur.id === 'album' && cards.newest.length) press().catch(() => {});
    }, 2600);
});
async function wake(k, t, { hand = true } = {}) {
  hush(t.id);
  const plays = moving(t);
  const full = plays && hand && t.first >= NINE;
  /* its film fills the whole card, name and foil too: it plays when somebody asks for it */ if (plays)
    k.reel = reel(t.id, full ? 'low' : 'high').catch(() => {});
  const lies = new Promise(r => setTimeout(r, LIES)),
    here = () => k.isConnected && k.closest('.scr') === ui.cur;
  let m = null;
  try {
    const [{ mountOwned }, lines] = await press();
    await lies;
    await new Promise(r => setTimeout(r, 20));
    /* a moment of its own */ if (!here()) return;
    const c = document.createElement('canvas');
    c.className = 'live';
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `inset:${(1 - 1 / ROOM) * 50}%;width:${100 / ROOM}%;height:${100 / ROOM}%`;
    m = mountOwned(c, t.id, { ...PRESS, lines });
    if (!(await m.ready) || !here()) return m.dispose(); /* without a graphics chip its picture stays */
    const fit = () => {
      const w = k.clientWidth / ROOM,
        h = k.clientHeight / ROOM;
      m.size(w, h, Math.min(devicePixelRatio || 1, Math.max(2, Math.min(2.5, Math.sqrt(12e5 / (w * h))))));
    };
    /* a large card gets by with fewer dots for each point */ fit();
    k.card = m;
    let whole = false,
      seen = true,
      till = 0,
      video = null,
      song = null,
      part = 0,
      last = 0,
      left = 0,
      ends = false,
      bye = [],
      busy = false;
    const eye = new IntersectionObserver(([e]) => {
        seen = e.isIntersecting;
      }),
      box = new ResizeObserver(fit);
    eye.observe(k);
    box.observe(k);
    k.stir = () => {
      till = performance.now() + 1500;
    };
    const step = now => {
      const mine = k.closest('.scr') === ui.cur;
      left = mine ? 0 : left || now;
      if (!k.isConnected || (left && now - left > 1000)) {
        /* its screen is gone, and is built anew when somebody comes back: the graphics chip gets its memory back */ eye.disconnect();
        box.disconnect();
        m.dispose();
        c.remove();
        k.classList.remove('on');
        if (video) {
          if (hand) audio.hushFilm();
          video.pause();
          URL.revokeObjectURL(video.src);
        }
        return;
      }
      requestAnimationFrame(step);
      const on = seen && mine;
      if (video && on === video.paused) {
        if (on) video.play().catch(() => {});
        else {
          video.pause();
          if (hand) audio.hushFilm();
        }
      }
      if (!on || (calm.matches && now > till)) {
        last = now;
        return;
      }
      if (!ends && video?.readyState > 1 && part < 1) {
        if (song) {
          const s = song,
            v = video;
          song = null;
          s.then(b => b && k.isConnected && audio.film(b, () => (v.paused ? null : v.currentTime)));
        }
        part = Math.min(1, part + Math.min(50, now - last) / 700);
        m.film(video, part);
      } else if (video && ends) {
        part = Math.max(0, part - Math.min(50, now - last) / 450);
        m.film(video, part);
        if (!part) {
          video.pause();
          m.film(null, 0);
          video = null;
          ends = false;
        }
      }
      last = now;
      if (!whole) m.render(now);
    };
    m.render(performance.now());
    k.append(c);
    requestAnimationFrame(() => k.classList.add('on'));
    k.stir();
    if (hand) {
      lean(k, m);
      if (!calm.matches) greet(k, m);
    }
    requestAnimationFrame(step);
    if (plays) {
      if (!full && hand && LOOKS[t.first].heard && audio.heard())
        song = fetch(cardSong(t.id))
          .then(r => (r.ok ? r.arrayBuffer() : null))
          .catch(() => null);
      const b = await k.reel;
      let tune = null;
      if (!b || !c.isConnected) return;
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, src: URL.createObjectURL(b) });
      await v.play();
      if (!c.isConnected) return URL.revokeObjectURL(v.src);
      if (full) v.pause();
      else video = v;
      if (hand)
        watch(k, async b => {
          if (busy) return;
          busy = true;
          bye.forEach(clearTimeout);
          /* the end of the last showing must not stop this one */ v.currentTime = 0;
          if (full) {
            video = v;
            part = 1;
            ends = false;
            m.film(v, 1);
            v.play().catch(() => {});
          }
          if (audio.heard())
            ((song = null),
            (tune ||= fetch(cardSong(t.id))
              .then(r => (r.ok ? r.arrayBuffer() : null))
              .catch(() => null))).then(
              b => b && k.isConnected && audio.film(b.slice(0), () => (v.paused ? null : v.currentTime)),
            );
          const { cinema } = await import('../../motion/card-film.js').catch(() => ({}));
          if (!cinema || !k.isConnected) {
            busy = false;
            ends = full;
            return;
          }
          m.tilt(null);
          const s = cinema(v, {
            id: t.id,
            at: () => {
              const r = k.getBoundingClientRect();
              return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
            },
            pic: cardSmall(t.id),
            big: ui.large(16) / 16,
            inset: parseFloat(getComputedStyle(b).getPropertyValue('--sb')) || 0,
            done: skipped => {
              busy = false;
              bye = [
                setTimeout(() => {
                  whole = false;
                }, 240),
                full &&
                  setTimeout(() => {
                    ends = true;
                  }, 620),
              ];
              /* it lies in the card again, and the card comes back */ if (skipped || full) audio.hushFilm();
              b.focus({ preventScroll: true });
            },
          });
          requestAnimationFrame(() => {
            whole = !s.gone();
          });
        });
    }
  } catch {}
}
/** The button that shows the film on the whole screen again. */
function watch(k, play) {
  const b = document.createElement('button');
  b.className = 'filmb';
  b.innerHTML =
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M5 2.500v15L17.500 10z"/></svg>Watch';
  b.setAttribute('aria-label', 'Watch the film on the whole screen');
  b.onclick = () => {
    feel('light', 1);
    play(b);
  };
  k.after(b);
}
/** The rarest card of a pack comes to life while the five lie there. */
export const alive = (k, t) => {
  if (!calm.matches && !navigator.connection?.saveData) wake(k, t, { hand: false });
};
/** It swings in, with a flash over its foil. */
function greet(k, m) {
  m.tilt(-0.9, 0.3);
  m.press(0.35, 0.3, true);
  setTimeout(() => {
    if (k.classList.contains('held')) return;
    m.press(0.5, 0.5, false);
    m.tilt(null);
  }, 450);
}
/** A finger tilts the card and is a lamp on its foil. A tap turns it over, a flick brings the next one. */
function lean(k, m) {
  let from = null,
    moved = 0,
    path = [],
    began = 0;
  const one = v => Math.max(-1, Math.min(1, v * 2 - 1)),
    light = (e, on) => {
      const r = k.getBoundingClientRect(),
        p = (1 - ROOM) / 2;
      if (on) m.tilt(one((e.clientX - r.left) / r.width), one((e.clientY - r.top) / r.height));
      /* it leans to where the finger is, from the first touch */ m.press(
        p + ((e.clientX - r.left) / r.width) * ROOM,
        p + ((e.clientY - r.top) / r.height) * ROOM,
        on,
      );
    };
  k.onpointerdown = e => {
    from = [e.clientX, e.clientY];
    moved = 0;
    path = [];
    began = e.timeStamp;
    try {
      k.setPointerCapture(e.pointerId);
    } catch {}
    k.classList.add('held', 'came');
    light(e, true);
    k.stir();
  };
  k.onpointermove = e => {
    if (!from) return;
    const x = e.clientX - from[0],
      y = e.clientY - from[1];
    moved = Math.max(moved, Math.hypot(x, y));
    light(e, true);
    k.stir();
    path.push([e.timeStamp, e.clientX]);
    if (path.length > 6) path.shift();
  };
  k.onpointerup = k.onpointercancel = e => {
    if (!from) return;
    const X = e.clientX - from[0],
      Y = e.clientY - from[1],
      [t0, x0] = path.find(p => e.timeStamp - p[0] < 150) || [0, e.clientX],
      v = (e.clientX - x0) / Math.max(16, e.timeStamp - t0),
      whole = X / Math.max(16, e.timeStamp - began);
    from = null;
    k.classList.remove('held');
    if (
      e.type === 'pointerup' &&
      k.step &&
      Math.abs(X) > 50 &&
      Math.abs(X) > Math.abs(Y) * 1.4 &&
      ((Math.abs(v) > 0.5 && v * X > 0) || Math.abs(whole) > 0.4)
    )
      return k.step(X < 0 ? 1 : -1);
    /* a flick: the next one. A slow finger only tilts it */ light(e, false);
    m.tilt(null);
    if (e.type === 'pointerup' && moved < 7) {
      m.flip();
      feel('light');
    }
    k.stir();
  };
}
const NINE = LOOKS.findIndex(l => l.file === 'nine');
/* its cards and the ones of the pack after it were printed ahead, see nine-lives-prints.js and sin-pack-prints.js */ const got =
  new Set(); /** Fetches the large pictures of a card that is likely to be next. */
function ahead(id) {
  const t = item(id);
  if (!t || got.has(id) || navigator.connection?.saveData) return;
  got.add(id);
  for (const x of t.first >= NINE
    ? [
        printed(t),
        ...['art', 'bg', 'geo', 'tex', 'ink', 'mask', ...(t.art === 'v' ? ['num'] : [])].map(k =>
          t.first > NINE ? sinPackSheet(id, k) : nineLivesSheet(id, k),
        ),
      ]
    : [
        printed(t),
        cardDepth(id),
        ...(t.outfit
          ? [t.world && outfitScene(id), outfitPepper(id)]
          : [cardScene(id), t.art === 'f' && cardPepper(id)]),
      ])
    if (x) new Image().src = x;
}
/** The one behind "Next", once this one is there. */
const then = (k, id) =>
  id &&
  Promise.allSettled([...k.querySelectorAll('img')].map(i => i.decode())).then(() =>
    setTimeout(async () => {
      if (!k.isConnected) return;
      ahead(id);
      await k.reel;
      /* its own film first */ const t = item(id);
      if (t && k.isConnected && moving(t) && !/[23]g/.test(navigator.connection?.effectiveType))
        reel(id, 'low').catch(() => {});
    }, 300),
  );
/** A large card that tilts, and moves if it can: an element for a .deal box. */
export function bigCard(id) {
  const t = item(id),
    k = document.createElement('div');
  k.className = `kard print big ${look(t)}`;
  k.innerHTML = face(t);
  k.of = id;
  const i = k.querySelector('.face');
  i.style.backgroundImage = `url(${printed(t, true)})`;
  /* the small one, until the large one is there */ i.onload = () => {
    i.style.backgroundImage = '';
  };
  k.setAttribute('role', 'img');
  k.setAttribute('aria-label', `${t.name}, ${kindOf(t)}`);
  requestAnimationFrame(() => {
    if (k.isConnected) {
      const s = k.closest('#one,#shared');
      if (s) tight(s);
      wake(k, t);
    }
  });
  return k;
}

/** A title that is too long even at its narrowest gets smaller. */
const shrink = e => {
  for (let i = 0; e && i < 4; i++) {
    const W = e.clientWidth,
      w = e.scrollWidth;
    if (!W || w <= W + 1) return;
    e.style.fontSize = `${Math.floor(((parseFloat(getComputedStyle(e).fontSize) * W) / w) * 9.8) / 10}px`;
  }
};
export const tight = s => shrink(s.querySelector('.slab b'));
ui.onResize(() => {
  const s = ui.cur,
    b = s.querySelector('.slab b');
  if (/^(one|treats|shared)$/.test(s.id)) {
    b.style.fontSize = '';
    ui.head(b);
    tight(s);
  }
});

/* ---------- sharing a card, an outfit or a whole pack ---------- */
/** A picture, words and a link. send() for the tap, ahead(button) so the picture is drawn while the finger is down. */
const post = (what, text, to) => {
    const p = postcard(what);
    return { ahead: p.ahead, send: () => p.send(text, to) };
  },
  packed = p => `the ${LOOKS[p].name} pack`;
/** One card or outfit that is hers. fresh: it just came out of a pack. Of the family the link only says that they are in every pack. */
export function parcel(id, fresh) {
  const t = item(id),
    won = t.pack < 0,
    by = `${kindOf(t)}, ${home_(t)}`,
    from = `${kindOf(t)}${t.outfit ? '' : ' card'}, ${won ? 'won by playing' : `from ${packed(t.pack)}`}.`,
    on = cards.wear === id;
  if (kin(t))
    return post(
      { ink: 'pink', big: 'Family!', title: 'A family card', by: 'The rarest there is, in every pack' },
      'I found one of Pepper’s family in PepperDoku.',
      'secret',
    );
  if (t.outfit)
    return post(
      { ink: t.ink, big: on ? 'Ta-da!' : 'Look!', title: t.name, by, wear: id },
      `${t.name}! ${from} ${on ? 'Pepper’s wearing it in PepperDoku.' : 'It hangs in Pepper’s wardrobe in PepperDoku.'}`,
      id,
    );
  return post(
    { ink: INKS[t.kind], big: fresh ? 'Found her' : 'Mine!', title: t.name, by, card: id },
    `${fresh ? 'I just found' : 'She’s in my album:'} “${t.name}” in PepperDoku. ${from}`,
    id,
  );
}
/** A whole pack, with its rarest card in front. */
export const whole = p => {
  const l = PACK[p],
    n = l.length;
  return post(
    {
      ink: LOOKS[p].ink,
      big: `All ${n}!`,
      title: LOOKS[p].name,
      by: 'Every one of them is mine',
      card: byWorth(l)[0].id,
    },
    `All ${n} cards of ${kin(l[0]) ? 'Pepper’s family' : packed(p)} are mine in PepperDoku.`,
    kin(l[0]) ? 'secret' : byWorth(l)[0].id,
  );
};

/* ---------- the album: what is yours, and the empty places for the rest ---------- */
const CARDS = LIST.filter(t => !t.outfit),
  PACK = LOOKS.map((_, p) => CARDS.filter(t => t.pack === p)),
  WON = PRIZES.filter(t => !t.outfit);
/** A card that is there. tag: "New", or a tick on a friend's page. */
const small = (t, n = cards.own(t.id), tag = cards.fresh.has(t.id) ? '<strong>New</strong>' : '') =>
  `<button class="kard print sm r${t.kind}" data-id="${t.id}" aria-label="${t.name}, ${kindOf(t)}${n > 1 ? `, you have ${n}` : ''}"><img class="face" decoding="async" width="300" height="420" src="${cardSmall(t.id)}" alt="">${tag}${n > 1 ? `<em>x${n}</em>` : ''}</button>`;
/** The place of a card that isn't: no picture and no frame, so it can't be taken for one. The color and the marks are how rare it is. */
const place = t =>
  `<button class="place" style="--ri:${INK(RINK[t.rung])}" data-id="${t.id}" aria-label="${t.name}, ${kindOf(t)}, not found yet"><b>${t.n || '?'}</b><span>${t.name}</span>${marks(t.rung)}</button>`;
/** How many cards a page takes, and how tall they may get: the pair of columns and rows that comes closest to a card of 125 by 178 px and leaves the least empty. */
function fits([W, H], many) {
  /* many: smaller ones, for everything at once */
  const want = many ? (W < 700 ? 88 : 118) : 125,
    top = many ? [12, 7] : [8, 6];
  let best = null;
  for (let n = 3; n < top[0]; n++)
    for (let r = 1; r < top[1]; r++) {
      const w = (W - 20 - 8 * (n - 1)) / n,
        h = (H - 20 - 8 * (r - 1)) / r,
        k = h / w;
      if (w < 78 || k < 1.12) continue;
      const bad = Math.abs(Math.log(k / 1.42)) + 0.6 * Math.abs(Math.log(w / want)) - 0.12 * Math.log(n * r);
      if (!best || bad < best.bad) best = { bad, n, r, h: Math.round(Math.min(h, w * 1.45)) };
    }
  best ??= { n: 3, r: 1, h: 150 };
  return { ...best, per: best.n * best.r };
}
const grid = (f, l) =>
  `<div class="pg-grid${f.h < 150 ? ' bare' : f.h < 178 ? ' low' : ''}" style="--n:${f.n};--r:${f.r};--h:${f.h}px">${l.join('')}</div>`;
/** The pages of a grid side by side. The browser itself moves them, so they hang on the finger the whole way, and the next one looks in at the right edge: there is more. Only the pages near the open one hold cards. fill(k): the cards of a page. */
const strip = (f, pages, page, fill) =>
  pages < 2
    ? grid(f, fill(0))
    : `<div class="pg-strip">${Array.from({ length: pages }, (_, k) => `<div class="pg-leaf">${k === page ? grid(f, fill(k)) : ''}</div>`).join('')}</div>`;
let knows = false; /** Until the first page is turned, the cards slide aside once, the way a finger would push them. */
const nudge = g => {
  if (knows || ui.calm.matches) return;
  const l = [...g.children]
    .slice(0, 2)
    .map(
      e =>
        e.firstElementChild.animate(
          /* not the page itself: the strip would look for its snap points anew in every picture */ [
            { transform: 'none' },
            { transform: 'none', offset: 7 / 18, easing: 'cubic-bezier(.3,0,.2,1)' },
            { transform: 'translateX(-46px)', offset: 11.4 / 18, easing: 'cubic-bezier(.4,0,.2,1)' },
            { transform: 'none' },
          ],
          1800,
        ) /* the wait is in it: with a delay the page has to draw every picture of it */,
    );
  g.addEventListener('pointerdown', () => l.forEach(a => a.cancel()), { once: true });
};
/** Its arrows, for acts: they move the strip instead of writing the screen anew. */
const arrows = (page, pages, ...mid) => {
  const l = ui.arrows(page, pages, () => {}, ...mid);
  if (pages > 1) {
    l[0][1] = () => ui.cur.move?.(-1);
    l.at(-1)[1] = () => ui.cur.move?.(1);
  }
  return l;
};
/** What happens while it moves. Under the finger only the line below and the arrows change; pages are filled and emptied once it rests. turned(k): the page now open. says(k): the line for it. */
function swipe(s, { f, pages, page, fill, turned, says }) {
  const g = s.querySelector('.pg-strip');
  if (!g) return;
  const leaves = [...g.children],
    note = s.querySelector('.slab i'),
    ar = s.querySelectorAll('.acts .ar'),
    wide = () => leaves[0].offsetWidth;
  let at = page,
    goal = false,
    rest = 0,
    W = wide();
  const put = k => {
    const e = leaves[k];
    if (e && !e.firstChild) e.innerHTML = grid(f, fill(k));
  };
  const label = (b, off, text) => {
    b.classList.toggle('off', off);
    if (off) b.setAttribute('aria-disabled', 'true');
    else b.removeAttribute('aria-disabled');
    b.querySelector('.vh').textContent = text;
  };
  const show = k => {
    at = k;
    knows = true;
    put(k);
    turned(k);
    note.textContent = says(k);
    label(ar[0], !k, k ? `Back to page ${k} of ${pages}` : 'This is the first page');
    label(ar[1], k === pages - 1, k < pages - 1 ? `On to page ${k + 2} of ${pages}` : 'This is the last page');
    feel('selection', 1);
  };
  const settle = () => {
      clearTimeout(rest);
      goal = false;
      if (!s.isConnected || !g.isConnected) return;
      for (const d of [1, -1, 2]) put(at + d);
      leaves.forEach((e, k) => {
        e.inert = k !== at;
        if (Math.abs(k - at) > 3 && e.firstChild) e.replaceChildren();
      });
      next(at + 3 < pages ? fill.of(at + 3) : []);
    },
    soon = () => {
      clearTimeout(rest);
      rest = setTimeout(settle, 140);
    };
  s.move = d => {
    const k = at + d;
    if (k < 0 || k >= pages) return;
    goal = true;
    show(k);
    g.scrollTo({ left: k * wide(), behavior: ui.calm.matches ? 'instant' : 'smooth' });
    soon();
  };
  if (page) g.scrollLeft = page * W;
  put(page + 1);
  leaves.forEach((e, k) => {
    e.inert = k !== page;
  });
  rest = setTimeout(settle, ui.moves.on ? 900 : 140);
  /* once the cards lie still */ if (!page) nudge(g);
  g.addEventListener(
    'scroll',
    () => {
      if (!goal) {
        const k = Math.max(0, Math.min(pages - 1, Math.round(g.scrollLeft / W)));
        if (k !== at) show(k);
      }
      soon();
    },
    { passive: true },
  );
  g.addEventListener(
    'pointerdown',
    () => {
      goal = false;
      W = wide();
    },
    { passive: true },
  );
  g.addEventListener(
    'click',
    e => {
      const l = e.target.closest('.pg-leaf');
      if (l === leaves[at]) return;
      e.stopPropagation();
      s.move(l ? Math.sign(leaves.indexOf(l) - at) : e.clientX > g.getBoundingClientRect().left + W / 2 ? 1 : -1);
    },
    true,
  ); // the edge of the next page
}
const nobody = (word, pose) =>
  `<div class="nothing"><span class="fit"><span>${word}</span></span>${ui.cat(...pose)}</div>`;
/** Every pack on one screen, the newest on top, and what was won by playing at the end. l: [pack, ink, name, what it says, how much of it is there]. */
const shelf = l =>
  `<div class="pg-shelf${l.length % 2 ? '' : ' even'}">${l.map(([p, ink, name, says, k]) => `<button data-pack="${p}" style="--c:${INK(ink)}"><img decoding="async" src="${p < PACK.length ? packOnShelf(LOOKS[p].file) : ui.poseOf('party')}" alt=""><b>${name}</b><small>${says}</small><i class="pg-bar"><i style="width:${Math.round(k * 100)}%"></i></i></button>`).join('')}</div>`;
const SORTS = [
    ['new', 'All'],
    ['rare', 'Rarest'],
    ['pack', 'Packs'],
  ],
  byWorth = l => [...l].sort((a, b) => b.rung - a.rung),
  sorts = (l, on, name = 'Order') =>
    `<div class="seg sorts" role="group" aria-label="${name}">${l.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
const TABS = () => ui.large(16) + 40,
  SEG = () => Math.max(48, ui.large(17) * 1.3) + 5;
/** The pictures of the page after this one, once this one is there. */
let soon = 0;
const next = l => {
  clearTimeout(soon);
  if (l.length && !navigator.connection?.saveData)
    soon = setTimeout(
      () =>
        l.forEach(t => {
          if (!t.outfit) new Image().src = cardSmall(t.id);
        }),
      450,
    );
};
/** The first cards of the album come ahead while somebody looks at the packs, so that it isn't empty when it opens. */
let warm = null;
ui.onShow(id => {
  if (id === 'packs' && !warm && !navigator.connection?.saveData)
    setTimeout(() => {
      warm ||= cards.newest
        .map(item)
        .filter(t => t && !t.outfit)
        .slice(0, 12)
        .map(t => Object.assign(new Image(), { fetchPriority: 'low', src: cardSmall(t.id) }));
    }, 1500);
});
const KIN = ALBUM.at(-1),
  EARNED = PACK.length; /* the group after the last pack */
// Where somebody was: the order, the pack that is open (-1: the shelf), and the first card on the page. It stays until home. A turned phone fits another number of cards, so the card is what is kept, not the page.
let touch = 0,
  was = { sort: 'new', pack: -1, first: 0 },
  size = '';
ui.onShow(id => {
  if (id === 'home') was = { sort: 'new', pack: -1, first: 0 };
});
/** at: the pack to open, -1 for where it was, -2 for the newest cards, -3 for the packs. gaps: what is missing instead of what is there. */
VIEW.album = (at = -1, gaps = false) => {
  if (at >= 0) was = { sort: 'pack', pack: at, first: 0 };
  else if (at === -3) was = { sort: 'pack', pack: -1, first: 0 };
  else if (at === -2) was = { sort: 'new', pack: -1, first: 0 };
  const all = cards.set(),
    mine = cards.newest.map(item).filter(t => t && !t.outfit),
    left = all.all - all.have,
    won = WON.filter(t => cards.prizes || cards.own(t.id)),
    none = !gaps && !mine.length;
  const of = p => (p === EARNED ? won : PACK[p]),
    some_ = p => of(p).filter(t => !cards.own(t.id) === gaps),
    again = g => go('album', -1, g ?? gaps),
    pack = gaps || was.sort === 'pack' ? was.pack : -1,
    open = pack >= 0 && !none && of(pack)?.length,
    seg = !gaps && !none,
    room = ui.area(TABS() + (seg ? SEG() : 0)),
    f = fits(room, seg && was.sort !== 'pack'),
    put = gaps ? place : t => small(t);
  const shut = () =>
      ui.turnTo(() => {
        was.pack = -1;
        was.first = 0;
        again();
      }, -1),
    start = p =>
      ui.turnTo(() => {
        was.pack = p;
        was.first = 0;
        again();
      }, 1),
    name = p => (p === EARNED ? 'Earned' : LOOKS[p].name),
    ink = p => (p === EARNED ? 'paper' : LOOKS[p].ink);
  size = f.per + '|' + room;
  const full = open && !gaps && pack !== EARNED && cards.set(pack).have === cards.set(pack).all && whole(pack);
  const fill = k => fill.of(k).map(put);
  fill.of = k => l.slice(k * f.per, (k + 1) * f.per);
  let body,
    color = gaps ? 'char' : 'pink',
    title = gaps ? (left ? `${left} to find` : 'All found') : `${all.have} of ${all.all}`,
    says,
    page = 0,
    pages = 1,
    turn,
    l = [],
    note,
    rich = cards.free || cards.treats >= 15,
    acts = [
      rich ? ['Open a pack', () => go('packs'), 'go'] : ['Get treats', () => go('treats'), 'go'],
      ['Use stars', () => go('stars')],
    ];
  if (none) {
    body = nobody('Empty', ['box', 100, 0]);
    note = rich ? 'Open a pack to get your first cards.' : 'Cards come in packs, and 15 treats buy one.';
  } else if (open) {
    l = some_(pack);
    pages = Math.max(1, Math.ceil(l.length / f.per));
    page = Math.min(pages - 1, (was.first / f.per) | 0);
    turn = n => {
      was.first = n * f.per;
    };
    const total = of(pack).length;
    title = name(pack);
    if (!gaps) color = ink(pack);
    body = l.length
      ? strip(f, pages, page, fill)
      : gaps
        ? nobody('All yours', ['party', 84, 2])
        : nobody('Not yet', ['box', 100, 0]);
    says = page =>
      (gaps
        ? l.length
          ? `${l.length} still to find.`
          : 'There is nothing left to find.'
        : l.length
          ? `${l.length} of ${total} are yours.`
          : `None of ${total} yet.`) +
      (pack === KIN ? ' They are in every pack.' : '') +
      ui.pageOf(page, pages);
    acts = arrows(
      page,
      pages,
      ['All packs', shut],
      ...(full
        ? [['Share', () => full.send()]]
        : pages < 2 && pack !== EARNED
          ? [['Open a pack', () => go('packs', pack === KIN ? null : pack, () => again())]]
          : []),
    );
  } else if (gaps || was.sort === 'pack') {
    body = shelf(
      [...ALBUM, ...(won.length ? [EARNED] : [])].map(p => {
        const { have, all: n } =
          p === EARNED ? { have: won.filter(t => cards.own(t.id)).length, all: won.length } : cards.set(p);
        return [
          p,
          ink(p),
          name(p),
          !gaps ? `${have} of ${n}` : n > have ? `${n - have} to find` : 'All yours',
          have / n,
        ];
      }),
    );
    note = gaps
      ? left
        ? 'Tap a pack to see what is missing.'
        : 'You found them all.'
      : 'Tap a pack to see its cards.';
  } else {
    // every card there is, page by page
    l = was.sort === 'rare' ? byWorth(mine) : mine;
    pages = Math.max(1, Math.ceil(l.length / f.per));
    page = Math.min(pages - 1, (was.first / f.per) | 0);
    turn = n => {
      was.first = n * f.per;
    };
    body = strip(f, pages, page, fill);
    says = page =>
      `${pages > 1 && page < pages - 1 && matchMedia('(pointer: coarse)').matches ? 'Swipe for more.' : 'All yours.'}${ui.pageOf(page, pages)}`;
    if (pages > 1) acts = arrows(page, pages, ...acts);
  }
  note ??= says(page);
  return {
    ink: gaps ? 'k' : 'pink',
    cls: gaps ? 'gone' : '',
    back: open ? shut : () => home(3),
    title,
    note,
    acts,
    body: `${ui.tabRow(
      [
        ['Mine', 'pink', all.have],
        ['Missing', 'ash', left],
      ],
      gaps ? 1 : 0,
      'Which cards',
    )}<div class="pg-box">${seg ? sorts(SORTS, was.sort) : ''}<div class="pg" style="--c:${INK(color)}">${body}</div></div>`,
    wire: s => {
      s.ariaHidden = null;
      s.style.transform = '';
      /* see aside() in screen-changes.js */ const g = s.querySelector('.pg');
      if (full) full.ahead([...s.querySelectorAll('.acts button')].find(b => b.textContent === 'Share'));
      ui.onTabs(s, i =>
        ui.turnTo(
          () => {
            was.first = 0;
            again(!!i);
          },
          i ? 1 : -1,
        ),
      );
      ui.each(s, '[data-k]', e => {
        const k = e.dataset.k,
          i = SORTS.findIndex(o => o[0] === k),
          j = SORTS.findIndex(o => o[0] === was.sort);
        if (i === j && !open) return;
        ui.turnTo(
          () => {
            was = { sort: k, pack: -1, first: 0 };
            again();
          },
          Math.sign(i - j) || -1,
        );
      });
      ui.each(s, '[data-pack]', e => start(+e.dataset.pack));
      if (turn) swipe(s, { f, pages, page, fill, turned: turn, says });
      g.onpointerdown = e => {
        const b = e.target.closest('.kard');
        clearTimeout(touch);
        if (b) touch = setTimeout(ahead, 50, b.dataset.id);
      };
      g.onpointercancel = () =>
        clearTimeout(touch); /* the finger is still down: a head start for the large picture, unless it swipes */
      g.onclick = e => {
        const b = e.target.closest('[data-id]');
        if (b)
          go('one', b.dataset.id, () => {
            const now = item(b.dataset.id);
            if (b.isConnected && size && b.matches('.place') === !cards.own(now.id)) {
              show('album', true);
              setTimeout(
                () => {
                  if (ui.cur === s) b.focus({ preventScroll: true });
                },
                ui.calm.matches ? 0 : 280,
              ); /* once it lies in its place */
            } else if (!gaps && was.sort !== 'pack') again();
            else {
              const p = now.pack < 0 ? EARNED : now.pack;
              was = {
                sort: 'pack',
                pack: p,
                first: Math.max(
                  0,
                  of(p)
                    .filter(t => cards.own(t.id))
                    .indexOf(now),
                ),
              };
              go('album', -1, false);
            }
          });
      };
    },
  };
};
/** What can be in a pack, before it is opened, the most special last: its own cards, and then the family. What is owned has a tick, the others are gray. */
let seen = [-1, 0]; // the pack and the first card on the page, so that coming back from a card is the same page
const inside = p => [...PACK[p], ...PACK[KIN]].sort((a, b) => a.rung - b.rung);
VIEW.inside = (p, back = () => go('packs', p)) => {
  if (seen[0] !== p) seen = [p, 0];
  const l = inside(p),
    room = ui.area(0),
    f = fits(room, true),
    pages = Math.max(1, Math.ceil(l.length / f.per)),
    page = Math.min(pages - 1, (seen[1] / f.per) | 0);
  size = f.per + '|' + room;
  const put = t =>
      cards.own(t.id)
        ? small(t, 1, '<u role="img" aria-label="You have it"></u>')
        : small(t, 1, '')
            .replace('kard ', 'kard gray ')
            .replace(`aria-label="${t.name}`, `aria-label="Not found yet: ${t.name}`),
    fill = k => fill.of(k).map(put),
    says = page => {
      const { have, all } = cards.set(p),
        kin = cards.set(KIN);
      return `You have ${have < all ? `${have} of` : 'all'} ${all}, and ${kin.have} of the ${kin.all} family cards.${ui.pageOf(page, pages)}`;
    };
  fill.of = k => l.slice(k * f.per, (k + 1) * f.per); // a missing one is gray, and opens nothing
  return {
    ink: LOOKS[p].ink,
    title: LOOKS[p].name,
    note: says(page),
    back,
    body: `<div class="pg-box"><div class="pg" style="--c:${INK(LOOKS[p].ink)}">${strip(f, pages, page, fill)}</div></div>`,
    acts: arrows(page, pages, ['Back to the pack', back]),
    wire: s => {
      const g = s.querySelector('.pg');
      swipe(s, {
        f,
        pages,
        page,
        fill,
        turned: k => {
          seen = [p, k * f.per];
        },
        says,
      });
      s.turned = () => go('inside', p, back);
      g.onclick = e => {
        const t = item(e.target.closest('[data-id]')?.dataset.id);
        if (!t) return;
        if (!cards.own(t.id)) {
          feel('light', 1);
          return toast('You don’t have this one yet.');
        }
        go('one', t.id, () => go('inside', p, back));
      };
    },
  };
};
/** What a friend has. p: from theirs() in friend-requests.js, with p.has: { id: 1 }. at: 0 all of them, 1 the ones you lack, 2 their outfits. st: the order, the open pack and the first card on the page. */
VIEW.theirs = (p, back = () => home(5), at = 0, st = { sort: 'rare', pack: -1, first: 0 }) => {
  const has = l => l.filter(t => Object.hasOwn(p.has, t.id)),
    all = byWorth(has([...LIST, ...PRIZES].filter(t => !t.outfit))),
    news = all.filter(t => !cards.own(t.id)),
    suits = has(SUITS),
    n = ui.esc(p.name);
  at = +at;
  if ((at === 1 && !news.length) || (at === 2 && !suits.length)) at = 0;
  const card = t => small(t, 1, cards.own(t.id) ? '<u role="img" aria-label="You have it too"></u>' : ''),
    suit_ = t =>
      `<span class="pg-suit" style="--c:${INK(t.ink)}"><img decoding="async" src="${outfitTile(t.id)}" alt=""><small>${t.name}</small>${cards.own(t.id) ? '<u role="img" aria-label="You have it too"></u>' : ''}</span>`;
  const tabs = [
      ['Theirs', 'tomato', all.length],
      ...(news.length ? [['New to you', 'pink', news.length]] : []),
      ...(suits.length ? [['Outfits', 'leaf', suits.length]] : []),
    ],
    where = tabs.findIndex(t => t[0] === ['Theirs', 'New to you', 'Outfits'][at]),
    room = ui.area(TABS() + (at ? 0 : SEG()), true),
    f = fits(room, !at && st.sort !== 'pack'),
    again = (o, i = at) => go('theirs', p, back, i, { ...st, ...o }),
    packs = !at && st.sort === 'pack',
    open = packs && st.pack >= 0,
    WONS = has(WON),
    of = q => (q === EARNED ? WONS : has(PACK[q]));
  size = f.per + '|' + room;
  const l = at === 2 ? suits : at ? news : open ? of(st.pack) : all,
    paged = at || open || !packs,
    pages = paged ? Math.max(1, Math.ceil(l.length / f.per)) : 1,
    page = Math.min(pages - 1, (st.first / f.per) | 0),
    fill = k => fill.of(k).map(at === 2 ? suit_ : card),
    shut = () => ui.turnTo(() => again({ pack: -1, first: 0 }), -1),
    color = open ? (st.pack === EARNED ? 'paper' : LOOKS[st.pack].ink) : tabs[where][1];
  fill.of = k => l.slice(k * f.per, (k + 1) * f.per);
  const body = !l.length
    ? nobody('Not yet', ['box', 100, 0])
    : packs && !open
      ? shelf(
          [...ALBUM, ...(WONS.length ? [EARNED] : [])].map(q => {
            const m = of(q),
              k = q === EARNED ? WONS.length : PACK[q].length,
              h = m.length;
            return [
              q,
              q === EARNED ? 'paper' : LOOKS[q].ink,
              q === EARNED ? 'Earned' : LOOKS[q].name,
              q === EARNED ? some(k, 'card') : `${h} of ${k}`,
              h / k,
            ];
          }),
        )
      : strip(f, pages, page, fill);
  const says = page =>
    !l.length
      ? open
        ? 'None of this pack yet.'
        : `${n} has no cards yet.`
      : at === 2
        ? `Their outfits. A tick: you have it, too.${ui.pageOf(page, pages)}`
        : at
          ? `Cards you don’t have yet.${ui.pageOf(page, pages)}`
          : open
            ? `${st.pack === EARNED ? 'Won by playing' : LOOKS[st.pack].name}. A tick: you have it, too.${ui.pageOf(page, pages)}`
            : packs
              ? 'Tap a pack to see their cards.'
              : `The rarest first. A tick: you have it, too.${ui.pageOf(page, pages)}`;
  return {
    ink: 'tomato',
    back: open ? shut : back,
    title: n,
    note: says(page),
    acts: open ? arrows(page, pages, ['All packs', shut]) : arrows(page, pages, ['My cards', () => go('album'), 'go']),
    body: `${ui.tabRow(tabs, where, 'Which cards')}<div class="pg-box">${at || !all.length ? '' : sorts(SORTS.slice(1), st.sort)}<div class="pg" style="--c:${INK(color)}">${body}</div></div>`,
    wire: s => {
      ui.onTabs(s, i => {
        const to = ['Theirs', 'New to you', 'Outfits'].indexOf(tabs[i][0]);
        ui.turnTo(() => again({ first: 0 }, to), i > where ? 1 : -1);
      });
      ui.each(s, '[data-k]', e => {
        const k = e.dataset.k;
        if (k === st.sort && !open) return;
        ui.turnTo(() => again({ sort: k, pack: -1, first: 0 }), k === 'pack' && !open ? 1 : -1);
      });
      ui.each(s, '[data-pack]', e => ui.turnTo(() => again({ pack: +e.dataset.pack, first: 0 }), 1));
      swipe(s, {
        f,
        pages,
        page,
        fill,
        turned: k => {
          st.first = k * f.per;
        },
        says,
      });
      s.querySelector('.pg').onclick = e => {
        const b = e.target.closest('.kard'),
          t = b && item(b.dataset.id);
        if (t) toast(cards.own(t.id) ? `${t.name}. You have it too.` : `${t.name}. ${kindOf(t)}, ${home_(t)}.`);
      };
      s.turned = () => again({});
    },
  };
};
// Turned, or a window of another size: as many cards as fit now.
ui.onResize(() => {
  const s = ui.cur;
  if (s.id === 'inside' || s.id === 'wishes') {
    if (fits(ui.area(0), true).per + '|' + ui.area(0) !== size) s.turned?.();
    return;
  }
  if (s.id !== 'album' && s.id !== 'theirs') {
    size = '';
    return;
  }
  const old = size,
    r = ui.area(TABS() + (s.querySelector('.sorts') ? SEG() : 0));
  if (fits(r, !!s.querySelector('.sorts [aria-pressed=true]:not([data-k=pack])')).per + '|' + r === old) return;
  if (s.id === 'theirs') s.turned?.();
  else go('album', -1, s.classList.contains('gone'));
});

/* ---------- stars: any piece that is missing ---------- */
/** Asks, takes the stars, and shows what came. back: where the piece's own page leads. */
export function wish(id, back) {
  const t = item(id),
    n = cards.wish(id),
    have = cards.stars;
  if (have < n) return toast(`You have ${some(have, 'star')}. ${n - have} to go.`);
  let busy = false;
  ui.sheet(
    `<h2 class="ask2">${t.name}?</h2><p>That takes ${n} of your ${have} stars.</p>${ui.row('n', 'Not yet')}${ui.row('y', t.outfit ? 'Yes, this one' : 'Yes, her', '', 'go')}`,
    {
      n: ui.closeSheet,
      y: async () => {
        if (busy) return;
        busy = true;
        ui.closeSheet();
        let r;
        try {
          r = await cards.buy(id);
        } catch (e) {
          return toast(people.why(e), 4000);
        }
        if (!r) return;
        feel('success', 1);
        if (t.outfit) go('wardrobe', id, 'now');
        else go('one', id, back);
        const { have, all } = t.outfit ? {} : cards.set(t.pack);
        if (have && have === all) {
          audio.play('unlock');
          toast(`Set complete! All ${all} of ${LOOKS[t.pack].name} are yours.`, 4000);
        }
      },
    },
  );
}
/** What is missing of one rung, the cheapest first: what stars can get. first: the one the page begins with. */
export const lacking = rung =>
  LIST.filter(t => t.rung === rung && !cards.own(t.id)).sort((a, b) => cards.wish(a.id) - cards.wish(b.id));
VIEW.wishes = (rung, first = 0) => {
  const l = lacking(rung),
    room = ui.area(0),
    f = fits(room, true),
    pages = Math.max(1, Math.ceil(l.length / f.per)),
    page = Math.min(pages - 1, (first / f.per) | 0),
    again = () => go('wishes', rung, first),
    back = () => go('stars');
  size = f.per + '|' + room;
  const put = t =>
      t.outfit
        ? `<button class="kard print sm ${cards.stars < cards.wish(t.id) ? 'dim' : ''}" data-id="${t.id}" aria-label="${t.name}, ${cards.wish(t.id)} stars"><img class="face" decoding="async" width="300" height="420" src="${outfitCardSmall(t.id)}" alt=""><em>${cards.wish(t.id)}</em></button>`
        : small(t, 1, '').replace('kard ', 'kard gray '),
    fill = k => fill.of(k).map(put);
  fill.of = k => l.slice(k * f.per, (k + 1) * f.per);
  const says = page =>
    `${!l.length ? 'You have them all.' : `${rung === 8 ? 'The number is its price in stars.' : `${cards.wish(l[0].id)} stars each.`} You have ${cards.stars}.`}${ui.pageOf(page, pages)}`;
  return {
    ink: 'violet',
    title: rung === 8 ? 'Outfits' : `${RUNGS[rung]} cards`,
    note: says(page),
    back,
    acts: arrows(page, pages, ['All kinds', back]),
    body: `<div class="pg-box"><div class="pg" style="--c:${INK(RINK[rung])}">${l.length ? strip(f, pages, page, fill) : nobody('All yours', ['party', 84, 2])}</div></div>`,
    wire: s => {
      swipe(s, {
        f,
        pages,
        page,
        fill,
        turned: k => {
          first = k * f.per;
        },
        says,
      });
      s.turned = again;
      s.querySelector('.pg').onclick = e => {
        const id = e.target.closest('[data-id]')?.dataset.id;
        if (id) {
          feel('light', 1);
          wish(id, again);
        }
      };
    },
  };
};

/* ---------- one card ---------- */
/** On to the next card, or back to the one before: this one is thrown off, and that one comes in. d: 1 or -1. */
const turn = (d, swap) =>
  ui.moves.on && ui.moves.toss ? ui.moves.toss(ui.cur.querySelector('.deal .kard'), -d, swap) : wipe('var(--k)', swap);
VIEW.one = function (id, back = () => go('album', -1, !cards.own(id))) {
  const t = item(id);
  if (!t || (t.pack < 0 && !cards.own(id) && !cards.prizes)) {
    queueMicrotask(() => go('album'));
    return null;
  }
  if (t.outfit) return suit(t, arguments[1]);
  const r = t.kind,
    p = t.pack,
    n = cards.own(id),
    cost = cards.wish(id),
    packs = () => go('packs', kin(t) ? null : p, () => go('one', id, back));
  const following = (d = 1) => {
      const l = [...CARDS, ...WON].filter(c => cards.own(c.id)),
        i = l.findIndex(c => c.id === id);
      return l.length < 2 ? null : l[(i + d + l.length) % l.length].id;
    },
    step = d => {
      const to = following(d);
      if (!to) return toast('This is your only card so far.');
      turn(d, () => go('one', to, back));
    },
    next = () => step(1);
  const mail = n && parcel(id),
    shelf = cards.fav().includes(id),
    put = b => {
      if (cards.fav().includes(id)) return toast('She’s on your shelf.');
      cards.setFav([id, ...cards.fav()].slice(0, 3));
      feel('success', 1);
      toast('On your shelf. Friends see your three best.');
      b.textContent = 'On your shelf';
    };
  return {
    ink: 'k',
    cls: n ? `show t${r}` : '',
    back,
    title: t.name,
    note: n
      ? `${marks(t.rung)} ${kindOf(t)}, ${home_(t)}.${n > 1 ? ` You have ${n}.` : ''}`
      : p < 0
        ? `${t.by}, and she’s yours.`
        : `${marks(t.rung)} ${kindOf(t)}, ${home_(t)}. Find her in a pack, or get her for ${cost} stars.`,
    body: `${n ? '' : '<span class="fit rword"><span>Missing</span></span>'}<div class="deal">${n ? '' : `<div class="place big" style="--ri:${INK(RINK[t.rung])}" role="img" aria-label="An empty place"><b>${t.n || '?'}</b><span>Empty place</span>${marks(t.rung)}</div>`}</div>`,
    acts: n
      ? [
          ['Next', next, 'go'],
          [shelf ? 'On your shelf' : 'Put on shelf', put],
          ['Share', () => mail.send()],
        ]
      : p < 0
        ? [['Go play', () => home(0), 'go']]
        : cards.stars >= cost
          ? [
              [`Get her for ${cost} stars`, () => wish(id, back), 'go'],
              ['Find in packs', packs],
            ]
          : [
              ['Find in packs', packs, 'go'],
              [`${cost} stars`, () => wish(id, back)],
            ],
    wire: s => {
      if (!n) tight(s);
      else {
        const k = bigCard(id);
        k.step = step;
        s.querySelector('.deal').replaceChildren(k);
        then(k, following());
        mail.ahead(s.querySelector('.acts button:last-child'));
      }
    },
  };
};
/** An outfit as a card. */
const SUITS = [...LIST, ...PRIZES].filter(t => t.outfit);
function suit(t, back = () => go('wardrobe', t.id)) {
  // an outfit that isn't hers stands on gray
  const id = t.id,
    n = cards.own(id),
    won = t.pack < 0,
    cost = cards.wish(id),
    on = cards.wear === id,
    mail = n && parcel(id),
    try_ = () => go('wardrobe', id);
  const following = (d = 1) => {
      const l = SUITS.filter(c => cards.own(c.id));
      return l.length < 2 ? null : l[(l.indexOf(t) + d + l.length) % l.length].id;
    },
    step = d => {
      const to = following(d);
      if (!to) return toast('This is her only outfit so far.');
      turn(d, () => go('one', to, back));
    },
    next = () => step(1);
  return {
    ink: n ? 'k' : 'ash',
    cls: n ? `show t${t.r}` : '',
    back,
    title: t.name,
    note: n
      ? `${marks(t.rung)} ${kindOf(t)}, ${home_(t)}.${on ? ' She’s wearing it.' : n > 1 ? ` You have ${n}.` : ''}`
      : won
        ? `${t.by} to get it.`
        : `${marks(t.rung)} Find it in ${LOOKS[t.pack].name} packs, or get it for ${cost} stars.`,
    body: `${n ? '' : '<span class="fit rword"><span>Missing</span></span>'}<div class="deal"></div>`,
    acts: n
      ? [
          on ? ['Her wardrobe', try_, 'go'] : ['Wear it', () => ui.need('wardrobe').then(m => m?.wear(id)), 'go'],
          ['Next', next],
          ['Share', () => mail.send()],
        ]
      : won
        ? [
            ['Go play', () => home(0), 'go'],
            ['Try it on', try_],
          ]
        : [
            cards.stars >= cost
              ? [`Get it for ${cost} stars`, () => wish(id, back), 'go']
              : ['Find in packs', () => go('packs', t.pack, () => go('one', id, back)), 'go'],
            ['Try it on', try_],
          ],
    wire: s => {
      const k = bigCard(id);
      if (n) k.step = step;
      s.querySelector('.deal').replaceChildren(k);
      if (n) {
        then(k, following());
        mail.ahead(s.querySelector('.acts button:last-child'));
      }
    },
  };
}
E.on('adopt', () => {
  for (const i of ['album', 'one']) if (ui.cur.id !== i) $('#' + i)?.replaceChildren();
}); // another player's album doesn't linger
