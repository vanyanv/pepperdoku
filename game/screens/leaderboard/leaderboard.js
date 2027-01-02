// The leaderboard: this week, today and all time, among friends or everyone; how it counts, and how last week ended.
// Nicknames come from other players: they go through esc() or textContent, always.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { DAILY, FIND, HINT, STEPS, clock, dayRun, went } from '../../rules/points.js';
import { LADDER, byRun } from '../../rules/hardcore-ladder.js';
import { apart, byPoints, nextTitle, nth } from '../../rules/ranks.js';
import * as ui from '../../ui/screens.js';
import { postcard } from '../../parts/share-picture.js';
import { frames, join, num, settled } from '../account/sign-in-steps.js';
import { seenOver, weekNow } from '../home/home.js';
import { wears, who } from '../profile/profile.js';
import { invite } from '../friends/friend-requests.js';
const { $, VIEW, go, home, toast, feel, each, esc, cat, some, headOf, onShow } = ui;

const here = id => ui.cur.id === id,
  signedIn = () => people.on() && !!E.S.me.name;
const SPANS = [
    ['best', 'This week'],
    ['day', 'Today'],
    ['hard', 'Hardcore'],
    ['all', 'All time'],
  ],
  kept = new Map(); // kept: the last answer for each table, so coming back to one shows something at once
const INKS = { day: 'sky', hard: 'hardcore' };
let span = 'best',
  asked = 0,
  spot = 0; // spot: how far the list was scrolled
let once = null;
onShow(id => {
  if (id !== 'table') once = null;
}); // the side a link asked for, for this visit only
/** Somebody with friends starts on their side, until they pick the other one. near: how 2.7 and older kept that pick. */
const wants = () => {
    const A = E.S.acct;
    return once ?? (A.side ? A.side === 'friends' : A.near || A.pals > 0);
  },
  near = () => people.on() && !people.young() && wants(),
  key = () => `${span}${span === 'day' ? E.dayKey() : ''}|${near()}|${E.S.acct.email}`;
const mine = j => j?.me || j?.rows.find(r => r.me) || null,
  has = r => r.points > 0 || r.boards > 0;

/* ---------- the words in the slab ---------- */
/** How long the week goes on, in the time of whoever reads it: "2 days left, until Sunday, 4 PM." */
function left(ends) {
  const ms = ends - Date.now();
  if (!(ms > 0)) return '';
  const d = new Date(ends),
    night = !d.getHours() && !d.getMinutes(),
    at = night
      ? 'midnight'
      : d.toLocaleTimeString('en-US', d.getMinutes() ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric' }),
    days = Math.floor(ms / 864e5),
    hours = Math.floor(ms / 36e5);
  return days
    ? `${some(days, 'day')} left, until ${new Date(ends - 1).toLocaleDateString('en-US', { weekday: 'long' })}, ${at}.`
    : hours
      ? `${some(hours, 'hour')} left, until ${at}.`
      : `It ends at ${at}.`;
}
const secs = ms => {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? some(s, 'second') : clock(s * 1000);
};
/** Who is right in front of you, and right behind. */
function around(j, me) {
  const l = [...j.rows, ...(j.near || [])].filter(r => !r.me && r.rank),
    day = span === 'day',
    off = day ? r => r.total - me.total : r => byPoints(r, me);
  let up = null,
    down = null,
    even = null;
  for (const r of l) {
    const d = off(r);
    if (d < 0) {
      if (!up || (off(r) > (day ? off(up) : -Infinity) && (day || byPoints(r, up) > 0))) up = r;
    } else if (d > 0) {
      if (!down || (day ? off(r) < off(down) : byPoints(r, down) < 0)) down = r;
    } else even ??= r;
  }
  return { up, down, even };
}
/** Title and note: your place, what is between you and the next one, and until when. */
function standing(j) {
  const f = near(),
    day = span === 'day',
    w = people.waiting(),
    side = f || (!people.on() && !people.young() && wants()) ? 'Friends' : 'Everyone',
    more = w.levels ? `${some(w.levels, 'level')} still to count.` : '',
    low = innerHeight < 700,
    say = (t, ...n) => [
      t,
      n
        .filter(Boolean)
        .slice(0, low ? 1 : 3)
        .join('\n'),
    ];
  if (people.young()) return say(side, 'These are other players. Your own page is under More.');
  if (!people.on())
    return say(
      side,
      !day && w.points
        ? `${some(w.points, 'point')} waiting for you. Sign up to put them up here.`
        : 'Sign up to join in and race your friends.',
    );
  if (!j) return say(side, 'Waking Pepper up…');
  const me = mine(j);
  if (j.off)
    return say(
      side,
      'Today’s time stayed on this device. It counts when you’re online from the first tap to the last.',
    );
  if (me?.held) return say(side, 'Pepper is double-checking your score. Until then only you can see it.');
  if (f && !j.rows.some(r => !r.me))
    return say(
      innerWidth < 300 ? 'Just us' : 'Bring a friend',
      span === 'hard' ? 'See who gets further on one life.' : 'You see each other’s points, week by week.',
    );
  const top = j.rows.find(r => !r.me && r.rank),
    late = /best|hard/.test(span) && left(j.ends);
  if (span === 'hard' && !me?.rank)
    return top
      ? say(f ? 'Your turn' : side, `${top.name} leads with ${some(top.boards, 'board')} on one life.`, late)
      : say('Nobody yet', 'One life, no help. The first cleared board leads.', late);
  if (!me?.rank)
    return day
      ? say(
          'Your turn',
          top
            ? `${top.name} has ${clock(top.total)} so far. Can you beat that?`
            : 'Nobody has played yet. Be the first.',
        )
      : top
        ? say(
            f ? 'Your turn' : side,
            `${top.name} leads with ${some(top.points, 'point')}.`,
            more || 'Solve a level to join in.',
          )
        : say(span === 'best' ? 'A new week' : side, 'The first points lead.', more || late);
  if (span === 'hard') return brave(j, me, say);
  const { up, down, even } = around(j, me),
    title = `You’re ${nth(me.rank)}${day && innerWidth > 340 && !ui.land.matches ? ' today' : ''}`;
  if (day)
    return say(
      title,
      up
        ? `${secs(me.total - up.total)} behind ${up.name}.`
        : down
          ? `${secs(down.total - me.total)} ahead of ${down.name}.`
          : even
            ? `Level with ${even.name}.`
            : 'Nobody else yet.',
      'A new puzzle comes at midnight.',
    );
  const gap = even
    ? `Level with ${even.name}.`
    : up
      ? `${apart(up, me)} behind ${up.name}.`
      : down
        ? `${apart(me, down)} ahead of ${down.name}.`
        : '';
  if (span === 'all') {
    const t = nextTitle(me.perfect);
    return say(
      title,
      gap,
      more ||
        (t &&
          `${some(t.at - me.perfect, 'more perfect board')} ${t.at - me.perfect === 1 ? 'makes' : 'make'} you ${t.name === 'Chief Nap Inspector' ? '' : 'a '}${t.name}.`),
    );
  }
  return say(title, f || low ? '' : `Of ${num(j.of)} players this week.`, gap, more || (f && late));
}

/** Hardcore: your place, and what is between you and the next run. */
function brave(j, me, say) {
  const l = [...j.rows, ...(j.near || [])].filter(r => !r.me && r.rank),
    up = l
      .filter(r => byRun(r, me) < 0)
      .sort(byRun)
      .at(-1),
    down = l.filter(r => byRun(r, me) > 0).sort(byRun)[0],
    even = l.find(r => !byRun(r, me)),
    gap = (a, b) =>
      a.boards === b.boards ? secs(Math.abs(a.ms - b.ms)) : some(Math.abs(a.boards - b.boards), 'board');
  return say(
    `You’re ${nth(me.rank)}`,
    near() ? '' : `Of ${num(j.of)} players this week.`,
    even
      ? `Level with ${even.name}.`
      : up
        ? `${gap(up, me)} behind ${up.name}.`
        : down
          ? `${gap(me, down)} ahead of ${down.name}.`
          : '',
    left(j.ends),
  );
}

/* ---------- the rows ---------- */
const EYES =
  '<svg class="watch" viewBox="0 0 34 34" aria-hidden="true"><path fill="#0f0d0e" d="M3 32V12L5 1l8 7h8l8-7 2 11v20z"/><path fill="#dcec3a" d="M11 12a4.4 5 0 1 0 .01 0zM23 12a4.4 5 0 1 0 .01 0z"/><path d="M11 13v8M23 13v8" stroke="#0f0d0e" stroke-width="2.8"/></svg>';
const gold = (yes, big = '') => `<i class="gpaw ${yes ? '' : 'no'} ${big}"></i>`;
/** Hardcore: the best run of this week, and the longest ever. */
function run(r) {
  const n = r.boards || 0,
    t = n ? `in ${clock(r.ms)}` : 'No run yet this week',
    ever = r.ever > 0 ? `Best ever: ${num(r.ever)}` : '';
  return `<li class="${r.me ? 'me' : ''}"><button data-n="${esc(r.name)}" aria-label="${r.rank ? `${num(r.rank)}. ` : ''}${esc(r.name)}${r.me ? ', you' : ''}, ${n ? `${some(n, 'board')} ` : ''}${t}${ever ? `. ${ever}` : ''}"><span><i class="n ${r.rank > 999 ? 'far' : ''}">${r.rank ? num(r.rank) : ''}</i><img src="${headOf(r.me ? cards.wear : wears(r))}" alt="" loading="lazy" decoding="async"><span class="mid"><b>${esc(r.name)}</b><small>${t}${ever ? `<br>${ever}` : ''}</small></span><em>${n ? num(n) : ''}</em><i class="unit">${n ? (n === 1 ? 'board' : 'boards') : ''}</i></span></button></li>`;
}
/** best: the most points on this list, which is what a full bar stands for. Without it there is no bar. */
function line(r, best = 0) {
  if (span === 'hard') return run(r);
  const me = r.me,
    day = span === 'day',
    off = day && r.total == null,
    gone = !day && !has(r),
    added = day && r.extra ? `With ${clock(r.extra)} added` : '',
    pts = some(r.points, 'point');
  const small = off
      ? 'Hasn’t played yet'
      : day
        ? added
          ? `${added}<br>${pts}`
          : `${r.perfect ? 'Perfect, ' : ''}${pts}`
        : gone
          ? me
            ? 'Your first points put you up here'
            : 'Nothing yet'
          : some(r.perfect, 'perfect board'),
    big = off ? '' : day ? clock(r.total) : num(r.points);
  return `<li class="${me ? 'me' : ''}"><button data-n="${esc(r.name)}" aria-label="${r.rank ? `${num(r.rank)}. ` : ''}${esc(r.name)}${me ? ', you' : ''}, ${off ? 'hasn’t played yet' : day ? `${clock(r.total)}${added ? `, with ${clock(r.extra)} added` : r.perfect ? ', perfect' : ''}, ${pts}` : `${pts}, ${some(r.perfect, 'perfect board')}`}"><span><i class="n ${r.rank > 999 ? 'far' : ''}">${r.rank ? num(r.rank) : ''}</i><img src="${headOf(me ? cards.wear : wears(r))}" alt="" loading="lazy" decoding="async"><span class="mid"><b>${esc(r.name)}</b>${best ? `<u${r.points ? ` style="--p:${r.points < best ? Math.round((r.points / best) * 100) : 110}%"` : ''}></u>` : ''}<small>${small}</small></span><em>${big}</em>${off || !day ? '<i></i>' : gold(r.perfect)}</span></button></li>`; // the <span>: what slides in is one piece and not four
}
// Nobody scrolls through a long list: a page has as many rows as fit. The first one has the best players and whoever is around you, the arrows lead to everybody else.
let page = 0,
  pages = 1;
const LEAST = 5,
  fits = () =>
    Math.max(LEAST, Math.min(10, Math.floor((innerHeight - (ui.land.matches ? 190 : 430)) / (near() ? 105 : 80)))); // 430: the tabs, what wins, the arrows and the slab. 105 and 80: a row with its line, see social.css
/** The rows of the page that is open: [top, how many players are between, those around you]. */
function cut(l, own, close) {
  let n = fits();
  if (l.length < n + 3) n += 2;
  /* no second page for one or two */ const i = l.indexOf(own),
    far = own?.rank && (i < 0 || i >= n),
    first = far ? Math.max(2, n - 3) : n,
    rest = l.filter(r => i >= 0 || r !== own);
  pages = 1 + Math.ceil(Math.max(0, rest.length - first) / n);
  page = Math.min(page, pages - 1);
  if (page) return [rest.slice(first + (page - 1) * n, first + page * n), 0, []];
  if (!far) return [l.slice(0, n), 0, i < 0 && own ? [own] : []];
  const by =
      i < 0
        ? [...close.filter(r => r.rank <= own.rank), own, ...close.filter(r => r.rank > own.rank)]
        : l.slice(i - 1, i + 2),
    top = l.slice(0, first).filter(r => !by.includes(r));
  return [top, by[0].rank - (top.at(-1)?.rank || 0) - 1, by];
}
const says = (n, t, extra = '', title = '') =>
  `<li class="says">${cat(n, 50, 0)}${title ? `<strong>${title}</strong>` : ''}<p>${t}</p>${extra}</li>`;
const PLUS = '<i class="plus">+40</i>',
  CLOCK =
    '<svg class="watch" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="15" fill="#ffbe14" stroke="#0f0d0e" stroke-width="4"/><path d="M20 13v10h7M14 3h12" fill="none" stroke="#0f0d0e" stroke-width="4"/></svg>',
  NEXT =
    '<svg class="next" viewBox="0 0 12 18" aria-hidden="true"><path d="M2 2l7 7-7 7" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
/** What wins on this list, in one line. */
const band = () => {
  const [a, b] = {
    best: ['Most points wins', 'Harder boards pay more.'],
    hard: ['Most boards on one life wins', 'Same number? The faster run goes first.'],
    day: ['Fastest time wins', `Same puzzle for all. A hint or mistake adds ${clock(HINT)}.`],
    all: ['Most points ever', 'This list never starts over.'],
  }[span];
  return `<li class="band"><button data-how>${span === 'day' ? CLOCK : span === 'hard' ? EYES : PLUS}<span><strong>${a}</strong><small>${b}</small></span>${NEXT}<span class="vh">How it counts</span></button></li>`;
};
let drawn = '';
/* the rows that are on the screen */ const rows = j => (drawn = listed(j));
function listed(j) {
  if (!j) return band();
  /* what wins is known before the list is here */ const l = [...j.rows],
    f = near(),
    day = span === 'day',
    alone = f && !l.some(r => !r.me);
  let own = l.find(r => r.me);
  if (!own && signedIn() && (j.me || f))
    own = {
      rank: null,
      perfect: 0,
      points: 0,
      boards: 0,
      ms: 0,
      ever: 0,
      total: null,
      ...j.me,
      name: E.S.me.name,
      me: true,
    };
  if (own && j.near?.length && l.includes(own)) l.splice(l.indexOf(own), 1); // further down than the list goes
  const full = f && !day && span !== 'hard' && !alone ? Math.max(1, ...l.map(r => r.points)) : 0,
    [top, gap, by] = alone ? [[], 0, own ? [own] : []] : cut(l, own, j.near || []),
    all = [...top, ...by];
  const wide = Math.max(
    1,
    ...all.map(
      r => (day ? (r.total == null ? '' : clock(r.total)) : num(span === 'hard' ? r.boards || 0 : r.points)).length,
    ),
  ); // the last column is as wide as its longest number, so every name has the same room
  const note = alone
      ? says(
          'box',
          'Send a friend your link. You’ll see each other’s points, week by week.',
          '',
          'It’s just you and me here',
        )
      : !l.length
        ? says(
            'yarn',
            people.young()
              ? 'Nobody is up here yet.'
              : day
                ? played() && !people.on()
                  ? 'Nobody yet. Sign up, and your next time shows here.'
                  : 'Nobody yet. Finish today’s puzzle and be the first.'
                : span === 'hard'
                  ? 'Nobody has cleared a board yet. Be the first.'
                  : 'Nobody is up here yet. Be the first.',
          )
        : '',
    put = l => l.map(r => line(r, full)).join('');
  return `${band()}<li class="set0" style="--nc:${wide}"></li>${note}${put(top)}${gap > 0 ? `<li class="between">${some(gap, 'player')} between</li>` : ''}${put(by)}${!alone && pages > 1 ? `<li class="pages"><button data-page="-1" aria-label="Page before" ${page ? '' : 'aria-disabled="true"'}>${NEXT}</button><span role="status">${page + 1} of ${pages}</span><button data-page="1" aria-label="Next page" ${page < pages - 1 ? '' : 'aria-disabled="true"'}>${NEXT}</button></li>` : ''}${f && !alone && span === 'best' ? `<li class="last"><button data-last>How last week ended${NEXT}</button></li>` : ''}`;
}

/* ---------- the screen ---------- */
const played = () => !!E.S.daily[E.dayKey()],
  level = () => [`Play level ${num(E.S.lvl + 1)}`, () => E.play(), 'go'];
/** The buttons: what helps you up on this list comes first. */
function acts(j) {
  const n = people.on() ? people.me().asks : 0;
  if (people.young()) return [['Play', () => home(0), 'go']];
  if (!people.on())
    return [
      [
        'Sign up or log in',
        () =>
          join(
            () => go('table'),
            () => go('table'),
          ),
        'go',
      ],
    ];
  const add = n ? [`${num(n)} asking`, () => go('asks')] : ['Add a friend', invite];
  if (near() && j && !j.rows.some(r => !r.me))
    return [n ? [add[0], add[1], 'go'] : ['Add a friend', invite, 'go'], [level()[0], level()[1]]];
  const b = brag(j),
    share = b
      ? [
          [
            'Share',
            () => {
              if (j?.ends && Date.now() > j.ends) {
                toast('That week is over, and a new one has begun.', 4000);
                return go('table');
              }
              b.card.send(b.text, b.to);
            },
          ],
        ]
      : [];
  if (span === 'hard') return [['Start a run', () => go('hardcore'), 'go'], ...share, add];
  if (span !== 'day')
    return [
      b && people.duels ? [`Level ${num(E.S.lvl + 1)}`, ...level().slice(1)] : level(),
      /* four need short words */ ...(people.duels ? [['1v1', () => go('rivals')]] : []),
      ...share,
      b && people.duels && !n ? ['Invite', invite] : add,
    ];
  const days = ['Past days', () => go('month')];
  if (!played()) return [['Play today’s', () => E.playDaily(), 'go'], days, add];
  const me = mine(j),
    them = near() && people.duels && me?.rank && around(j, me),
    r = them && (them.up || them.even || them.down);
  return [
    r ? [r.name.length < 9 ? `Race ${esc(r.name)}` : '1v1', () => go('rivals', r.name), 'go'] : level(),
    ...share,
    days,
  ];
}
/** Your place in words to share: only a good one, and it names nobody else. */
const place = j => {
  const me = mine(j),
    n = !j ? 0 : near() ? j.rows.filter(r => r.rank).length : j.of || 0;
  return me?.rank && !me.held && me.rank < n && (me.rank < 4 || me.rank <= n / 2)
    ? `${nth(me.rank)} of ${num(n)} ${near() ? 'friends' : 'players'}`
    : '';
};
let offered = null; // what Share sends from the list that is open
/** What there is to share from this list: { text, to, card }, or null. Points and runs only for whoever has a place, and never while Pepper is double-checking. The day is the one on the screen, also after midnight. */
function brag(j) {
  const me = mine(j),
    at = place(j),
    by = t => `${E.S.me.name ? `${E.S.me.name}, ` : ''}${t}`,
    make = (text, to, what) => {
      const is = text + ui.worn() + what.by;
      return offered?.is === is ? offered : (offered = { is, text, to, card: postcard(what) });
    };
  if (span === 'day') {
    const k = j?.day || E.dayKey(),
      d = E.S.daily[k];
    if (!d) return null;
    const r = dayRun(k, d),
      date = new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
      days = k === E.dayKey() ? E.streak() : 0,
      row = days > 1 ? `${some(days, 'day')} in a row` : '';
    return make(
      `PepperDoku daily, ${date}: ${clock(r.time)}${went(r)}. ${at || row ? `${at || row}. ` : ''}Can you beat it?`,
      `daily#${k}.${Math.floor(r.time / 1000)}`,
      {
        ink: 'sky',
        big: clock(r.time),
        title: at || (r.perfect ? 'Perfect paws' : row || 'Found them all'),
        by: by(`daily, ${date}`),
      },
    );
  }
  if (!me?.rank || me.held || !has(me)) return null;
  const also = at ? `, ${at}` : '';
  if (span === 'hard') {
    const run = `${some(me.boards, 'board')} on one life`;
    return make(
      `PepperDoku Hardcore this week: ${run} in ${clock(me.ms)}${also}. Can you get further?`,
      `hardcore#${me.boards}`,
      { ink: 'leaf', big: num(me.boards), title: at || run, by: by(`Hardcore, ${at ? run : clock(me.ms)}`) },
    );
  }
  const pts = some(me.points, 'point'),
    gold = me.perfect > 0 ? some(me.perfect, 'perfect board') : '',
    week = span === 'best';
  return make(
    `PepperDoku ${week ? 'this week' : 'so far'}: ${pts}${also || (gold && ` and ${gold}`)}. Can you catch me?`,
    'week',
    {
      ink: 'tomato',
      big: num(me.points),
      title: at || gold || 'Points',
      by: by(`${pts} ${week ? 'this week' : 'so far'}`),
    },
  );
}
/** The picture is drawn as soon as a finger is on Share, and never before. */
const arm = s => {
  const b = [...s.querySelectorAll(':scope>.acts button')].find(b => b.textContent === 'Share'),
    o = offered;
  if (b && b.parentNode.children.length === 3) b.parentNode.firstChild.style.minWidth = '40%';
  /* "1v1" is short, and still the main thing to do */ if (b)
    b.onpointerdown =
      o &&
      (() => {
        o.card.picture();
      });
};
/** when: 'best', 'day', 'hard' or 'all', for a button that promises one of them. */
VIEW.table = (when, side) => {
  if (side) once = side === 'friends';
  if (when && when !== span) {
    span = when;
    spot = page = 0;
  }
  const h = people.heard;
  if (
    h &&
    span === 'best' &&
    near() &&
    !kept.has(key()) &&
    h.of === E.S.acct.email &&
    h.day === E.dayKey() &&
    Date.now() < h.j.ends
  )
    kept.set(key(), h.j); // home has just asked for this list, for its poster
  const young = people.young(),
    out = !people.on() && !young && wants(),
    j = kept.get(key()),
    f = near() || out,
    [title, note] = standing(j);
  const all = out ? says('party', 'Only you and the friends you add, side by side. Sign up or log in first.') : rows(j),
    [set0, nc = ''] = /<li class="set0" (style="[^"]*")><\/li>/.exec(all) || [],
    list = set0 ? all.replace(set0, '') : all; // the width of the last column is there from the start: the names are fitted before wire()
  return {
    ink: INKS[span] || 'tomato',
    cls: `list-on ${f ? 'pals' : ''}`,
    title: esc(title),
    note: esc(note),
    back: () => home(5),
    body: `<div class="table">${young ? '' : `<div class="seg" role="group" aria-label="Who">${['Friends', 'Everyone'].map((t, i) => `<button data-side="${i}" aria-pressed="${!f === !!i}">${t}</button>`).join('')}</div>`}<div class="seg four" role="group" aria-label="When">${SPANS.map(([k, t]) => `<button data-span="${k}" aria-pressed="${span === k}">${t}</button>`).join('')}</div><ol tabindex="-1" ${nc}>${list}</ol></div>`,
    acts: acts(j),
    wire: s => {
      each(s, '[data-side]', e => {
        once = null;
        E.S.acct.side = e.dataset.side === '0' ? 'friends' : 'all';
        E.save();
        turn(s);
      });
      each(s, '[data-span]', e => {
        span = e.dataset.span;
        turn(s);
      });
      const ol = s.querySelector('ol');
      widths(ol);
      ol.onscroll = () => {
        spot = ol.scrollTop;
      };
      if (spot) ol.scrollTop = spot;
      wireRows(s);
      arm(s);
      const my = ++asked;
      if (!out)
        ui.after(() => {
          if (my === asked && here('table')) load(s);
        }); /* asking takes a moment, and the tap comes first */
    },
  };
};
/** The width of the last column goes from the list's first line to the list. */
const widths = ol => {
  const e = ol.querySelector('.set0');
  if (!e) return;
  ol.style.setProperty('--nc', e.style.getPropertyValue('--nc'));
  e.remove();
};
/** Another list on the same screen. In place, because go() would ignore the next tap for a moment, and somebody who looks around taps quickly. */
function turn(s) {
  feel('selection');
  if (spot) s.querySelector('ol').scrollTop = 0;
  spot = page = 0;
  const v = VIEW.table(),
    t = document.createElement('div');
  t.innerHTML = v.body;
  t.querySelectorAll('.seg button').forEach((b, i) =>
    s.querySelectorAll('.seg button')[i].setAttribute('aria-pressed', b.getAttribute('aria-pressed')),
  );
  s.style.setProperty('--ink', ui.INK(v.ink));
  ui.around(v.ink);
  s.classList.toggle('pals', /pals/.test(v.cls));
  const ol = s.querySelector('ol'),
    n = t.querySelector('ol');
  widths(n);
  ol.style.setProperty('--nc', n.style.getPropertyValue('--nc') || 1);
  ol.replaceChildren(...n.childNodes);
  s.querySelector('.slab b').innerHTML = v.title;
  s.querySelector('.slab i').innerHTML = v.note;
  ui.swap(s, v.acts);
  ui.refit(s, true);
  v.wire(s);
}
function wireRows(s) {
  s.querySelector('ol').onclick = e => {
    const b = e.target.closest('[data-n],[data-how],[data-last],[data-page]');
    if (!b) return;
    feel('light', 1);
    if (b.dataset.page) return leaf(s, b);
    if (b.dataset.n != null) who(b.dataset.n, () => go('table'));
    else if (b.dataset.last != null) lately(b);
    else go('how');
  };
}
/** The page before or after, with the finger still on the arrow. */
function leaf(s, b) {
  if (b.getAttribute('aria-disabled') === 'true') return;
  const ol = s.querySelector('ol'),
    d = b.dataset.page;
  page += +d;
  filling++;
  ol.innerHTML = rows(kept.get(key()));
  widths(ol);
  ol.scrollTop = 0;
  ol.querySelector(`[data-page="${d}"]`)?.focus({ preventScroll: true });
  ui.names(ol);
} // names last: it changes rows, and the two before it want to know where everything is
/** The words in the slab and the buttons, when what came in changes them. */
function dressed(s, j) {
  const [t, n] = standing(j),
    a = s.querySelector('.slab b'),
    b = s.querySelector('.slab i');
  ui.swap(s, acts(j));
  arm(s);
  if (a.textContent === t && b.textContent === n) return;
  a.textContent = t;
  b.textContent = n;
  ui.head(a);
  ui.roomy(s, true);
}
/** A new list over the one that is there: a few rows in every picture, from the top down, and only those that say something else. */
const same = e => e.outerHTML.replace(/ class="(down)?"/g, ''); // a button that was pressed keeps an empty class
let filling = 0;
async function fill(ol, j, live) {
  const was = drawn,
    my = ++filling,
    html = rows(j);
  if (html === was && ol.querySelector('[data-how]')) return;
  const t = document.createElement('div');
  t.className = 'table';
  t.innerHTML = `<ol>${html}</ol>`;
  const n = t.firstChild;
  widths(n);
  const w = n.style.getPropertyValue('--nc');
  if (w && ol.style.getPropertyValue('--nc') !== w) ol.style.setProperty('--nc', w);
  const l = [...n.children];
  let like = ol.querySelector('[data-n] b');
  if (like) ui.names(t, like);
  for (let i = 0, put = 0; i < l.length; i++) {
    const old = ol.children[i];
    if (old && same(old) === same(l[i])) continue;
    if (put === 2) {
      put = 0;
      await frames(1);
      if (!live() || my !== filling) return;
    }
    put++;
    if (old?.isConnected) old.replaceWith(l[i]);
    else ol.append(l[i]);
    if (!like && (like = l[i].querySelector('[data-n] b'))) {
      ui.names(l[i]);
      ui.names(t, like);
    }
  }
  while (ol.children.length > l.length) ol.lastChild.remove();
}
async function load(s) {
  const my = ++asked,
    k = key(),
    ol = s.querySelector('ol'),
    live = () => my === asked && here('table') && k === key();
  let came = false;
  const slow = kept.has(k)
    ? 0
    : setTimeout(async () => {
        await settled();
        if (live() && !came) ol.innerHTML = band() + says('curl', 'Waking Pepper up…');
      }, 250);
  if (people.on() && !people.known() && signedIn())
    settled()
      .then(() => people.pals())
      .catch(() => {}); // the link for "Add a friend", fetched ahead: phones only share right after a tap
  try {
    const j = await people.standings(span, near()).finally(() => {
      came = true;
      clearTimeout(slow);
    });
    if (!live()) return;
    await settled();
    if (!live()) return;
    kept.set(k, j);
    await fill(ol, j, live);
    await frames(1);
    if (live()) dressed(s, j);
  } catch (e) {
    await settled();
    if (!live()) return;
    const say = e.told ? esc(e.message) : 'The leaderboard needs a connection. Everything else works without one.';
    if (kept.has(k)) return toast(people.why(e), 4000);
    ol.innerHTML = says('box', say, '<button data-again>Try again</button>');
    s.querySelector('.slab i').textContent = 'Pepper couldn’t fetch the list.';
    each(s, '[data-again]', () => {
      ol.innerHTML = '';
      s.querySelector('.slab i').textContent = standing()[1];
      load(s);
    });
  }
}
E.on('hid', () => {
  kept.clear();
  people.heard = null;
});
E.on('people', () => {
  kept.forEach((_, k) => {
    if (!k.endsWith('|' + E.S.acct.email)) kept.delete(k);
  });
  settled().then(() => {
    if (here('table') && $('#sheet').hidden) {
      ui.swap($('#table'), acts(kept.get(key())));
      arm($('#table'));
    }
  });
});

/* ---------- how it counts ---------- */
VIEW.how = () => {
  if (span === 'hard') return hardly();
  const day = span === 'day',
    l = (a, b) => `<div class="line"><span>${a}</span><b>${b}</b></div>`,
    part = (ink, icon, t, b) =>
      `<section style="--c:var(--${ink})"><div>${icon}<h2>${t}</h2></div><p>${b}</p></section>`,
    me = people.on() && mine(kept.get(key())),
    three = (a, b, c) => `<div class="line three"><span>${a}</span><b>${b}</b><b>${c}</b></div>`;
  return {
    ink: 'paper',
    cls: 'sign counts',
    title: 'How it counts',
    note:
      !me?.rank || me.held
        ? 'The same for everybody.'
        : day
          ? `${clock(me.total)} and ${some(me.points, 'point')} for you today.`
          : `${some(me.points, 'point')} and ${some(me.perfect, 'perfect board')} for you ${span === 'best' ? 'this week' : 'so far'}.`,
    back: () => go('table'),
    acts: [['Got it', () => go('table')]],
    body: `<div class="list plain">${
      day
        ? part(
            'sky',
            CLOCK,
            'The fastest time wins',
            'Everybody gets the same puzzle. The clock keeps running when you leave, for 5 minutes at most. You need to be online the whole time.',
          ) +
          `<h2 class="part-h">What is added to your time</h2>${l('Each hint, each wrong guess', clock(HINT))}${l('Find Pepper', clock(FIND))}<h2 class="part-h">Points for this week</h2>${l('No wrong guess and no help', some(DAILY, 'point'))}${l('One wrong guess or hint', some(DAILY / 2, 'point'))}${l('More than that', 'none')}`
        : part(
            'marigold',
            PLUS,
            'Points set your place',
            'Higher levels give more points. With one mistake or hint you get half. With two, or with Find Pepper, you get none. Each level counts once.',
          ) +
          three('What a board pays', 'Perfect', 'One mistake') +
          STEPS.map(([a, n], i) =>
            three(
              STEPS[i + 1] ? `Levels ${num(a + 1)} to ${num(STEPS[i + 1][0])}` : `From level ${num(a + 1)}`,
              n,
              n / 2,
            ),
          ).join('') +
          three('The daily', DAILY, DAILY / 2) +
          three('Hard levels', 'double', 'double') +
          three('Big ones, 12 by 12', 'triple', 'triple') +
          part(
            'paper',
            gold(true, 'big'),
            'Gold paws are for perfect boards',
            'One for every board without a wrong guess or help. They bring Pepper’s titles.',
          )
    }<p class="fine">There are no made-up players on these lists. A score that looks odd waits until it has been checked.</p></div>`,
  };
};

/** The same for hardcore. */
function hardly() {
  const me = people.on() && mine(kept.get(key())),
    part = (ink, t, b) => `<section style="--c:var(--${ink})"><h2>${t}</h2><p>${b}</p></section>`;
  return {
    ink: 'paper',
    cls: 'sign counts',
    title: 'How it counts',
    note:
      me?.rank && !me.held
        ? `${some(me.boards, 'board')} in ${clock(me.ms)} for you this week.`
        : 'The same for everybody.',
    back: () => go('table'),
    acts: [['Got it', () => go('table')]],
    body: `<div class="list plain">${part('hardcore', 'Your best run of the week counts', 'Play as many as you like. Most boards wins, then the shorter time. One wrong guess ends a run.')}<h2 class="part-h">Every board is a bit harder</h2>${LADDER.map(([t, n]) => `<div class="line"><span>${t}</span><b>${n} by ${n}</b></div>`).join('')}${part('paper', 'Fair for everybody', 'Every run gets new boards, so nobody can learn them. I deal each one and check every guess myself.')}${part('paper', 'The clock', 'It runs while a board is open, also when you leave. Between two boards it stands still.')}<p class="fine">Each board pays 2 treats, like Endless. A run that looks odd waits until it has been checked.</p></div>`,
  };
}

/* ---------- how last week ended ---------- */
/** From the list: asks for it, and shows it. */
async function lately(b) {
  if (b.getAttribute('aria-disabled') === 'true') return;
  b.setAttribute('aria-disabled', 'true');
  try {
    const j = await people.standings('last', true),
      me = mine(j);
    if (!here('table')) return;
    if (!j.rows.some(has)) toast('Nobody had anything last week.', 3500);
    else go('over', { ...j, me });
  } catch (e) {
    feel('error', 1);
    toast(people.why(e), 4000);
  }
  if (b.isConnected) b.removeAttribute('aria-disabled');
}
const DAY = 864e5,
  dates = () => {
    const m = ((weekNow() - 1) * 7 - 3) * DAY,
      a = new Date(m),
      b = new Date(m + 6 * DAY),
      f = (d, o) => d.toLocaleDateString('en-US', { timeZone: 'UTC', ...o }),
      M = { month: 'long', day: 'numeric' };
    return `${f(a, M)} to ${a.getUTCMonth() === b.getUTCMonth() ? b.getUTCDate() : f(b, M)}`;
  };
VIEW.over = (j, back = () => go('table')) => {
  if (!j) {
    setTimeout(() => go('table'));
    return null;
  }
  seenOver();
  const me = j.me,
    top = j.rows.filter(r => r.rank && has(r)).slice(0, 3),
    up = me?.before != null ? me.points - me.before : 0,
    at = me?.rank && has(me) && !me.held ? nth(me.rank) : '',
    good = me?.rank < 4 && at,
    pts = !me?.held && me?.points ? some(me.points, 'point') : '';
  const step = (r, i) =>
    r
      ? `<div class="p${i}${r.me ? ' me' : ''}"><img src="${headOf(r.me ? cards.wear : wears(r))}" alt=""><div><b>${r.rank}</b><b class="nm">${r.me ? 'You' : esc(r.name)}</b><small aria-label="${some(r.points, 'point')}">${num(r.points)}</small></div></div>`
      : '';
  const text = `PepperDoku, ${dates()}: ${good ? `${good} among my friends, with ${pts}.` : pts ? `${pts} in a week with friends.` : 'a week with friends.'} Join us?`,
    card = postcard({
      ink: 'violet',
      big: good ? `${good}!` : 'Meow!',
      title: pts || 'What a week',
      by: `${E.S.me.name}, ${dates()}`,
    });
  return {
    ink: 'violet',
    cls: 'lastwk',
    title: at ? (me.rank === 1 ? 'You won!' : 'What a week') : 'Last week',
    note: me?.held
      ? 'Pepper is double-checking your score. Everybody starts at zero again.'
      : up > 0
        ? `You got ${some(up, 'more point')} than the week before.`
        : me?.points
          ? `${some(me.points, 'point')} and ${some(me.perfect, 'perfect board')} for you. Everybody starts at zero again.`
          : 'Everybody starts at zero again.',
    back,
    body: `<div class="fit"><span>${at ? `${at}!` : 'Ta-da'}</span></div><p class="when">${dates()}, friends</p><div class="podium">${step(top[1], 2)}${step(top[0], 1)}${step(top[2], 3)}</div>`,
    acts: [
      ['Start the new week', () => E.play(), 'go'],
      ...(me?.held ? [] : [['Share', () => card.send(text, 'week')]]),
    ],
    wire: s => {
      if (!me?.held) card.ahead(s.querySelector('.acts button:last-child'));
    },
  };
};
