// The home screen: six posters side by side, each with one real number, and the buttons along the bottom.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { audio } from '../../sound/game-sounds.js';
import { item } from '../../data/pieces.js';
import { apart, chase, nth } from '../../rules/ranks.js';
import { KINDS } from '../../rules/daily-rhythm.js';
import { WAYS } from '../../parts/mode-list.js';
import { early as novice, page } from '../../state/first-steps.js';
import { homeTreats } from '../../parts/treat-row.js';
import * as ui from '../../ui/screens.js';
import { cardSmall, outfitPicture } from '../../art.js';
const { $, app, INK, go, toast, feel, pep, some, calm, land, pager, poseOf, headOf, onShow, onResize } = ui;

export const PACK = 15,
  inkOf = () => cards.ink || 'marigold';
const num = n => n.toLocaleString('en-US');
/** How many of the seven naps are in. Right after the seventh the row stays full until the next day. */
export const naps = () => {
  const d = cards.dailies || 0;
  return d % 7 || (d && E.S.daily[E.dayKey()] ? 7 : 0);
};
const sizeOf = i => {
  const n = E.levelInfo(i).n;
  return n ? `, ${n} by ${n}` : '';
};

/* ---------- where you stand among your friends: asked for once the page is up, and again when it may have changed ---------- */
let race = null,
  asked = 0,
  over = null; // over: how last week ended, until it has been looked at
/** The number of the week that is on. A week starts on Monday, at midnight in London. */
export const weekNow = () => Math.floor((Date.now() / 864e5 + 3) / 7);
/** Once a week: how the last one ended among friends. Somebody who had nothing in it isn't told. */
async function ended() {
  const A = E.S.acct,
    w = weekNow();
  if (A.over === w || told()?.week === w) return;
  const j = await people.standings('last', true),
    me = j.me || j.rows.find(r => r.me);
  if (me?.rank && !me.held && j.rows.length > 1) over = { ...j, me, week: w, who: A.email };
  else {
    A.over = w;
    E.save();
  }
}
const told = () => (people.on() && over?.who === E.S.acct.email ? over : null);
export const seenOver = () => {
  over = null;
  E.S.acct.over = weekNow();
  E.save();
};
/** Three from the list, with the player among them, for the poster. None before the first points of a week. */
const near = rows => {
  const l = rows.filter(r => r.rank && r.points),
    i = l.findIndex(r => r.me);
  return i < 0 || l.length < 2 ? [] : l.slice(Math.max(0, Math.min(i - 1, l.length - 3))).slice(0, 3);
};
let led = '';
function trio() {
  const l = (people.on() && race?.near) || [],
    h = l
      .map(
        r =>
          `<span class="tr ${r.me ? 'me' : ''}"><b>${num(r.rank)}</b><img src="${ui.headOf(r.me ? ui.worn() : item(r.wear)?.outfit ? r.wear : 'none')}" alt=""><span>${r.me ? 'You' : ui.esc(r.name)}</span><b>${num(r.points)}</b></span>`,
      )
      .join('');
  if (h === led) return;
  led = h;
  $('.trio').innerHTML = h;
  const p = $('.p-friends');
  p.classList.toggle('led', !!h);
  p.style.setProperty('--rows', l.length);
  stale = true;
}
export async function standing(again) {
  if (!people.api || !people.on() || people.me().pals < 1 || document.hidden || (!again && Date.now() - asked < 3e5))
    return;
  asked = Date.now();
  try {
    const j = await people.standings('best', true),
      { rows } = j,
      i = rows.findIndex(r => r.me);
    people.heard = { of: E.S.acct.email, day: E.dayKey(), j };
    /* the leaderboard opens with it: leaderboard.js */ race =
      i < 0
        ? null
        : {
            near: near(rows),
            me: rows[i],
            ...chase(
              rows[i],
              rows.filter(r => !r.me),
            ),
            at: rows[i].rank || 0,
          };
    await ended();
    posters();
  } catch {
    asked = 0;
  }
}

/** Today's board, before it is opened: "Today’s is 8 by 8, tricky, and pays a pack." */
const today = () => {
  const t = E.today();
  return t?.n
    ? `Today’s is ${t.n} by ${t.n}${KINDS[t.t] ? ` and ${KINDS[t.t]}` : ''}. It pays ${PACK} treats.`
    : `It pays ${PACK} treats.`;
};

/* ---------- the posters ---------- */
const outfits = () => cards.outfits || { have: 0, all: 0 };
const kard = (k, src) =>
  `<span class="kard print ${k}" aria-hidden="true"><img class="face" src="${cardSmall(src)}" alt=""></span>`;
/** Two of the player's own cards: from the shelf, else the rarest, the newest first. A place without one is a card face down. */
const best = () => {
  const l = cards.newest
      .map(item)
      .filter(t => t && !t.outfit)
      .sort((a, b) => b.rung - a.rung),
    f = cards
      .fav()
      .map(item)
      .filter(t => t && !t.outfit && cards.own(t.id));
  return [...new Set([...f, ...l])].slice(0, 2);
};
const hand = () => {
  const l = best();
  return (
    `<img class="w" src="${outfitPicture('wsnow')}" alt="" loading="lazy">` +
    ['k1', 'k2'].map((k, i) => kard(k, l[i] ? l[i].id : 'back')).join('')
  );
};
/** Her own outfits, the newest first; what she wears in front. */
const closet = () => {
  const on = cards.wear,
    l = cards.newest.map(item).filter(t => t?.outfit);
  return [...l.filter(t => t.id === on), ...l.filter(t => t.id !== on)];
};
/** What the next level can bring on the leaderboard, for whoever is on it. */
const pays = () => {
  const n = E.worth(E.S.lvl),
    end = E.isHard(E.S.lvl) || E.isBig(E.S.lvl);
  return people.on() ? `${end ? ' and up to' : '. Up to'} ${some(n, 'point')}.` : end ? '.' : '';
};
const POSTERS = [
  {
    id: 'level',
    tab: 'Level',
    get ink() {
      return inkOf();
    },
    big: () => num(E.S.lvl + 1),
    word: () => `Level ${num(E.S.lvl + 1)}`,
    waits: true,
    press: () => (E.S.cur.j?.id === E.S.lvl ? 'Keep playing' : 'Play'),
    art: '<span data-worn></span>',
    note: () =>
      `${sizeOf(E.S.lvl).replace(/^, /, '') || 'A new board'}${E.S.cur.j?.id === E.S.lvl ? '. Right where you left it.' : E.isHard(E.S.lvl) ? '. A hard one, for 5 treats' : E.isBig(E.S.lvl) ? '. A big one, for 12 treats' : ''}${E.S.cur.j?.id === E.S.lvl ? '' : pays()}`,
    go: () => board(0, () => E.play()),
  },
  {
    id: 'daily',
    tab: 'Daily',
    ink: 'cobalt',
    big: () => E.streak() || 'New',
    word: () => 'Daily puzzle',
    press: () => (E.S.daily[E.dayKey()] ? 'Calendar' : E.S.cur.d?.id === E.dayKey() ? 'Keep playing' : 'Play'),
    art: `<span class="cat"><img src="${poseOf('curl')}" alt="" loading="lazy"></span>`,
    note: () => {
      const k = E.streak(),
        run = k ? (k === 1 ? 'Day one. ' : 'Days in a row. ') : '';
      return E.S.daily[E.dayKey()]
        ? `${run}Done for today. A new one comes tomorrow.`
        : `${run}${E.S.cur.d?.id === E.dayKey() ? 'Today’s is waiting for you.' : today()}`;
    },
    go: () => (E.S.daily[E.dayKey()] ? go('month') : board(1, () => E.playDaily())),
  },
  {
    id: 'modes',
    tab: 'Modes',
    ink: 'marigold',
    ways: WAYS,
    big: () => '',
    word: () => 'Modes',
    art: '',
    note: () => 'Four other ways to play.',
  },
  {
    id: 'cards',
    tab: 'Cards',
    ink: 'pink',
    big: () => cards.set().have || 'Cards',
    word: () => 'My cards',
    art: `<span class="cat" data-hand></span>`,
    duo: [
      ['My cards', () => go('album'), 'go'],
      ['Open a pack', () => go('packs')],
    ],
    note: () => {
      const f = cards.free,
        n = (cards.treats / PACK) | 0,
        { have, all } = cards.set();
      return (
        `${have} of ${all} found. ` +
        (f > 1
          ? `${f} free packs are waiting.`
          : f
            ? 'A free pack is waiting.'
            : n > 1
              ? `You have ${num(cards.treats)} treats, enough for ${num(n)} packs.`
              : n
                ? `You have ${num(cards.treats)} treats, enough for a pack.`
                : `${some(PACK - cards.treats, 'more treat', 'more treats')} buy a pack of five.`)
      );
    },
    go: () => go('packs'),
  },
  {
    id: 'outfits',
    tab: 'Outfits',
    ink: 'leaf',
    big: () => outfits().have || 'Style',
    word: () => 'Her outfits',
    art: '<span class="pep" data-suit></span><span class="heads" data-heads></span>',
    duo: [
      ['Her outfits', () => go('wardrobe'), 'go'],
      ['Open a pack', () => go('packs')],
    ],
    note: () => {
      const { have, all } = outfits();
      return !have
        ? 'You find outfits in card packs. They are rare.'
        : have < all
          ? `You have ${have} of ${all}. The rest are in card packs.`
          : 'She has every single one.';
    },
    go: () => go('wardrobe'),
  },
  {
    id: 'friends',
    tab: 'Friends',
    ink: 'tomato',
    art: '<span class="cat crowd"></span><span class="trio" aria-hidden="true"></span>',
    word: () => 'Friends',
    duo: [
      ['Leaderboard', () => (people.api ? go('table') : toast('That needs a connection.')), 'go'],
      ['1v1', () => go('rivals'), '', () => people.duels && !people.young()],
    ], // the poster opens the leaderboard, too, and 1v1 while a race waits there
    big: () => {
      const m = people.on() && people.me();
      if (m && people.run && !told()) return people.run.big;
      return !m
        ? people.duels && !people.api
          ? '1v1'
          : 'Race'
        : m.pals > 0
          ? race?.at
            ? nth(race.at)
            : m.pals
          : 'Hi';
    },
    note: () => {
      if (told()) return 'Last week is over. Tap to see how you did.';
      if (people.run && people.on()) return people.run.note;
      if (people.awake && people.on()) return `${people.awake} is awake. Tap 1v1 to race them.`;
      if (people.duels && !people.api) return 'Race on the same board, best of three.';
      if (!people.on())
        return people.young()
          ? 'Friends come later. Everything else is yours.'
          : people.api
            ? 'Sign up for the leaderboard and races with friends.'
            : 'You need a connection for this one.';
      const m = people.me();
      if (m.asks) return `${some(m.asks, 'player')} ${m.asks === 1 ? 'wants' : 'want'} to be friends.`;
      if (m.pals < 1) return 'Send your link and race each other every week.';
      return !race
        ? 'A new race every week.'
        : !race.at
          ? race.up
            ? `${race.up.name} is ahead. Solve a level to join in.`
            : 'A new week. The first points lead.'
          : race.even
            ? `Level with ${race.even.name} this week.`
            : race.up
              ? `${apart(race.up, race.me)} behind ${race.up.name} this week.`
              : 'You lead this week.';
    },
    go: () =>
      told()
        ? go('over', over)
        : people.duels && ((people.run && people.on()) || !people.api)
          ? go('rivals') /* a race that waits is what the poster is about, and nothing else is there without a server */
          : people.on()
            ? go('table')
            : people.young()
              ? toast('Friends come later. Everything else is yours.')
              : !people.api
                ? toast('That needs a connection.')
                : ui.need('signin').then(m =>
                    m?.join(
                      () => go('table'),
                      () => ui.home(5),
                    ),
                  ),
  },
];
const ICON = {
  level:
    '<path d="M3 3h11v11H3zM18 3h11v11H18zM3 18h11v11H3z"/><path d="M18 18h11v11H18z" fill="none" stroke="currentColor" stroke-width="4"/>',
  daily:
    '<path d="M2 6h28v24H2zM7 1h5v8H7zM20 1h5v8h-5z"/><path d="M8 19l6 6L25 13" fill="none" stroke="var(--on)" stroke-width="4.5"/>',
  modes: '<path d="M1 2h30v8H1zM1 12h30v8H1zM1 22h30v8H1z"/>',
  cards: '<path d="M2 8l14-4 7 22-14 4z"/><path d="M15 3h15v23H15z" stroke="var(--on)" stroke-width="2.5"/>',
  outfits:
    '<path d="M1 5l12 6h6l12-6v21l-12-6h-6L1 26z"/><path d="M12 11h8v9h-8z" stroke="var(--on)" stroke-width="2.5"/>',
  friends:
    '<path d="M9 5l4 5h7l4-5v18l-4 5h-7l-4-5z"/><path d="M14 16h.01M20 16h.01" stroke="var(--on)" stroke-width="4" stroke-linecap="square"/><path d="M1 9l3 3h2v13H3l-2-3zM31 9l-3 3h-1v13h2l2-3z"/>',
};
const index = $('#index'),
  more = $('#more');
pager.innerHTML = POSTERS.map(p => {
  const all = `${p.press ? '<span class="twin" aria-hidden="true"><span class="go"></span></span>' : ''}<span class="in"><span class="fit"><span></span></span>${p.art}</span><span class="slab"><b></b><i></i></span>`,
    top = `class="poster ${p.duo || p.press ? 'duos ' : ''}p-${p.id}" style="--ink:${INK(p.ink)}"`;
  return p.ways
    ? `<div ${top}><div class="hit">${all}</div><div class="bands">${p.ways.map(w => `<button class="bd ${w.id}" style="--c:${INK(w.ink)}">${w.art}<b>${w.name}</b><small></small></button>`).join('')}</div></div>`
    : p.waits
      ? `<div ${top}><button class="hit">${all}</button><span class="slot"></span></div>`
      : p.duo
        ? `<div ${top}><button class="hit">${all}</button><div class="twin">${p.duo.map(([t, , c = '']) => `<button class="${c}">${t}</button>`).join('')}</div></div>`
        : `<button ${top}>${all}</button>`;
}).join('');
index.innerHTML = POSTERS.map(
  p =>
    `<button style="--c:${INK(p.ink)}"><svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">${ICON[p.id]}</svg><span>${p.tab}</span><i></i></button>`,
).join('');
const TWIN = '.twin button,.bd,.treats button,button.treats',
  pEls = [...pager.children],
  hits = pEls.map(e => e.querySelector('.hit') || e),
  tabs = [...index.children],
  bits = pEls.map(e => ({
    big: e.querySelector('.fit span'),
    word: e.querySelector('.slab b'),
    note: e.querySelector('.slab i'),
    press: e.querySelector('.twin span'),
    slab: e.querySelector('.slab'),
  }));
/** The buttons that aren't there for everybody, each with its question. */
const pairs = POSTERS.flatMap((p, i) =>
  (p.duo || []).map((d, k) => [pEls[i].querySelectorAll('.twin button')[k], d[3]]),
).filter(d => d[1]);
let at = 0;
const CARDS = POSTERS.findIndex(p => p.id === 'cards'),
  MODES = POSTERS.findIndex(p => p.ways),
  bands = [...pEls[MODES].querySelectorAll('.bd')];
/** Each band says what the mode is, or how the player is doing there. */
function bandsNow() {
  POSTERS[MODES].ways.forEach((w, i) => {
    const e = bands[i],
      t = w.fact() || w.what;
    if (set(e.lastChild, t)) e.setAttribute('aria-label', `${w.name}. ${t}`);
    e.classList.toggle('lit', !!w.lit?.());
    e.hidden = !!w.on && !w.on();
  });
}

const CROWD = [
  ['frostqueen', 74, 90, 104],
  ['pirate', 20, 92, 112],
  ['bee', 82, 40, 118],
  ['', 38, 30, 170],
]; // outfit, eyes across, eyes above the slab, width. You are in front.
/** What she wears: on the first poster, in the crowd, on the board, and the first poster's ink. */
function dress() {
  const w = ui.worn(),
    e = $('[data-worn]');
  if (e.dataset.worn === w) return;
  e.dataset.worn = w;
  e.innerHTML = pep(w);
  $('.crowd').innerHTML = CROWD.map(
    ([o, x, y, s]) => `<img src="${outfitPicture(o || w)}" alt="" loading="lazy" style="--x:${x};--y:${y};--s:${s}">`,
  ).join('');
  {
    const me = $('.bd.duel .me'),
      them = $('.bd.duel .them');
    if (me) {
      me.src = outfitPicture(w);
      them.src = outfitPicture(w === 'pirate' ? 'bee' : 'pirate');
    }
  }
  for (const el of [pEls[0], tabs[0]]) el.style.setProperty(el === pEls[0] ? '--ink' : '--c', INK(inkOf()));
}
const set = (e, t) => {
  if (e.textContent !== t) {
    e.textContent = t;
    return true;
  }
  return false;
};
/** Today's facts. Only what changed is written, and nothing is measured while another screen is in front. */
function posters(force) {
  let any = gate() || force === true;
  POSTERS.forEach((p, i) => {
    const b = bits[i],
      t = [String(p.big()), p.word(), p.note()];
    if (b.press) set(b.press, stage[p.id] || p.press());
    if (set(b.big, t[0]) | set(b.word, t[1]) | set(b.note, t[2])) {
      any = true;
      if (!p.ways) hits[i].setAttribute('aria-label', `${p.id === 'level' ? 'Play ' : t[0] + ' '}${t[1]}. ${t[2]}`);
    }
  });
  any = fed() || any;
  waits();
  mineNow();
  bandsNow();
  trio();
  pairs.forEach(([b, on]) => {
    b.hidden = !on();
  });
  {
    const l = pEls[CARDS].querySelectorAll('.twin button'),
      k = packs() > 0 ? 1 : 0;
    l.forEach((b, i) => b.classList.toggle('go', i === k));
  }
  {
    const [board, race] = pEls[POSTERS.length - 1].querySelectorAll('.twin button'),
      on = !told() && people.on() && !!(people.run || people.awake) && !race.hidden;
    race.classList.toggle('go', on);
    board.classList.toggle('go', !on);
  }
  /* a race that waits, or somebody who is awake: the words above say "Tap 1v1" */ if (any) stale = true;
  if (stale && !$('#home').hidden) {
    stale = false;
    room();
  }
}
/** The row of treats stands above the title once a pack is near. */
const LEVEL = pEls[0],
  slot = LEVEL.querySelector('.slot');
function fed() {
  const was = slot.now,
    came = homeTreats(slot);
  if (slot.now === was) return false;
  LEVEL.classList.toggle('fed', !!slot.now);
  LEVEL.querySelectorAll(TWIN).forEach(b => {
    b.tabIndex = at === 0 && ui.cur.id === 'home' ? 0 : -1;
  });
  return came;
}
/* A dot on a tab: something waits there. For packs only until the player has been to look, because some like to save their treats up. */
let looked = 0;
const packs = () => cards.free + ((cards.treats / PACK) | 0);
onShow(id => {
  if (id === 'packs') looked = packs();
});
const DOT = {
  daily: () => E.S.lvl > 0 && !E.S.daily[E.dayKey()] && 'today’s puzzle is waiting',
  cards: () => {
    const n = packs();
    if (n < looked) looked = n;
    return n > looked && 'a pack is ready';
  },
  friends: () =>
    people.on() && (people.me().asks > 0 ? 'somebody wants to be friends' : people.run ? 'a race is waiting' : ''),
};
function waits() {
  POSTERS.forEach((p, i) => {
    const why = DOT[p.id]?.() || '';
    if ((tabs[i].dataset.why || '') === why) return;
    tabs[i].dataset.why = why;
    tabs[i].classList.toggle('dot', !!why);
    if (why) tabs[i].setAttribute('aria-label', `${p.tab}, ${why}`);
    else tabs[i].removeAttribute('aria-label');
  });
}
/** The cards and the outfits on their posters are the player's own. Written only when they change. */
let shown = '';
function mineNow() {
  const l = best(),
    c = closet(),
    k = [...l, '|', ...c].map(t => t.id || t).join() + cards.wear;
  if (k === shown) return;
  shown = k;
  $('[data-hand]').innerHTML = hand();
  $('[data-suit]').innerHTML = `<img src="${outfitPicture(c[0]?.id || 'none')}" alt="" loading="lazy">`;
  $('[data-heads]').innerHTML =
    c.length > 1
      ? c
          .slice(0, c.length > 5 ? 4 : 5)
          .map(
            t =>
              `<i style="--c:${INK(t.ink)}"><img src="${outfitPicture(t.id, t.place ? 'w' : 'h')}" alt="" loading="lazy"></i>`,
          )
          .join('') + (c.length > 5 ? `<i class="n">+${c.length - 4}</i>` : '')
      : '';
}
/** Pages a new player hasn't come to yet aren't there: see first-steps.js. Answers true when one came or went. */
const lane = i => pEls.slice(0, i).filter(e => !e.hidden).length; // a page's place among those that are there
function gate() {
  let any = false;
  POSTERS.forEach((p, i) => {
    const off = !page(p.id);
    if (pEls[i].hidden !== off) {
      pEls[i].hidden = tabs[i].hidden = off;
      any = true;
    }
  });
  if (!any) return false;
  $('#home').classList.toggle('alone', tabs.filter(t => !t.hidden).length < 2);
  if (pEls[at].hidden) spot(0);
  if (!$('#home').hidden) slide(at);
  return true;
}
let stale = true;
function room() {
  // the slab is as high as the longest note needs, so it never jumps while swiping
  const h = $('#home');
  h.style.removeProperty('--more');
  if (!land.matches) {
    const over = Math.max(...bits.map(b => b.slab.scrollHeight - b.slab.clientHeight));
    if (over > 1) h.style.setProperty('--more', over + 4 + 'px');
  }
  ui.refit(h);
}
// What a poster or a button opens is asked for once the poster lies still in front, or while the finger is still down, in case it isn't here yet:
// on a slow line that is all a player waits for.
const NEEDS = { daily: 'menus', modes: 'menus', cards: 'shop', outfits: 'wardrobe', friends: 'social' },
  ask = m => {
    ui.lazy(m).catch(() => {});
  },
  early = (e, m) => m && e.addEventListener('pointerdown', () => ask(m), { passive: true });
function spot(i) {
  if (at === i && pEls[i].classList.contains('on')) return;
  at = i;
  tabs.forEach((t, k) => {
    t.setAttribute('aria-current', k === i ? 'page' : 'false');
    pEls[k].classList.toggle('on', k === i);
    if (k !== MODES) hits[k].tabIndex = k === i ? 0 : -1;
    pEls[k].querySelectorAll(TWIN).forEach(b => {
      b.tabIndex = k === i ? 0 : -1;
    });
  });
  if (ui.cur.id === 'home') ui.around(POSTERS[i].ink);
  E.emit('poster', i);
  if (i === MODES) E.stockRush();
  for (const k in stage)
    if (stage[k] !== GET && k !== POSTERS[i].id) {
      delete stage[k];
      later();
    }
  clearTimeout(spot.t);
  spot.t = NEEDS[POSTERS[i].id] && setTimeout(() => ask(NEEDS[POSTERS[i].id]), 250);
}
{
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && spot(pEls.indexOf(e.target))), {
      root: pager,
      threshold: 0.55,
    }),
    look = on => pEls.forEach(e => (on ? io.observe(e) : io.unobserve(e)));
  look(true);
  onShow((id, was) => {
    if (id === 'home' || was === 'home') look(id === 'home');
  });
} // not while a board is up: it costs a little in every frame
const slide = (i, smooth) =>
  pager.scrollTo({ left: lane(i) * pager.clientWidth, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });

pEls.forEach((e, i) => early(e, NEEDS[POSTERS[i].id]));
tabs.forEach((e, i) => early(e, NEEDS[POSTERS[i].id]));
let busy = -1; // two quick taps open one board
/** Play carries its own wait: it says "Getting it", and "Try again" when the board didn't come. The tabs still work meanwhile. */
const stage = {};
async function board(i, start) {
  const p = POSTERS[i],
    b = bits[i].press,
    was = hits[i].getAttribute('aria-label'),
    say = t => {
      if (t) stage[p.id] = t;
      else delete stage[p.id];
      set(b, t || p.press());
      b.classList.toggle('busy', t === GET);
      hits[i].setAttribute('aria-label', t ? `${t}. ${was}` : was);
    };
  delete stage[p.id];
  const t = setTimeout(() => say(GET), 200),
    up =
      (await start()) !== false &&
      (await ui.lazy('play').then(
        () => true,
        () => false,
      ));
  clearTimeout(t);
  if (up || ui.cur.id !== 'home' || at !== i) return ui.after(() => say(''));
  say('Try again');
}
const GET = 'Getting it';
pEls.forEach((e, i) =>
  e.querySelectorAll('.twin button').forEach((b, k) => {
    b.onclick = () => {
      feel('light', 1);
      POSTERS[i].duo[k][1]();
    };
  }),
);
bands.forEach((b, k) => {
  const w = POSTERS[MODES].ways[k];
  if (w.id === 'duel') early(b, 'duel');
  if (w.id === 'hard') early(b, 'hardcore');
  let on = false;
  b.onclick = async () => {
    if (on) return;
    on = true;
    feel('light', 1);
    try {
      await w.go();
    } finally {
      on = false;
    }
  };
});
hits.forEach((e, i) => {
  if (i !== MODES)
    e.onclick = async () => {
      if (busy === i || pet.busy()) return;
      busy = i;
      feel('light', 1);
      try {
        await POSTERS[i].go();
      } finally {
        if (busy === i) busy = -1;
      }
    };
});
tabs.forEach((t, i) => {
  t.onclick = () => {
    feel('selection', 1);
    if (Math.abs(i - at) > 1 && !calm.matches) {
      ui.wipe(INK(POSTERS[at].ink), () => slide(i));
      spot(i);
    } else slide(i, true);
  };
});
index.addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key],
    i = tabs.indexOf(document.activeElement);
  let k = i + d;
  while (tabs[k]?.hidden) k += d;
  if (d && tabs[k]) {
    e.preventDefault();
    tabs[k].focus();
    tabs[k].click();
  }
});

/* ---------- petting: hold her, or stroke up and down. Sideways still swipes ---------- */
const HEARTS =
  '<svg viewBox="0 0 28 28"><path fill="#ff5a36" stroke="#0f0d0e" stroke-width="3" d="M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>';
export const pet = (() => {
  let p = null,
    hold = 0,
    timer = 0,
    ended = -1e9,
    joy = 0,
    sang = false,
    hearts = 0,
    beat = 0;
  const cat = () => pEls[at].querySelector('.pep,.cat');
  const lean = f => {
    if (!calm.matches)
      cat()?.animate(
        f.map(translate => ({ translate })),
        { duration: 420, easing: 'ease-in-out' },
      );
  };
  function heart(x, y) {
    if (calm.matches || hearts > 5) return;
    hearts++;
    const h = document.createElement('i'),
      dx = Math.random() * 50 - 25;
    h.innerHTML = HEARTS;
    h.style.cssText = 'position:absolute;left:0;top:0;width:34px;height:34px;z-index:5;pointer-events:none';
    $('#home').append(h);
    const go = (k, s) => `translate(${x - 17 + dx * k}px,${y - 40 - 110 * k}px) scale(${s})`;
    h.animate(
      [
        { transform: go(0, 0.3) },
        { transform: go(0.2, 1.15), offset: 0.2 },
        { transform: go(0.8, 1), opacity: 1, offset: 0.8 },
        { transform: go(1, 0.9), opacity: 0 },
      ],
      { duration: 1200 },
    ).onfinish = () => {
      hearts--;
      h.remove();
    };
  }
  function begin() {
    clearTimeout(hold);
    if (!p || p.on) return;
    p.on = true;
    joy = 0;
    sang = false;
    audio.purr(1);
    lean(['0 0', '0 1.2%', '0 0']);
    timer = setInterval(tick, 380);
    tick();
    pEls[at].classList.add('petted');
  }
  function tick() {
    if (document.hidden || !p?.on) return stop();
    joy += 380;
    heart(p.x, p.y);
    feel('selection');
    if (joy > 5000 && !sang) {
      sang = true;
      audio.play('meow');
      lean(['0 0', '0 -3%', '0 -3%', '0 0']);
    }
  }
  function stop() {
    clearTimeout(hold);
    clearInterval(timer);
    if (p?.on) {
      ended = performance.now();
      audio.purr(0);
      pEls.forEach(e => e.classList.remove('petted'));
    }
    p = null;
  }
  pager.addEventListener('pointerdown', e => {
    stop();
    const el = e.target.closest('.poster'),
      i = pEls.indexOf(el);
    if (e.button || ![0, 1, 4].includes(i) || e.target.closest('.twin,.treats')) return;
    const r = app.getBoundingClientRect(),
      top = el.querySelector('.fit').getBoundingClientRect().bottom,
      slab = bits[i].slab.getBoundingClientRect();
    if (e.clientY < top || (land.matches ? e.clientX > slab.left : e.clientY > slab.top)) return;
    p = { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, y0: e.clientY, l: r.left, t: r.top };
    hold = setTimeout(begin, 320);
  });
  pager.addEventListener(
    'pointermove',
    e => {
      if (!p || e.pointerId !== p.id) return;
      p.x = e.clientX - p.l;
      p.y = e.clientY - p.t;
      if (!p.on && Math.abs(e.clientY - p.y0) > 14) begin();
    },
    { passive: true },
  );
  for (const k of ['pointerup', 'pointercancel', 'pointerleave'])
    pager.addEventListener(k, e => {
      if (p && e.pointerId === p.id) stop();
    });
  pager.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', stop);
  pager.addEventListener('scroll', stop, { passive: true });
  /** One pat, for a button: the same purr without a finger on her. */
  function pat() {
    const r = app.getBoundingClientRect();
    audio.play(Math.random() < 0.5 ? 'meow' : 'purr');
    feel('success');
    lean(['0 0', '0 1.5%', '0 -4%', '0 0']);
    for (const x of [0.35, 0.5, 0.65]) heart(r.width * x * (land.matches ? 0.6 : 1), r.height * 0.5);
  }
  return { stop, pat, busy: () => performance.now() - ended < 350 };
})();

/* ---------- the menu button ---------- */
let unread = 0;
export const letters = () => unread;
async function dot() {
  const m = await ui.lazy('news').catch(() => null),
    n = m ? m.unread().length : 0;
  unread = n;
  more.classList.toggle('dot', !!n && !novice(12));
  more.setAttribute('aria-label', n ? 'Menu, one unread letter' : 'Menu');
}
early(more, 'menus');
more.onclick = async () => {
  feel('light', 1);
  (await ui.need('menus'))?.menu();
};

/* ---------- in and out ---------- */
function home(i) {
  if (i != null && !page(POSTERS[i].id)) i = 0;
  if (E.G) E.quit();
  dress();
  $('#home').hidden = false;
  posters();
  ui.show('home', true);
  ui.around(POSTERS[i ?? at].ink);
  if (i != null) {
    spot(i);
    slide(i);
  } else
    ui.after(() => {
      if (ui.cur.id === 'home' && Math.abs(pager.scrollLeft - lane(at) * pager.clientWidth) > 1) slide(at);
    });
  /* it is where it was: asking for that now would lay the page out inside the tap */ standing();
}
ui.plug({ home, posters, dress });
onShow((id, was) => {
  if (was === 'home') pet.stop();
  if (id !== 'home' && was !== 'home') return;
  const out = id !== 'home';
  if (out && (more === document.activeElement || index.contains(document.activeElement))) document.activeElement.blur();
  [...tabs, more, ...(at === MODES ? [] : [hits[at]]), ...pEls[at].querySelectorAll(TWIN)].forEach(b => {
    b.tabIndex = out ? -1 : 0;
  });
  for (const e of [pager, index, more])
    if (out) e.setAttribute('aria-hidden', 'true');
    else e.removeAttribute('aria-hidden');
}); // the posters are never invisible, only out of sight: see app.css
onResize(() => {
  if (ui.cur.id === 'home') {
    ui.around(POSTERS[at].ink);
    room();
    slide(at);
  } else stale = true;
});
const later = () => {
  clearTimeout(later.t);
  later.t = setTimeout(() => {
    if (ui.cur.id === 'home') {
      dress();
      posters();
    } else stale = true;
  }, 60);
};
for (const k of ['saved', 'people', 'adopt', 'cards', 'set']) E.on(k, later);
E.on('news', dot);
E.on('people', () => {
  if (!people.on()) race = null;
});
/** The first paint. */
export function first() {
  ui.dress();
  spot(0);
  ui.around(POSTERS[0].ink);
  posters(true);
}
export const settle = () => {
  dot();
  standing();
  E.ready().then(() => posters());
};
