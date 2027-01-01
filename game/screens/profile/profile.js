// A player's page, and what is behind it: the month in paws, the records, how the player finds her, who sees what, and a picture to share.
// Own numbers come from the saved game, everybody else's from the server, which decides what a friend and what a stranger gets (cardbook() in site/server/board.js).
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { ALBUM, LOOKS, PLAIN, item } from '../../data/pieces.js';
import { TITLES, longest, nextTitle, titleOf } from '../../rules/ranks.js';
import { join, num, owned, settled, sure } from '../account/sign-in-steps.js';
import { native } from '../../platform/iphone.js';
import { postcard } from '../../parts/share-picture.js';
import { clock, dayTime } from '../../rules/points.js';
import * as ui from '../../ui/screens.js';
import { cardSmall } from '../../art.js';
const {
  $,
  VIEW,
  INK,
  PAW,
  go,
  home,
  onShow,
  sheet,
  closeSheet,
  row,
  toast,
  feel,
  each,
  esc,
  pep,
  cat,
  some,
  headOf,
  tabs,
  tabbed,
} = ui;

const outfit = id => {
    const o = item(id);
    return o?.outfit ? o : PLAIN;
  },
  CARD = id => {
    const c = item(String(id).replace('*', ''));
    return c?.outfit ? null : c;
  },
  SUIT = id => !!item(id)?.outfit;
export const wears = r => outfit(r?.wear).id,
  signedIn = () => people.on() && !!E.S.me.name;
const here = id => ui.cur.id === id;
export const fail = e => {
  feel('error', 1);
  toast(people.why(e), 4500);
};
/** Runs one request for a button that was pressed: it goes quiet meanwhile, and a mistake is said at the top. */
export async function press(b, fn) {
  if (b.getAttribute('aria-disabled') === 'true') return;
  b.setAttribute('aria-disabled', 'true');
  try {
    await fn();
  } catch (e) {
    fail(e);
  }
  if (b.isConnected) b.removeAttribute('aria-disabled');
}

/* ---------- the numbers ---------- */
/** Your own. With an account, the server's count of first solves; without one, the stars kept on this device. */
function own() {
  const s = E.S,
    on = people.on(),
    m = people.me(),
    here = [3, 2, 1].map(k => Object.values(s.stars).filter(v => v === k).length),
    sent = [m.how.perfect || 0, m.how.one || 0, m.how.more || 0],
    how = on && sent.some(Boolean) ? sent : here,
    now = E.streak(),
    perfect = Math.max(how[0], on ? m.perfect : 0); // perfect: levels and dailies, how: levels only
  return {
    me: true,
    near: true,
    on,
    name: s.me.name || 'You',
    how,
    perfect,
    title: TITLES.indexOf(titleOf(perfect)),
    levels: s.lvl,
    now,
    streak: Math.max(longest(Object.keys(s.daily)), now),
    naps: s.naps,
    rush: s.rush.best,
    cards: owned(),
    wear: cards.wear,
    favs: cards.fav(),
  }; // levels played offline, or before the account, may not be counted
}
/** Somebody else's, as the server tells it. near: false for a stranger, who gets less. closed: only friends get in. */
export function theirs(j) {
  const has = j.found || { ...j.own, ...j.shiny },
    ids = Object.keys(has),
    how = [j.how?.perfect || 0, j.how?.one || 0, j.how?.more || 0],
    perfect = Math.max(j.perfect || 0, how[0]);
  return {
    on: true,
    there: true,
    near: j.near !== false,
    closed: !!j.closed,
    name: String(j.name),
    how,
    perfect,
    title: Number.isInteger(j.title) && TITLES[j.title] ? j.title : TITLES.indexOf(titleOf(perfect)),
    levels: Math.max(
      j.levels || 0,
      how.reduce((a, b) => a + b),
    ),
    streak: j.streak || 0,
    rush: j.rush || 0,
    cards: ids.filter(CARD).length,
    suits: ids.filter(SUIT).length,
    wear: wears(j),
    favs: (j.card || j.fav || '').split(' ').filter(Boolean),
    has,
    duel: j.duel,
  };
}
const SIZES = '5556666666777777777777777777777788878888788887888'; // the boards of levels 1 to 49: their best times are older than the list of quickest times
/** The quickest find of every size: { 8: ms }. */
function quickest() {
  const F = {},
    add = (n, ms) => {
      if (n >= 5 && n <= 12 && Number.isFinite(ms) && ms > 0) F[n] = Math.min(ms, F[n] ?? 1e12);
    };
  for (const n in E.S.fast) add(+n, E.S.fast[n]);
  [...SIZES].forEach((n, i) => {
    if (!(n in E.S.fast)) add(+n, E.S.best[i]);
  });
  return F;
}
/** The most levels in a row without a mistake or help, and which ones they were. */
function flawless() {
  let n = 0,
    best = { n: 0 };
  for (let i = 0; i < E.S.lvl; i++) {
    n = E.S.stars[i] >= 3 ? n + 1 : 0;
    if (n > best.n) best = { n, from: i - n + 2, to: i + 1 };
  }
  return best;
}
/** The quickest daily, from any day or from one month. */
const swiftest = (l = Object.entries(E.S.daily)) =>
  l
    .filter(([, d]) => Number.isFinite(d?.ms) && d.ms > 0)
    .map(([k, d]) => [k, { ...d, ms: dayTime(k, d) }])
    .reduce((a, b) => (!a || b[1].ms < a[1].ms ? b : a), null);
const DAY = 864e5,
  keyOf = t => new Date(t).toISOString().slice(0, 10),
  dates = {},
  date = (k, o = { month: 'long', day: 'numeric' }) =>
    (dates[o.month + o.day] ??= new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' })).format(
      new Date(k + 'T12:00Z'),
    );
const range = r => (r.n > 1 ? `Levels ${num(r.from)} to ${num(r.to)}` : `Level ${num(r.to)}`);

/* ---------- the pieces of a page ---------- */
const LOCK =
    '<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1 7h12v8H1zM4 7V4a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  NEXT =
    '<svg viewBox="0 0 12 18" aria-hidden="true"><path d="M2 2l7 7-7 7" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
const part = (c, title, body, note = '', cls = '') =>
    `<section class="pf-s ${cls}" style="--c:${INK(c)}"><header><h2>${title}</h2>${note ? `<span>${note}</span>` : ''}</header>${body}</section>`,
  ONLY = `${LOCK}Only you`;
const onward = (k, t) => `<button class="pf-more" data-k="${k}"><span>${t}</span>${NEXT}</button>`,
  bar = (a, b, c) =>
    `<div class="pf-bar" aria-hidden="true"><i style="width:${b ? Math.min(100, (a / b) * 100) : 0}%;background:${INK(c)}"></i></div>`;
const empty = (k, t, s) => `<button class="pf-none" data-k="${k}">${PAW}<span><b>${t}</b>${s}</span></button>`;
const ladder = at =>
  `<div class="pf-steps" aria-hidden="true">${TITLES.map((t, i) => `<i class="${i < at ? 'was' : i === at ? 'is' : ''}">${i <= at ? PAW : t.at}</i>`).join('')}</div>`;
const tiny = c =>
  `<button class="kard print sm" data-c="${c.id}" aria-label="${esc(c.name)}"><img class="face" src="${cardSmall(c.id)}" alt="" loading="lazy" decoding="async"></button>`;
const three = p => (p.favs || []).map(CARD).filter(Boolean).slice(0, 3),
  fan = l => `<div class="fan">${l.map(tiny).join('')}</div>`;
const long = t => (TITLES[t].name.length > 16 ? ' wordy' : ''); // smaller on a small phone, or it runs under the corner button
const facts = l =>
  `<div class="pf-facts">${l.map(([a, b]) => `<div><b${String(a).length > 5 ? ' class="thin"' : ''}>${a}</b><span>${b}</span></div>`).join('')}</div>`;
const line = (t, v, s = '') => `<div class="pf-line"><span><b>${t}</b>${s}</span><strong>${v}</strong></div>`;
const face = (id, ink) =>
  `<span class="pf-face" style="--c:${INK(ink || outfit(id).ink)}"><img src="${headOf(id)}" alt="" loading="lazy" decoding="async"></span>`;

/** One day as a paw. A big paw: perfect. A small one: found. Stripes: a missed day that was found later. */
function paw(k, today) {
  const d = E.S.daily[k],
    late = E.S.late[k],
    n = +k.slice(8),
    [c, says] = d
      ? d.stars > 2
        ? ['p', 'perfect']
        : ['f', 'found']
      : late
        ? ['s', 'found later']
        : k === today
          ? ['', 'not yet']
          : k > today
            ? ['n', 'to come']
            : ['x', 'missed'];
  return `<i class="${c}${k === today ? ' t' : ''}" role="img" aria-label="${date(k)}, ${says}">${c && c !== 'n' && c !== 'x' ? PAW : k === today ? 'Now' : n}</i>`;
}
const paws = (days, today) =>
  `<div class="pf-paws">${[...'MTWTFSS'].map(d => `<span aria-hidden="true">${d}</span>`).join('')}${days.map(k => (k ? paw(k, today) : '<span></span>')).join('')}</div><div class="pf-key" aria-hidden="true"><span><i class="p">${PAW}</i>Perfect</span><span><i class="f">${PAW}</i>Found</span><span><i class="s">${PAW}</i>Found later</span><span><i class="x"></i>Missed</span></div>`;

/* ---------- your own page ---------- */
function title(p) {
  const at = p.title,
    up = nextTitle(p.perfect);
  return part(
    'paper',
    up ? `Next: ${up.name}` : 'The top title',
    `${ladder(at)}${up ? `<p class="pf-big">${some(up.at - p.perfect, 'more perfect board')} to go</p>${bar(p.perfect, up.at, 'leaf')}` : '<p class="pf-big">Pepper is saving you the warm spot.</p>'}<p class="pf-p roomy">Perfect means no mistake, no hint and no Find Pepper.</p>`,
    `${at + 1} of ${TITLES.length}`,
  );
}
function fortnight(p) {
  const today = E.dayKey(),
    T = Date.parse(today),
    mon = T - (((new Date(T).getUTCDay() + 6) % 7) + 21) * DAY,
    done = E.S.daily[today];
  return part(
    '#8fb0ff',
    p.now ? `${some(p.now, 'day')} in a row` : 'Your last weeks',
    `${paws(
      Array.from({ length: 28 }, (_, i) => keyOf(mon + i * DAY)),
      today,
    )}<p class="pf-p">${p.streak > 1 ? `Your best is ${num(p.streak)}. ` : ''}${done ? 'Today’s puzzle is solved. A new one comes tomorrow.' : 'Today’s puzzle is waiting.'}</p>${onward('paws', 'See the whole month')}`,
    ONLY,
    'weeks',
  );
}
function best() {
  const run = flawless(),
    quick = quickest(),
    n = quick[8]
      ? 8
      : Object.keys(quick)
          .map(Number)
          .sort((a, b) => b - a)[0],
    day = swiftest(),
    rush = E.S.rush.best,
    tile = (v, t, s, c) =>
      `<div class="${v ? '' : 'no'}" style="--c:${INK(c)}"><b>${v || '–'}</b><strong>${t}</strong><span>${s}</span></div>`;
  return part(
    'pink',
    'Your records',
    `<div class="pf-tiles">${tile(run.n && num(run.n), 'perfect in a row', run.n ? range(run) : 'Find her without help', 'marigold')}${tile(rush && num(rush), 'boards in one Rush', rush ? 'Your best run' : 'Not tried yet', 'paper')}${tile(n && clock(quick[n]), `fastest ${n || 8} by ${n || 8}`, n ? BEDS[n - 5] : 'Not found yet', 'paper')}${tile(day && clock(day[1].ms), 'fastest Daily', day ? date(day[0]) : 'One new one a day', 'sky')}</div><div class="pf-two">${onward('records', 'Every record')}${onward('stats', 'How you find her')}</div>`,
    ONLY,
  );
}
function shelf(p) {
  const f = three(p),
    all = cards.set(),
    out = cards.outfits,
    near = ALBUM.map(i => ({ name: LOOKS[i].name, ...cards.set(i) }))
      .filter(s => s.have && s.have < s.all)
      .sort((a, b) => a.all - a.have - (b.all - b.have))[0],
    have = (k, t, s, c) =>
      `<button class="pf-have" data-k="${k}"><span><strong>${t}</strong><span><b>${num(s.have)}</b> of ${num(s.all)}</span></span>${bar(s.have, s.all, c)}</button>`;
  return part(
    'paper',
    'Her shelf',
    `${f.length ? fan(f) : empty('album', 'Three favorite cards', p.cards ? 'Pick them, and everybody sees them here.' : 'Puzzles pay treats, and treats buy packs.')}${have('album', 'Cards', all, 'pink')}${have('wardrobe', 'Outfits', out, 'leaf')}${near ? `<p class="pf-p">Closest set: ${near.name}, ${some(near.all - near.have, 'card')} to go.</p>` : ''}`,
  );
}
/** The 1v1s with friends, once duel.js has heard about them. */
function races() {
  if (!people.duels || people.young()) return '';
  const l = (people.on() && people.races?.of === E.S.acct.email ? people.races.list : [])
    .filter(f => f.won + f.lost && !people.hiddenNames().includes(f.name))
    .sort((a, b) => b.won + b.lost - a.won - a.lost)
    .slice(0, 3);
  return part(
    '#ff9a80',
    l.length ? '1v1 with friends' : '1v1',
    l.length
      ? `<div class="pf-duels">${l.map(f => `<button data-n="${esc(f.name)}" aria-label="${esc(f.name)}: you won ${f.won}, they won ${f.lost}">${face(wears(f))}<b>${num(f.won)} : ${num(f.lost)}</b><span>${esc(f.name)}</span></button>`).join('')}</div>`
      : empty('rivals', 'Your first race', 'Two players, the same board. Who finds her first?'),
    l.length ? 'Your wins first' : '',
    'races',
  );
}
function asleep(n) {
  const h = (n * 78) / 60,
    t = h < 36 ? some(Math.max(1, Math.round(h)), 'hour') : some(Math.round(h / 24), 'day');
  return `You woke me from ${some(n, 'nap')}. That’s about ${t} of sleep you owe me.`;
} // a cat's nap is about 78 minutes
const quip = (t, cls = '') =>
  `<section class="pf-quip ${cls}"><img src="${ui.poseOf('wave')}" alt="" loading="lazy" decoding="async"><p>“${t}”</p></section>`;
const begin = p => !p.levels && !Object.keys(E.S.daily).length;

let looking = 0;
/** Opens somebody's page: at once with their name, and the rest when it is here. */
export async function who(name, back = () => go('table')) {
  if (name === E.S.me.name && signedIn()) return go('who', null, back);
  const my = ++looking;
  go('who', { name }, back);
  const live = () => my === looking && here('who');
  let got = null;
  if (people.on() && !people.known() && signedIn())
    settled()
      .then(() => live() && people.pals())
      .then(
        () => {
          if (live() && $('#sheet').hidden && got && people.is(name) && people.is(name) !== (got.near ? 'friend' : ''))
            go('who', got, back);
        },
        () => {},
      ); /* a page that knew it already stays as it is */
  try {
    const j = await people.book(name);
    await settled();
    got = theirs(j);
    if (live()) go('who', got, back);
  } catch (e) {
    await settled();
    if (live()) {
      back();
      toast(people.why(e), 4000);
    }
  }
}
/** Your own page the way a friend or anybody else gets it, from the server. */
async function mirror(b, as) {
  await press(b, async () => {
    const p = theirs(await people.book(E.S.me.name, as));
    if (here('sees')) go('who', { ...p, as }, () => go('sees'));
  });
}
const hero = (name, id, cls = '') =>
  `<div class="hero ${cls}"><span class="fit"><span>${name}</span></span>${pep(id)}</div>`;

/** Without a player it is your own page. */
VIEW.who = (p = null, back = () => home()) => (!p || p.me ? mine(back) : other(p, back));
function mine(back) {
  const p = own(),
    again = () => go('who', null, back),
    o = outfit(p.wear),
    done = !!E.S.daily[E.dayKey()],
    n = esc(p.name),
    to = k => () => go(k, null, again);
  const TO = {
    paws: to('paws'),
    records: to('records'),
    stats: to('stats'),
    sees: () => go('sees', again),
    album: () => go('album'),
    wardrobe: () => go('wardrobe'),
    rivals: () => go('rivals'),
    account: () => go('account'),
    join: () => join(again, again),
    daily: () => E.playDaily(),
  };
  const wire = s => {
    tabbed(s);
    each(s, '[data-c]', e => go('one', e.dataset.c, again));
    each(s, '[data-k]', e => {
      feel('light', 1);
      TO[e.dataset.k]();
    });
    each(s, '[data-n]', e => {
      feel('light', 1);
      who(e.dataset.n, again);
    });
  };
  const rows = [
    signedIn() ? onward('sees', 'Who sees what') : '',
    p.on
      ? onward('account', 'Nickname, email and sign out')
      : people.api && !people.young()
        ? onward('join', 'Sign up, so nothing gets lost')
        : '',
  ].join('');
  if (begin(p))
    return {
      ink: 'sky',
      cls: 'player long',
      title: TITLES[0].name,
      back,
      note: 'Find her once and this page starts to fill.',
      body: `<div class="page"><div class="hero pose"><span class="fit"><span>Hello!</span></span>${p.wear === 'none' ? cat('box', 66, -2) : pep(o.id)}</div><div class="pf-cols">${part('paper', 'Your first title', `<div class="pf-nones">${empty('play', 'Your first perfect board', 'No mistake, no hint. Ten make you a Nap Spotter.')}${empty('daily', 'Your first Daily', 'One new puzzle every day, with a clock.')}${empty('album', 'Your first cards', 'Puzzles pay treats, and treats buy packs.')}</div>`, `1 of ${TITLES.length}`)}</div></div>`,
      acts: [
        ['Play level 1', () => E.play(0), 'go'],
        ['Outfits', () => go('wardrobe')],
        ...(!p.on && people.api && !people.young() ? [['Sign up', TO.join]] : []),
      ],
      wire: s => {
        TO.play = () => E.play(0);
        wire(s);
      },
    };
  return {
    ink: o.ink,
    cls: `player long${long(p.title)}`,
    title: TITLES[p.title].name,
    back,
    note: done ? 'Today’s puzzle is solved. On to the next level.' : 'Today’s puzzle is waiting for you.',
    body: tabs('me', [
      [
        'You',
        o.ink,
        `${hero(n, o.id)}${facts([
          [num(p.levels), 'levels solved'],
          [num(p.perfect), 'perfect boards'],
          [num(p.cards), p.cards === 1 ? 'card' : 'cards'],
        ])}${title(p)}${quip(remark(p.how), 'wide')}`,
      ],
      ['Days', '#8fb0ff', `${fortnight(p)}${p.naps ? quip(asleep(p.naps)) : ''}`],
      ['Records', 'pink', best()],
      ['Cards', 'paper', shelf(p)],
      [
        'Friends',
        '#ff9a80',
        races() || rows ? `${races()}${rows ? part('#ff9a80', 'Your page', rows, '', 'rows') : ''}` : '',
      ],
    ]),
    acts: [
      done ? [`Play level ${num(E.S.lvl + 1)}`, () => E.play(), 'go'] : ['Play today’s', () => E.playDaily(), 'go'],
      ['Outfit', () => go('wardrobe')],
      ['Share', () => go('poster', again)],
    ],
    wire: s => {
      wire(s);
      if (people.on() && !stale) {
        stale = true;
        settled().then(() => people.refresh());
        setTimeout(() => {
          stale = false;
        }, 20000);
      }
    },
  };
}
let stale = false;
E.on('races', async () => {
  if (!here('who')) return;
  await settled();
  const old = here('who') && $('#who .races');
  if (!old) return;
  const t = document.createElement('template');
  t.innerHTML = races();
  const s = t.content.firstElementChild;
  if (!s || s.innerHTML === old.innerHTML) return;
  const back = $('#who>.corner').onclick;
  each(s, '[data-n]', e => who(e.dataset.n, () => go('who', null, back)));
  each(s, '[data-k]', () => go('rivals'));
  old.replaceWith(s);
});

/* ---------- somebody else's page ---------- */
/** Their name where a line has room for it. The widest ones would break in the middle, and they are on top of the page anyway. */
const short = (name, or = 'your friend') => (name.length > 11 ? or : esc(name));
function together(p) {
  const { won = 0, lost = 0, last = [] } = p.duel || {},
    n = esc(p.name);
  if (!p.duel || !people.duels) return '';
  if (!won && !lost)
    return part('#ff9a80', 'You two', empty('race', 'No 1v1 yet', `Two players, the same board. Can you beat ${n}?`));
  const side = (w, t) => `<span>${face(w, w === wears(p) && w === cards.wear ? 'sky' : '')}<em>${t}</em></span>`,
    me = outfit(cards.wear).id;
  return part(
    '#ff9a80',
    'You two',
    `<div class="pf-score" role="img" aria-label="You won ${won}, ${n} won ${lost}">${side(me, 'You')}<b>${num(won)} : ${num(lost)}</b>${side(p.wear, n)}</div><h3>${last.length > 1 ? `Who won the last ${last.length === 5 ? 'five' : ['', '', 'two', 'three', 'four'][last.length]}, newest first` : 'Who won it'}</h3><ol class="pf-last">${last.map(w => `<li>${face(w ? me : p.wear)}<span>${w ? 'You' : esc(p.name.split(' ')[0])}</span></li>`).join('')}</ol>`,
    `${LOCK}Only you two`,
  );
}
function beside(p) {
  const m = own(),
    out = cards.outfits.have,
    l = [
      ['perfect boards', m.perfect, p.perfect],
      ['best days in a row', m.streak, p.streak],
      ['boards in one Rush', m.rush, p.rush],
      ['cards', m.cards, p.cards],
      ['outfits', out, p.suits],
    ];
  return part(
    'paper',
    p.as ? 'Your numbers' : 'Side by side',
    `<dl class="pf-vs ${p.as ? 'one' : ''}">${l.map(([t, a, b]) => `<div><dt>${t}</dt>${p.as ? '' : `<dd><span class="vh">You: </span>${num(a)}</dd>`}<dd><span class="vh">${esc(p.name)}: </span>${num(b)}</dd></div>`).join('')}</dl>`,
    p.as ? '' : `You, then ${short(p.name)}`,
  );
}
function other(p, back) {
  const { there, near, closed, as } = p,
    o = outfit(p.wear),
    n = esc(p.name),
    k = as ? (as === 'friend' ? 'friend' : '') : people.is(p.name) || (near ? 'friend' : ''),
    /* the server knows before the list of friends is here */ f = there ? three(p) : [],
    again = () => go('who', p, back),
    full = there && near;
  const ask = b => {
    if (!signedIn()) return join(again, again);
    press(b, async () => {
      const r = await (k === 'asks' ? people.answer(p.name, true) : people.ask(p.name));
      met(k === 'asks' ? { name: p.name, now: true } : r);
      if (here('who')) k === 'asks' || r.now ? who(p.name, back) : again();
    });
  }; // a friend's page has more on it
  const more = [
    'More',
    () =>
      sheet(
        `<h2 class="ask2">${n}</h2>${k === 'friend' ? row('near', 'The table', 'You and your friends') + row('drop', 'Remove', 'As a friend') : ''}${row('rep', 'Report')}${row('hide', 'Hide', 'For both of you')}${row('n', 'Never mind', '', 'quiet')}`,
        {
          n: closeSheet,
          near: () => {
            closeSheet();
            go('table', null, 'friends');
          },
          drop: () => remove(p.name, back),
          rep: () => report(p.name),
          hide: () => hide(p.name),
        },
      ),
  ];
  const news = full ? Object.keys(p.has).filter(id => CARD(id) && !cards.own(id)).length : 0,
    book = ['Their cards', () => go('theirs', p, again)],
    first = [
      k === 'sent' ? 'Asked' : k === 'asks' ? 'Yes, friends' : 'Ask to be friends',
      ask,
      k === 'sent' ? 'go off' : 'go',
    ];
  const body = !there
    ? hero(n, o.id)
    : !full
      ? `${hero(n, o.id)}${closed ? `<p class="pf-shut">${LOCK}<span>${n} keeps this page for friends.</span></p>` : `<div class="pf-only"><b>${num(p.levels)}</b><span>${p.levels === 1 ? 'level' : 'levels'} solved</span></div>${f.length ? `<div class="pf-favs"><h2>Favorite cards</h2>${fan(f)}</div>` : ''}`}`
      : tabs(`they ${n}`, [
          [
            'Page',
            o.ink,
            `${hero(n, o.id)}${facts([
              [num(p.levels), 'levels solved'],
              [num(p.perfect), 'perfect boards'],
              [num(p.cards), p.cards === 1 ? 'card' : 'cards'],
            ])}${f.length ? part('paper', 'Favorite cards', fan(f), '', 'favs') : ''}`,
          ],
          ['You two', '#ff9a80', as ? '' : together(p)],
          [
            as ? 'Numbers' : 'Compare',
            'paper',
            `${beside(p)}${as || !news ? '' : part('pink', 'Their cards', onward('book', `${some(news, 'card')} you don’t have`))}`,
          ],
        ]);
  return {
    ink: there ? o.ink : 'tomato',
    cls: `player${full ? ' long' : ''}${there && !closed ? long(p.title) : ''}`,
    title: !there ? 'One moment…' : closed ? 'For friends' : TITLES[p.title].name,
    back,
    note: !there
      ? 'Pepper is fetching their page.'
      : as
        ? as === 'friend'
          ? 'This is what a friend sees.'
          : 'This is what anybody sees.'
        : k === 'friend'
          ? short(p.name) === n
            ? `${n} is your friend.`
            : 'You two are friends.'
          : k === 'sent'
            ? `${n} has to say yes first.`
            : k === 'asks'
              ? `${n} wants to be friends.`
              : 'Friends see more of each other.',
    body: full ? body : `<div class="page">${body}</div>`,
    acts: as
      ? [['Done', back]]
      : !there
        ? [['One moment…', () => {}, 'go off']]
        : people.young() || k === null
          ? [more]
          : k === 'friend'
            ? people.duels
              ? [
                  [p.duel?.won || p.duel?.lost ? 'Race again' : '1v1', () => go('rivals', p.name), 'go'],
                  ...(full ? [book] : []),
                  more,
                ]
              : [...(full ? [[book[0], book[1], 'go']] : []), more]
            : [first, more],
    wire: s => {
      tabbed(s);
      each(s, '[data-c]', e => toast(CARD(e.dataset.c).name));
      each(s, '[data-k]', e => {
        feel('light', 1);
        e.dataset.k === 'race' ? go('rivals', p.name) : go('theirs', p, again, news > 0);
      });
    },
  };
}
export const met = j => {
  feel('success', 1);
  toast(j.now ? `You and ${j.name} are friends now.` : `Pepper is off to ask ${j.name}.`, 4000);
};
const remove = (name, back) =>
  sure(
    `Remove ${esc(name)} from your friends?`,
    `${esc(name)} won’t be told.`,
    'Remove',
    'Keep',
    async () => {
      await people.drop(name);
      back();
      toast('Removed.');
    },
    'sure',
  );
const report = name => {
  const send = what => async b =>
    press(b, async () => {
      await people.report(name, what);
      closeSheet();
      toast('Thank you. A person will take a look.', 4000);
    });
  sheet(
    `<h2 class="ask2">What’s wrong?</h2>${row('name', 'The name is rude')}${row('else', 'Something else')}${row('n', 'Never mind', '', 'quiet')}`,
    { name: send('name'), else: send('other'), n: closeSheet },
  );
};
const hide = name => {
  people.hide(name);
  E.emit('hid');
  go('table');
  toast(`${name} is hidden. You can undo that in Settings.`, 4000);
};

/* ---------- the month in paws ---------- */
VIEW.paws = (m = null, back = () => go('who')) => {
  const today = E.dayKey(),
    M = m || today.slice(0, 7),
    [y, mo] = M.split('-').map(Number),
    len = new Date(Date.UTC(y, mo, 0)).getUTCDate(),
    lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7,
    days = Array.from({ length: len }, (_, i) => `${M}-${String(i + 1).padStart(2, '0')}`),
    k = E.streak();
  const first = [...Object.keys(E.S.daily), ...Object.keys(E.S.late), today].sort()[0].slice(0, 7),
    at = d => keyOf(Date.UTC(y, mo - 1 + d, 1)).slice(0, 7),
    name = q => date(q + '-01', { month: 'long' }),
    got = days.filter(q => E.S.daily[q]),
    late = days.filter(q => !E.S.daily[q] && E.S.late[q]).length,
    times = got
      .map(q => dayTime(q, E.S.daily[q]))
      .filter(Number.isFinite)
      .sort((a, b) => a - b),
    swift = swiftest(got.map(q => [q, E.S.daily[q]])),
    top = Math.max(longest(Object.keys(E.S.daily)), k),
    perfect = got.filter(q => E.S.daily[q].stars > 2).length;
  const turn = (d, t, off) =>
    `<button data-m="${at(d)}" ${off ? 'aria-disabled="true"' : ''}>${d < 0 ? NEXT : ''}<span>${t}</span>${d > 0 ? NEXT : ''}</button>`;
  return {
    ink: '#8fb0ff',
    cls: 'pf',
    title: k ? `${some(k, 'day')} in a row` : `${name(M)}`,
    back,
    note: `${top > 1 ? `Your best is ${num(top)}. ` : ''}You can save one missed day a week.`,
    body: tabs('month', [
      [
        'Calendar',
        '#8fb0ff',
        `<section class="pf-s cal" style="--c:#8fb0ff"><header><h2>${name(M)}${y === +today.slice(0, 4) ? '' : ` ${y}`}</h2></header>${paws([...Array(lead).fill(''), ...days], today)}<div class="pf-turn">${turn(-1, name(at(-1)), M <= first)}${turn(1, name(at(1)), M >= today.slice(0, 7))}</div></section>`,
      ],
      [
        'Numbers',
        'sky',
        `<section class="pf-s" style="--c:var(--sky)"><header><h2>${name(M)}</h2></header>${line('Daily puzzles', num(got.length + late), got.length ? `${num(perfect)} of them perfect` : '')}${swift ? line('Fastest', clock(swift[1].ms), date(swift[0])) + line('Your usual time', clock(times[times.length >> 1]), 'The middle one of all your times') : ''}</section>`,
      ],
    ]),
    acts: [
      [E.S.daily[today] ? 'Play it again' : 'Play today’s', () => E.playDaily(), 'go'],
      ['Missed days', () => go('month', M)],
    ],
    wire: s => {
      tabbed(s);
      each(s, '[data-m]', b => {
        if (b.getAttribute('aria-disabled')) return;
        feel('selection', 1);
        go('paws', b.dataset.m, back);
      });
    },
  };
};

/* ---------- every size is a bed ---------- */
const BEDS = [
  'The shoebox',
  'The slipper',
  'The cushion',
  'The laundry basket',
  'The armchair',
  'The sofa',
  'The double bed',
  'The king-size bed',
];
/** The best of them as words and a picture, or null when there is nothing yet. */
function trophies(quick, run, rush) {
  const n = quick[8]
      ? 8
      : Object.keys(quick)
          .map(Number)
          .sort((a, b) => b - a)[0],
    l = [
      n && [clock(quick[n]), `My fastest ${n} by ${n}`, `${n} by ${n} in ${clock(quick[n])}`],
      run.n > 1 && [num(run.n), 'Perfect boards in a row', `${num(run.n)} perfect boards in a row`],
      rush > 1 && [num(rush), 'Boards in one Rush', `${num(rush)} boards in one Rush`],
    ].filter(Boolean);
  if (!l.length) return null;
  const rest = l
      .slice(1)
      .map(x => x[2])
      .join(', '),
    name = signedIn() ? E.S.me.name : '',
    card = postcard({
      ink: 'pink',
      big: l[0][0],
      title: l[0][1],
      by: [name, rest].filter(Boolean).join(', ') || 'My record',
    }),
    many = l.length > 1;
  return {
    ahead: card.ahead,
    send: () =>
      card.send(
        `My PepperDoku record${many ? 's' : ''}: ${l.map(x => x[2]).join(', ')}. Can you beat ${many ? 'them' : 'it'}?`,
        'endless',
      ),
  };
}
VIEW.records = (p = null, back = () => go('who')) => {
  const quick = quickest(),
    run = flawless(),
    day = swiftest(),
    rush = E.S.rush.best,
    card = people.young() ? null : trophies(quick, run, rush);
  return {
    ink: 'pink',
    cls: 'pf',
    title: 'Your records',
    back,
    note: 'Only you see this page.',
    body: tabs('records', [
      [
        'By size',
        'pink',
        `<section class="pf-s beds" style="--c:var(--pink)">${BEDS.map((b, i) => {
          const n = i + 5,
            v = quick[n];
          return `<div class="pf-line bed ${v ? '' : 'no'}"><i aria-hidden="true" style="--s:${22 + i * 4.6}px;--n:${n}"></i><span><b>${b}</b>${n} by ${n}</span><strong>${v ? clock(v) : 'Not yet'}</strong></div>`;
        }).join('')}</section>`,
      ],
      [
        'The rest',
        'sky',
        part(
          'sky',
          'And the rest',
          `${line('Peppers found', num(E.S.naps), 'Every board, of every kind')}${line('Perfect in a row', num(run.n), run.n ? range(run) : 'No mistake, no hint, no Find Pepper')}${line('Best Rush', num(rush), 'Boards before the clock ran out')}${line('Fastest Daily', day ? clock(day[1].ms) : '–', day ? date(day[0]) : 'One new one every day')}${line('Endless boards', num(E.S.endless.won))}`,
        ),
      ],
    ]),
    acts: [['Beat one', () => go('endless'), 'go'], ['Rush', () => home(2)], ...(card ? [['Share', card.send]] : [])],
    wire: s => {
      tabbed(s);
      card?.ahead(s.querySelector('.acts button:last-child'));
    },
  };
};

/* ---------- how you find her ---------- */
function remark([a, b, c], n) {
  const all = a + b + c;
  return !all
    ? 'We haven’t played yet. I’ll go and hide.'
    : a / all >= 0.9 && a > 9
      ? 'You hardly ever need help. I should hide better.'
      : a / all >= 0.6
        ? `You found me without help ${a === 1 ? 'once' : `${num(a)} times`}. I’m impressed.`
        : 'You’re getting warmer. I’ll be napping right here.';
}
VIEW.stats = (p = null, back = () => go('who')) => {
  const { how } = (p = own()),
    all = how.reduce((a, b) => a + b),
    most = Math.max(...how, 1),
    last = Array.from({ length: Math.min(10, E.S.lvl) }, (_, i) => E.S.stars[E.S.lvl - Math.min(10, E.S.lvl) + i] >= 3),
    good = last.filter(Boolean).length;
  return {
    ink: 'leaf',
    cls: 'pf',
    title: `${some(all, 'level')}`,
    back,
    note:
      p.on && E.S.lvl > all ? 'The ones your account has counted. Only you see this page.' : 'Only you see this page.',
    body: `<div class="page">${part(
      'paper',
      'How you find her',
      `${[
        ['Perfect', 'leaf'],
        ['One mistake or hint', 'marigold'],
        ['More help', 'pink'],
      ]
        .map(
          ([t, c], i) =>
            `<div class="pf-row"><span>${t}</span><i aria-hidden="true"><i style="width:${how[i] ? Math.max(7, (how[i] / most) * 100) : 0}%;background:${INK(c)}"></i></i><b>${num(how[i])}</b></div>`,
        )
        .join(
          '',
        )}${last.length ? `<h3>${good} of your last ${last.length} ${good === 1 ? 'was' : 'were'} perfect</h3><div class="pf-ten" role="img" aria-label="Your last ${last.length} levels, the newest on the right: ${good} perfect">${last.map(w => `<i class="${w ? 'p' : ''}">${PAW}</i>`).join('')}</div>` : ''}<p class="pf-p roomy">Perfect means no mistake, no hint and no Find Pepper.${p.perfect > how[0] ? ` With your dailies that’s ${some(p.perfect, 'perfect board')}.` : ''}</p>`,
    )}${quip(remark(how))}</div>`,
    acts: [[`Play level ${num(E.S.lvl + 1)}`, () => E.play(), 'go']],
  };
};

/* ---------- who sees what: the words of cardbook() on the server ---------- */
VIEW.sees = (back = () => go('who')) => {
  if (!signedIn()) {
    setTimeout(() =>
      join(
        () => go('sees'),
        () => go('who'),
      ),
    );
    return null;
  }
  const k = people.known(),
    says = (c, t, l, more = '') =>
      part(c, t, `<ul class="pf-list">${l.map(x => `<li>${PAW}<span>${x}</span></li>`).join('')}</ul>${more}`),
    look = (as, t) => `<button class="pf-more" data-as="${as}"><span>${t}</span>${NEXT}</button>`;
  return {
    ink: 'sky',
    cls: 'pf',
    title: 'Who sees what',
    back,
    note: 'You can change this any time.',
    body: tabs('sees', [
      [
        'Everyone',
        'sky',
        `${says('sky', 'Everyone sees', ['Nickname, outfit and title', 'Three favorite cards', 'Levels solved', 'On lists: place, perfect boards, points, Daily, Hardcore'], look('anybody', 'See it as anybody'))}<button class="pf-switch" role="switch" aria-checked="${!!k?.closed}" ${k ? '' : 'aria-disabled="true"'} data-closed><span><b>Only friends can open my page</b>Others only see you on the leaderboards.</span><em>${k?.closed ? 'On' : 'Off'}</em><span class="sw"></span></button>`,
      ],
      [
        'Friends',
        'marigold',
        says(
          'marigold',
          'Friends also see',
          ['Best days in a row, best Rush', 'All your cards and outfits', 'When you’re awake', 'Your 1v1s with them'],
          look('friend', 'See it as a friend'),
        ),
      ],
      [
        'Only you',
        'paper',
        says('paper', 'Only you see', [
          'Mistakes and hints on levels',
          'Your calendar',
          'Your days in a row right now',
          'Best times by size',
          'Your email',
        ]),
      ],
    ]),
    acts: [['Done', back]],
    wire: s => {
      const set = (e, v) => {
        e.setAttribute('aria-checked', v);
        e.querySelector('em').textContent = v ? 'On' : 'Off';
      };
      tabbed(s);
      each(s, '[data-as]', b => mirror(b, b.dataset.as));
      each(s, '[data-closed]', e =>
        press(e, async () => {
          const v = e.getAttribute('aria-checked') !== 'true';
          set(e, v);
          feel('selection', 1);
          try {
            await people.setClosed(v);
          } catch (x) {
            set(e, !v);
            throw x;
          }
        }),
      );
      if (!k)
        people.pals().then(
          () => {
            const e = here('sees') && s.querySelector('[data-closed]');
            if (e) {
              set(e, !!people.known()?.closed);
              e.removeAttribute('aria-disabled');
            }
          },
          e => {
            if (here('sees')) toast(people.why(e), 4000);
          },
        );
    },
  };
};

/* ---------- a picture to share ---------- */
let held = '';
const drop = () => {
  if (held) URL.revokeObjectURL(held);
  held = '';
};
onShow((id, was) => {
  if (was === 'poster') drop();
});
VIEW.poster = (back = () => go('who')) => {
  const p = own(),
    named = !!E.S.me.name,
    T = TITLES[p.title].name,
    facts = `${some(p.levels, 'level')}, ${num(p.perfect)} perfect, ${some(p.cards, 'card')}`;
  let on = named,
    card,
    turn = 0;
  return {
    ink: 'k',
    cls: 'pf',
    title: 'Show her off',
    back,
    note: 'You choose who gets it.',
    body: `<div class="pf-pic"><img alt="">${named ? '<button class="pf-switch" role="switch" aria-checked="true"><span><b>Show my nickname</b></span><em>On</em><span class="sw"></span></button>' : ''}</div>`,
    acts: [
      [
        'Share the picture',
        b => {
          if (!busy(b))
            card.send(
              `${p.title === 4 ? 'I’m Chief Nap Inspector' : `I’m a ${T}`} in PepperDoku: ${some(p.levels, 'level')} done, ${num(p.perfect)} of my boards perfect.`,
            );
        },
        'go',
      ],
      ...(native.app
        ? []
        : [
            [
              'Save it',
              b => {
                if (!busy(b) && held)
                  Object.assign(document.createElement('a'), { href: held, download: 'pepperdoku.jpg' }).click();
              },
            ],
          ]),
    ],
    wire: s => {
      const img = s.querySelector('.pf-pic img'),
        [send, save] = s.querySelectorAll('.acts button'),
        note = t => {
          const i = s.querySelector('.slab i');
          if (i.textContent !== t) {
            i.textContent = t;
            ui.roomy(s);
          }
        },
        wait = (b, on) => b && (on ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled'));
      const draw = async () => {
        // the old picture goes at once, or somebody could still save it with the nickname they have just switched off
        const my = ++turn,
          big = on ? E.S.me.name : 'Pepper';
        drop();
        img.removeAttribute('src');
        img.alt = 'Pepper is posing…';
        wait(send, true);
        wait(save, true);
        await settled();
        if (my !== turn || !img.isConnected) return;
        card = postcard({ ink: outfit(p.wear).ink, big, title: T, by: facts });
        const b = await card.picture();
        if (my !== turn || !img.isConnected) return;
        wait(send);
        if (!b) {
          img.alt = 'The picture didn’t come.';
          feel('error', 1);
          return note('The picture didn’t come. You can still share the words.');
        }
        note('You choose who gets it.');
        img.src = held = URL.createObjectURL(b);
        img.alt = `${big}: Pepper in ${p.wear === 'none' ? 'her own fur' : outfit(p.wear).name}. ${T}. ${facts}.`;
        wait(save);
      };
      draw();
      each(s, '.pf-switch', b => {
        on = !on;
        b.setAttribute('aria-checked', on);
        b.querySelector('em').textContent = on ? 'On' : 'Off';
        feel('selection', 1);
        draw();
      });
    },
  };
};
const busy = b => b.getAttribute('aria-disabled') === 'true';
