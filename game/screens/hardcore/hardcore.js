// Hardcore: how far does one life go? The page before a run, what comes between two boards, and how it ended.
// The server deals the boards, keeps the clock and checks every guess (site/server/hardcore.js). The board itself is board-view.js in mode 'h'.
// Without an account the same run is played on this device only, and isn't on the list.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { byRun, step } from '../../rules/hardcore-ladder.js';
import { colOf, solve } from '../../rules/board-logic.js';
import { earned, offer, prelay, risk, signed } from '../../board/board-view.js';
import { wireTreats } from '../../parts/treat-row.js';
import { clock } from '../../rules/points.js';
import { postcard } from '../../parts/share-picture.js';
import { nth } from '../../rules/ranks.js';
import { LOOKS, choosePrints, patchesOf, printed } from '../../board/board-look.js';
import * as ui from '../../ui/screens.js';
const { VIEW, HIGH, INK, cat, cheer, closeSheet, end, esc, go, headOf, home, row, sheet, some, toast } = ui;

const now = () => performance.now(),
  here = id => ui.cur.id === id,
  H = () => E.S.hard,
  MODES = 2; // MODES: the poster it lives on
/** Whole seconds that have passed, like the clock on the board: rounded, a run was a second longer between two boards than on them. */
export const span = clock;
const listed = () => people.on() && !people.young() && !!E.S.me.name;
const until = ends => {
  const d = new Date(ends - 1);
  return `${d.toLocaleDateString('en-US', { weekday: 'long' })}, ${new Date(ends).getHours() || new Date(ends).getMinutes() ? new Date(ends).toLocaleTimeString('en-US', { hour: 'numeric' }) : 'midnight'}`;
};

/* ---------- who deals: the server, or this device for whoever has no account ---------- */
const net = {
  look: () => people.race('hard'),
  go: anew => people.race('hardgo', { anew }),
  guess: g => people.race('hardguess', g),
};
const WEEK = 6048e5,
  START = 3456e5,
  week = () => Math.floor((Date.now() - START) / WEEK); // weeks end when the server's do, on Monday at midnight in London
const alone = {
  board: null,
  deal: k => E.quilt({ ...step(k), seed: 'hard' + Math.random() }),
  view(more) {
    const h = H(),
      r = h.run,
      w = h.week.no === week() ? h.week : null;
    return {
      week: w?.boards ? w : null,
      ever: h.ever.boards ? h.ever : null,
      ends: (week() + 1) * WEEK + START,
      run: r.id
        ? {
            id: r.id,
            boards: r.boards,
            ms: r.ms,
            n: step(r.boards).n,
            ...(r.r && { r: r.r, left: r.start - Date.now(), have: r.trail.length, trail: r.trail }),
          }
        : null,
      ...more,
    };
  },
  tidy() {
    if (H().run.id && H().run.no !== week()) H().run = {};
  },
  async look() {
    this.tidy();
    return this.view();
  },
  async go(anew) {
    this.tidy();
    const h = H();
    if (anew || !h.run.id) h.run = { id: 'own' + Date.now().toString(36), no: week(), boards: 0, ms: 0, trail: [] };
    const r = h.run;
    if (!r.r) {
      const b = await (this.board?.k === r.boards ? this.board.p : this.deal(r.boards));
      this.board = null;
      if (H().run !== r) return this.view();
      Object.assign(r, { r: b.r, start: Date.now() + 100, trail: [] });
    }
    E.save();
    return this.view();
  },
  async guess({ run, at, from, moves }) {
    this.tidy();
    const h = H(),
      r = h.run;
    if (r.id !== run || r.boards !== at || !r.r) return this.view();
    const { n } = step(at),
      s = solve(n, r.r);
    for (const [ms, i] of moves.slice(r.trail.length - from)) {
      const hit = colOf(s, (i / n) | 0) === i % n;
      r.trail.push([ms, i, hit]);
      if (!hit) {
        h.run = {};
        E.save();
        return this.view();
      }
    }
    if (r.trail.length === n) {
      Object.assign(r, { boards: r.boards + 1, ms: r.ms + r.trail.at(-1)[0], r: '', trail: [] });
      const is = { boards: r.boards, ms: r.ms };
      if (h.week.no !== week() || byRun(is, h.week) < 0) h.week = { ...is, no: week() };
      if (!h.ever.boards || byRun(is, h.ever) < 0) h.ever = is;
      this.board = { k: r.boards, p: this.deal(r.boards) };
      this.board.p.catch(() => {
        this.board = null;
      });
    }
    E.save();
    return this.view();
  },
};
const dealer = () => (listed() ? net : alone);

/* ---------- what is known, and the guesses on their way ---------- */
let V = null,
  X = null,
  whose = ''; // V: the last answer. X: the board that is being played, { id, k, sum }
const take = v => {
    V = v;
    whose = E.S.acct.email;
    const h = H(),
      best = v.ever?.boards || 0,
      wait = !!v.run;
    if (h.best !== best || h.wait !== wait) {
      h.best = best;
      h.wait = wait;
      E.save();
    }
    return v;
  },
  known = () => (V && whose === E.S.acct.email ? V : null);
let sending = null,
  again = 0,
  tries = 0;
/** The board on this screen isn't the one that counts any more, for example after playing on another device: back to the page before a run, which shows how it stands. */
const astray = text => {
  H().sent = {};
  E.save();
  if (!X || !here('play') || E.G?.mode !== 'h' || E.over) return;
  X = null;
  E.quit();
  toast(text, 5000);
  go('hardcore');
};
/** Brings the guesses to whoever deals. They wait in the save until they have arrived, also when the page is closed meanwhile. */
const flush = () =>
  (sending ??= (async () => {
    clearTimeout(again);
    for (let s; (s = H().sent).id && s.moves.length > s.have;) {
      const all = s.moves.length,
        v = await (s.own ? alone : net).guess({ run: s.id, at: s.k, from: s.have, moves: s.moves.slice(s.have) });
      if (H().sent !== s) return;
      take(v);
      tries = 0;
      const r = v.run;
      if (
        r?.id === s.id &&
        r.boards === s.k &&
        r.trail?.length === all &&
        r.trail.every((m, i) => m[1] === s.moves[i][1])
      ) {
        s.have = all;
        E.save();
      } // word for word what was found here
      else return astray('You played on somewhere else. This is how it stands.'); // or this board is done, and then the screen knows it too
    }
  })()
    .catch(e => {
      if (e.status === 400 || e.status === 404) return astray('Pepper lost count. The board is as she knows it.');
      if (e.status === 401) {
        H().sent = {};
        E.save();
      } else
        again = setTimeout(
          () => {
            flush().catch(() => {});
          },
          Math.min(20000, 1500 * 2 ** tries++),
        );
      throw e;
    })
    .finally(() => {
      sending = null;
    }));
addEventListener('online', () => {
  if (H().sent.id) flush().catch(() => {});
});
E.on('risk', ([ms, i]) => {
  const s = H().sent;
  if (!X || s.id !== X.id || s.k !== X.k) return;
  s.moves.push([Math.max(ms, s.moves.at(-1)?.[0] || 0), i]);
  E.save();
  flush().catch(() => {});
});
/** The run goes on, or a new one begins. on: only on with the one that was waiting. */
let busy = false;
async function begin(anew, on) {
  if (busy) return;
  busy = true;
  audio.unlock?.();
  const slow = setTimeout(() => toast('One moment…', 0), 400);
  try {
    await flush();
    const t = dealer();
    if (on && !take(await t.look()).run) {
      toast('That run has ended.', 4000);
      return void go('hardcore');
    }
    const v = take(await t.go(!!anew)),
      r = v.run;
    if (!r?.r) return void go('hardcore');
    X = { id: r.id, k: r.boards, sum: r.ms };
    H().sent = {
      id: r.id,
      k: r.boards,
      have: r.have,
      moves: r.trail.map(m => [m[0], m[1]]),
      ...(t === alone && { own: true }),
    };
    risk.sum = r.ms;
    if (!E.brave({ id: `${r.id}.${r.boards}`, n: r.n, r: r.r, zero: now() + r.left, trail: r.trail })) {
      X = null;
      return void go('hardcore');
    }
    audio.play('star', { step: 1 });
    ui.feel('success');
  } catch (e) {
    clearTimeout(slow);
    toast(people.why(e), 4500);
  } finally {
    clearTimeout(slow);
    if (ui.$('#toast').textContent === 'One moment…') toast('');
    busy = false;
  }
}
/** The board after k cleared ones, laid out while this page lies still: its squares and the words around it. How it is sewn is only known once its clock runs, and that is quickly put on. */
let soon = 0;
const ready = (id, ms, k) => {
  clearTimeout(soon);
  soon = setTimeout(() => {
    if (!here(id) || E.G || busy) return;
    const at = k ?? known()?.run?.boards ?? 0,
      { n } = step(at);
    prelay(
      { n, r: [...'abcdefghijkl'.slice(0, n)].map(c => c.repeat(n)).join('') },
      'h',
      `next.${at}`,
      () => 'k',
      () => here(id) && !E.G && !busy,
      () => ui.$('#play').classList.add('hc'),
    );
  }, ms);
};
const list = () => go('table', 'hard'),
  out = () => {
    if (E.G) E.quit();
    X = null;
  };

/* ---------- the page before a run ---------- */
const EYES =
  '<svg viewBox="0 0 34 34" aria-hidden="true"><path fill="#0f0d0e" d="M3 32V12L5 1l8 7h8l8-7 2 11v20z"/><path fill="#dcec3a" d="M11 12a4.4 5 0 1 0 .01 0zM23 12a4.4 5 0 1 0 .01 0z"/><path d="M11 13v8M23 13v8" stroke="#0f0d0e" stroke-width="2.8"/></svg>';
const RULES = [
  [EYES, 'One wrong guess ends it', 'No time limit. Think as long as you like.'],
  [
    '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M11 12a6.4 6.4 0 1 1 8 6.2V22M19 26v4" fill="none" stroke="#0f0d0e" stroke-width="5"/><path d="M4 31L31 4" stroke="#fff" stroke-width="5"/></svg>',
    'No help at all',
    'No hints, no Find Pepper, no automatic crosses.',
  ],
  [
    '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M4 18l9 9L30 7" fill="none" stroke="#0f0d0e" stroke-width="6.5"/></svg>',
    'You never have to guess',
    'Every board can be solved by thinking.',
  ],
];
const best = v =>
  v?.week
    ? `Your best this week: ${some(v.week.boards, 'board')} in ${span(v.week.ms)}.`
    : v?.ever
      ? `Your best ever: ${some(v.ever.boards, 'board')} in ${span(v.ever.ms)}.`
      : 'Every board is a bit harder than the last.';
let lost = ''; // why it can't be looked up
function words() {
  const v = known(),
    r = v?.run;
  if (lost) return ['Hardcore', lost];
  if (!v) return ['Hardcore', 'One moment…'];
  if (!r) return ['Hardcore', `How many boards can you clear?\n${best(v)}`];
  return r.r
    ? [`Board ${r.boards + 1} is open`, `Its clock is running. ${r.have ? `${r.have} of ${r.n} found.` : ''}`]
    : [
        'Your run waits',
        `${some(r.boards, 'board')} in ${span(r.ms)}. Board ${r.boards + 1} is ${r.n} by ${r.n}.\nThe clock stands still, until ${until(v.ends)}.`,
      ];
}
const anew = () => {
  const r = known()?.run;
  if (!r?.boards) return begin(true);
  sheet(
    `<h2 class="ask2">Start over?</h2><p>This run ends with ${some(r.boards, 'board')}. ${listed() ? 'It stays on the leaderboard.' : 'Your best stays.'}</p>${row('y', 'Start a new run')}${row('n', 'Keep this one', '', 'go')}`,
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        begin(true);
      },
    },
  );
};
const acts = () => {
  const r = known()?.run,
    b = people.api && !people.young() ? [['Leaderboard', list]] : [];
  return lost
    ? [['Try again', () => load(), 'go'], ...b]
    : r
      ? [['Carry on', () => begin(false, true), 'go'], ['New run', anew], ...b]
      : [['Start', () => begin(), 'go'], ...b];
};
VIEW.hardcore = () => {
  out();
  lost = '';
  const [title, note] = words();
  return {
    ink: 'hardcore',
    cls: 'sign hcp',
    title,
    note: esc(note),
    back: () => home(MODES),
    acts:
      ((shown = acts()
        .map(b => b[0])
        .join()),
      acts()),
    body: `<div class="list"><div class="acchead" style="--c:var(--hardcore)"><span class="fit"><span>One life</span></span>${cat('sit', 104, -20)}</div>${RULES.map(([i, a, b]) => `<div class="rule">${i}<span><b>${a}</b><small>${b}</small></span></div>`).join('')}</div>`,
    wire: () => {
      load();
      ready('hardcore', 1100);
    },
  };
};
let shown = ''; // the buttons that are on the page
function dressed() {
  const s = ui.$('#hardcore'),
    [t, n] = words();
  if (!here('hardcore')) return;
  s.querySelector('.slab b').textContent = t;
  s.querySelector('.slab i').textContent = n;
  ui.head(s.querySelector('.slab b'));
  const l = acts(),
    is = l.map(b => b[0]).join();
  if (is !== shown) {
    shown = is;
    ui.swap(s, l);
  }
  ui.roomy(s);
}
async function load() {
  try {
    await flush();
    take(await dealer().look());
    lost = '';
  } catch (e) {
    if (known() && !e.no) lost = '';
    else lost = e.told ? e.message : 'Hardcore needs a connection, because I deal every board myself.';
  }
  dressed();
}
E.on('people', () => {
  if (here('hardcore') && whose !== E.S.acct.email) load();
});

/** How far a run came, to share: the number and the time, never a board. best: whether it is the best of this week. */
function far(k, best) {
  best &&= k > 1;
  let card = null;
  const picture = () =>
    (card ??= postcard({
      ink: 'leaf',
      big: String(k),
      title: `${k === 1 ? 'Board' : 'Boards'} on one life`,
      by: signed(best ? 'my best Hardcore run this week' : 'Hardcore'),
    }));
  return {
    picture,
    send: ms =>
      picture().send(
        `PepperDoku Hardcore: ${some(k, 'board')} on one life in ${span(ms)}${best ? ', my best this week' : ''}. Can you get further?`,
        `hardcore#${k}`,
      ),
  };
}

/* ---------- a cleared board ---------- */
const DOWN = [
  '',
  'One down',
  'Two down',
  'Three down',
  'Four down',
  'Five down',
  'Six down',
  'Seven down',
  'Eight down',
  'Nine down',
  'Ten down',
];
risk.safe = () => {
  if (!X) return out();
  const k = X.k + 1;
  let sum = X.sum + E.elapsed();
  const was = known()?.week,
    n = step(k).n,
    first = k > 1 && (!was || k > was.boards || (k === was.boards && sum < was.ms + 1000));
  out();
  const paid = E.prize('hardcore'),
    run = !people.young() && far(k, first),
    so = () => (first ? `Your best this week: ${span(sum)}` : `${span(sum)} so far`);
  const s = end({
    ink: 'hardcore',
    art: cheer(),
    numb: HIGH,
    big: k,
    word: DOWN[k] || `${k} down`,
    note: `Board ${k + 1} is ${n} by ${n}. The clock stands still until you start it.`,
    main: 'Keep going',
    go: () => begin(false, true),
    back: () => go('hardcore'),
    tabs: run
      ? [
          ['Share', () => run.send(sum)],
          ['Rest', () => go('hardcore')],
        ]
      : [['Rest here', () => go('hardcore')]],
    extra: `${earned(paid)}<div class="extras"><span data-sum>${so()}</span></div>`,
  });
  wireTreats(s, ['Keep going', () => begin(false, true)]);
  if (run) {
    offer(s, run.picture);
    s.querySelector('.acts .go').style.minWidth = '58%';
  } // under the middle, also while it is pressed: a quick tap where Start was must carry on, not share
  ready('end', 2800, k);
  flush().then(
    () => {
      const r = known()?.run,
        e = here('end') && ui.$('#end [data-sum]');
      if (r?.boards === k) {
        sum = r.ms;
        if (e) e.textContent = so();
      }
    },
    () => {},
  ); // the server's clock counts, and it may have heard of the last guess a little later
};

/* ---------- the end of a run ---------- */
/** The board as it was: what was found, the guess, and where she really was. */
function picture({ n, r, found, guess, home }) {
  const k = LOOKS.some(l => l[0] === E.S.set.look) ? E.S.set.look : 'q',
    prints = E.S.plain !== true,
    p = patchesOf(r),
    a = printed(n, p, k, choosePrints(n, p, k), prints),
    at = i => `style="left:${((i % n) / n) * 100}%;top:${(((i / n) | 0) / n) * 100}%"`,
    name = i => `row ${((i / n) | 0) + 1}, column ${(i % n) + 1}`;
  return `<div class="was" role="img" aria-label="Your guess: ${name(guess)}. She was in ${name(home)}." style="--n:${n}"><svg viewBox="${a.box}" aria-hidden="true">${a.art.replace(/(id="|url\(#)t/g, '$1wt')}${a.lines}</svg>${found
    .filter(i => i !== home)
    .map(i => `<i ${at(i)}><img src="${headOf()}" alt=""></i>`)
    .join('')}<i class="home" ${at(home)}><img src="${headOf()}" alt=""></i><i class="guess" ${at(guess)}></i></div>`;
}
risk.fallen = () => {
  const g = E.G;
  if (!X || !g) return out();
  const { n, r, s } = g,
    guess = [...g.bad].findIndex(Boolean),
    { at, text } = E.clash(guess),
    all = [...Array(n).keys()].map(y => y * n + colOf(s, y)),
    home = at >= 0 ? at : all.find(i => r[i] === r[guess]),
    found = all.filter(i => g.st[i] === 2);
  const d = {
    k: X.k,
    ms: X.sum,
    was: known()?.week,
    n,
    r,
    found,
    guess,
    home,
    why: !text ? 'She was in the same color, on the violet square.' : text,
  };
  out();
  go('fallen', d);
};
const isBest = d => !d.was || byRun(d, { ...d.was }) <= 0,
  result = d => {
    const w = d.was;
    return !d.k
      ? w
        ? `Your best this week is ${some(w.boards, 'board')} in ${span(w.ms)}.`
        : 'The next run starts with a small board again.'
      : isBest(d)
        ? 'Your best this week.'
        : `Your best this week is still ${some(w.boards, 'board')} in ${span(w.ms)}.`;
  };
VIEW.fallen = d => {
  if (!d) {
    setTimeout(() => go('hardcore'));
    return null;
  }
  d.boards = d.k;
  audio.play('lose');
  const ask = people.api && !people.on() && !people.young(),
    run = d.k > 0 && !people.young() && far(d.k, isBest(d)); // nothing cleared is nothing to show off
  return {
    ink: 'k',
    cls: 'fell',
    title: 'The run is over',
    note: esc(d.why),
    back: () => home(MODES),
    acts: [
      ['Start again', () => begin(true), 'go'],
      ...(run ? [['Share', () => run.send(d.ms)]] : []),
      ...(ask
        ? [
            [
              'Sign up',
              () =>
                ui.need('signin').then(m =>
                  m?.join(
                    () => go('hardcore'),
                    () => go('hardcore'),
                  ),
                ),
            ],
          ]
        : people.api && !people.young()
          ? [['Leaderboard', list]]
          : []),
      ...(run ? [] : [['Home', () => home(MODES)]]),
    ], // the corner leads home, too
    body: `<div class="sum"><b class="k">${d.k}</b><div><b>${d.k === 1 ? 'board' : 'boards'}${d.k ? ` in ${span(d.ms)}` : ' cleared'}</b><p role="status">${result(d)}${ask && d.k ? ' Sign up to be on the leaderboard.' : ''}</p></div></div><p class="keys"><span><i class="guess"></i>Your guess</span><span><i class="home"></i>She was here</span></p><div class="seat">${picture(d)}</div>`,
    wire: async s => {
      if (run)
        s.querySelector('.acts button:nth-child(2)').onpointerdown = () => {
          run.picture().picture();
        };
      if (!d.k || !listed() || !(people.me().pals > 0)) return;
      try {
        await flush();
        const { rows } = await people.standings('hard', true),
          l = rows.filter(r => r.rank),
          me = l.find(r => r.me);
        if (here('fallen') && me && l.length > 1)
          s.querySelector('[role=status]').textContent =
            `${result(d)} ${me.rank === 1 ? 'You lead your friends.' : `${nth(me.rank)} among your friends.`}`;
      } catch {}
    },
  };
};
risk.leave = () => {
  out();
  home(MODES);
};
E.on('adopt', () => {
  X = null;
  V = null;
});
E.on('quit', () => {
  if (!busy) X = null;
});
