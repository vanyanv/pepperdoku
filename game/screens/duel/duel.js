// 1v1: who is awake, what kind of board, the countdown, the two lanes above the board, and what comes after.
// The server keeps the race (site/server/races.js). This page asks it about once a second how things stand, brings along what was guessed,
// and shows what comes back. The board itself is board-view.js in mode 'v'. A race against Pepper (practice-race.js) looks the same from here.
// A friend who is asleep is raced in two halves (site/server/runs.js): 'run' is the first one, alone, and 'turn' is the friend's, against that run.
import { E } from '../../state/game.js';
import { cards } from '../../state/collection/collection.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { LOOKS, choosePrints, patchesOf, printed } from '../../board/board-look.js';
import { duel, earned, offer, signed, styles } from '../../board/board-view.js';
import { wireTreats } from '../../parts/treat-row.js';
import { clock } from '../../rules/points.js';
import { GROWS, inWords, stuckFor } from '../../rules/modes.js';
import { postcard } from '../../parts/share-picture.js';
import { BOTS, practice } from './practice-race.js';
import { night, onNight } from '../../ui/night-mode.js';
import * as ui from '../../ui/screens.js';
const {
  $,
  VIEW,
  INK,
  FISH,
  calm,
  cat,
  cheer,
  closeSheet,
  each,
  end,
  esc,
  go,
  headOf,
  HIGH,
  home,
  pep,
  poseOf,
  row,
  sheet,
  some,
  still,
  toast,
} = ui;

const now = () => performance.now(),
  here = id => ui.cur.id === id,
  WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'],
  HARD = { 2: 'Easy', 3: 'Medium', 4: 'Hard' };
const secs = ms => clock(Math.max(0, Math.round(ms / 1000)) * 1000);
const net = {
  raceask: b => people.race('raceask', b),
  race: b => people.race('race', b),
  raceleave: b => people.race('raceleave', b),
  raceanswer: b => people.race('raceanswer', b),
  runleave: b => people.race('runleave', b),
  runtake: b => people.race('runtake', b),
};
/** How long a run still waits. */
const togo = ms => {
  const h = Math.max(1, Math.ceil(ms / 36e5));
  return `${h > 24 ? some(Math.ceil(h / 24), 'day') : some(h, 'hour')} to go`;
};
const online = () => people.on() && !people.young() && !!E.S.me.name,
  wearOf = t => t?.wear || 'none',
  mine = () => ui.worn(),
  vs = t => (mine() === wearOf(t) ? 'cobalt' : 'leaf');

/* ---------- who is up ---------- */
let list = null,
  called = 0,
  held = 0,
  heard = 0,
  lastTouch = now(),
  asking = '',
  shown = ''; // list: the last answer. asking: the ask that is on the screen
addEventListener(
  'pointerdown',
  () => {
    lastTouch = now();
  },
  { capture: true, passive: true },
);
const LOOK = { rivals: 4000, versus: 4000, end: 4000, open: 0, haul: 0 },
  SLOW = 10000; // everywhere else SLOW, so an invite is there within ten seconds: whoever looks at their cards is awake too. Never while a pack is opened
/** How long until the next look on this screen, or 0 for never. A level or an endless board can wait for a race, because it stops and is kept. A daily and a rush can't. */
const every = () =>
  here('play')
    ? E.G && !E.R && /^[je]$/.test(E.G.mode) && !E.G.won && !E.G.lost && E.S.lvl > 2
      ? SLOW
      : 0
    : (LOOK[ui.cur.id] ?? SLOW);
/** Somebody this player has asked may say yes at any moment, so then it looks as well. */
const hoping = () => people.me().pals > 0 || !!people.known()?.sent.length;
/** Asks who is awake, and with that says "I'm awake". Not where a race can't start, and not for a game that lies open unused. */
async function look(soon) {
  clearTimeout(called);
  if (!X && online() && !document.hidden && every() && now() - lastTouch < 3e5 && (soon || here('rivals') || hoping()))
    try {
      const l = await people.race('rivals');
      if (X) return;
      list = l;
      people.races = { of: E.S.acct.email, list: l.friends };
      E.emit('races');
      heard = now();
      const up = l.friends.find(f => f.awake),
        was = people.awake;
      people.awake = up?.name || '';
      if (waiting() | (was !== people.awake)) ui.posters();
      if (l.on) return void begin(net, await net.race({ race: l.on }));
      if (here('rivals')) fill();
      if (here('versus') && front?.run === 'run' && $('#sheet').hidden && !sending) {
        const f = l.friends.find(f => f.id === front.them.id);
        if (f?.awake) {
          toast(`${f.name} just woke up.`, 3500);
          ready(f);
        }
      }
      met(l);
      ask(l.ask);
      if (!l.ask) invite(l);
    } catch (e) {
      if (here('rivals') && !list) {
        note(e.told ? esc(e.message) : 'Your friends need a connection. Pepper is here for practice.');
      }
    }
  clearTimeout(called);
  called = setTimeout(look, asking ? 3000 : list?.friends.some(f => f.racing) ? 5000 : every() || SLOW);
}
/** What the poster on the home screen says of runs: how mine ended, or that somebody has left one for me. */
function waiting() {
  const n = list.news?.[0],
    f = list.friends.find(f => f.theirs),
    was = JSON.stringify(people.run),
    prize = n?.won === 'me' && (cards.today || 0) < 60;
  people.run = n
    ? {
        big: n.won === 'me' ? (prize ? '+5' : 'Won') : '1v1',
        note:
          n.won === 'me'
            ? `${n.name} couldn’t beat your ${secs(n.me)}.${prize ? ' 5 treats are yours.' : ''}`
            : `${n.name} beat your run, ${secs(n.them)} to ${secs(n.me)}.`,
      }
    : f
      ? { big: '1v1', note: `${f.name} left you a race. ${togo(f.theirs.left)}.` }
      : null;
  return was !== JSON.stringify(people.run);
}
/** How my runs ended, told in the friend's own row. A win is paid when it is told, once. */
const told = new Map();
let telling = false;
async function tell() {
  if (telling || !list?.news?.length) return;
  telling = true;
  const l = list;
  try {
    while (l.news.length) {
      const n = l.news[0],
        first = (await people.race('runtold', { race: n.race })).new;
      l.news.shift();
      if (!first) continue;
      const paid = n.won === 'me' ? E.prize() : 0;
      told.set(
        n.id,
        n.won === 'me'
          ? `Your ${secs(n.me)} won.${paid ? ` +${some(paid, 'treat')}.` : ''}`
          : `Beat your run, ${secs(n.them)} to ${secs(n.me)}.`,
      );
      if (paid) {
        audio.play('win');
        ui.feel('success');
      }
    }
  } catch {
    telling = false;
    return;
  } // the next look tries again
  telling = false;
  waiting();
  ui.posters();
  if (here('rivals')) fill();
}
/** A friend has raced while this player looked asleep: that asks as well, once for each run, and never over a board. The list keeps it for later. */
const MET = 'pepperdoku-runs',
  old = () => {
    try {
      return JSON.parse(localStorage.getItem(MET)) || [];
    } catch {
      return [];
    }
  };
let racing = '';
function invite(l) {
  const r = l.friends.find(f => f.racing);
  if (!r) racing = '';
  else if (racing !== r.id && !here('play') && !here('versus')) {
    racing = r.id;
    if (!here('rivals')) toast(`${r.name} is racing a board for you. You’re next.`, 5000);
  }
  if (here('play') || here('versus') || !every() || !$('#sheet').hidden) return;
  const f = l.friends.find(f => f.theirs && !old().includes(f.theirs.race));
  if (!f) return;
  try {
    localStorage.setItem(MET, JSON.stringify([...old(), f.theirs.race].slice(-30)));
  } catch {
    return;
  } // it can't be kept: then the list has to do, instead of asking for ever
  sheet(
    `<h2 class="ask2 runask">${esc(f.name)} raced you</h2><p>One board, ${f.theirs.n} by ${f.theirs.n}, ${HARD[f.theirs.tier]}. Beat their time. ${togo(f.theirs.left)}.</p>${row('n', 'Later')}${row('y', 'Race', '', 'go')}`,
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        ready(f, 'turn');
      },
    },
    { ink: 'leaf' },
  );
  $('#sheet .out').innerHTML = `<div class="duo">${pep(wearOf(f))}</div>`;
  audio.play('meow');
  ui.feel('success');
}
/** Tells about somebody who has said yes since the list was read. Never over a board: then it waits. */
function met(l) {
  const old = people.known();
  if (!old || here('play') || l.friends.length <= people.me().pals) return;
  const f = l.friends.find(f => old.sent.includes(f.name));
  people.pals().then(
    () => {
      if (f) toast(`You and ${f.name} are friends now.`, 4500);
    },
    () => {},
  );
}
export const watch = () => {
  look();
  ui.onShow((id, was) => {
    if ((LOOK[id] || /^(home|table|who|play)$/.test(id)) && !X) {
      clearTimeout(called);
      called = setTimeout(look, id === 'rivals' ? 0 : 1500);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) X ? beat() : look();
  });
};
/** A friend wants to race: over whatever is on the screen, but never over another question. */
function ask(a) {
  if (!a) {
    if (asking && !$('#sheet').hidden && $('#panel .duelask')) {
      closeSheet();
      toast(`${shown} has stopped asking.`);
    }
    asking = '';
    return;
  }
  if (asking === a.race || !$('#sheet').hidden || (here('play') && !every())) return;
  if (here('play') && now() - lastTouch < 1200) {
    clearTimeout(held);
    held = setTimeout(() => {
      if (!X && now() - heard < 9000) ask(a);
    }, 400);
    return;
  }
  /* not under a finger that is busy on the board */ asking = a.race;
  shown = a.them.name;
  const n = esc(a.them.name),
    id = a.race,
    no = calmly => {
      asking = '';
      closeSheet();
      net.raceanswer({ race: id, yes: false }).catch(() => {});
      if (calmly)
        people.race('calm', { on: true }).then(
          () => toast('No 1v1s today. You can change that under 1v1.', 4000),
          () => {},
        );
    };
  sheet(
    `<h2 class="ask2 duelask">${n} wants a 1v1</h2><p>Best of three, ${a.n} by ${a.n}, ${HARD[a.tier]}. You keep your own board style.</p>${row('n', 'Not now')}${row('m', 'No 1v1s today')}${row('y', 'Race', '', 'go')}`,
    {
      n: () => no(),
      m: () => no(true),
      y: async () => {
        asking = '';
        closeSheet();
        try {
          begin(net, await net.raceanswer({ race: id, yes: true }));
        } catch (e) {
          toast(people.why(e), 4000);
        }
      },
    },
    { ink: 'leaf', shut: () => no() },
  );
  $('#sheet .out').innerHTML = `<div class="duo">${pep(wearOf(a.them))}</div>`;
  audio.play('meow');
  ui.feel('success');
}
const record = f =>
  f.won || f.lost
    ? f.won === f.lost
      ? ` ${f.won} all.`
      : f.won > f.lost
        ? ` You lead ${f.won} to ${f.lost}.`
        : ` They lead ${f.lost} to ${f.won}.`
    : ' Your first 1v1.';
const everyone = () => [
  ...(online() && list ? [...list.friends].sort((a, b) => b.awake - a.awake) : []),
  ...BOTS.map(b => ({ ...b, awake: true, bot: true })),
];
const says = f =>
  told.get(f.id) ||
  (f.theirs
    ? `Left you a race. ${togo(f.theirs.left)}.`
    : f.racing
      ? 'Racing now. You’re next.'
      : f.awake
        ? record(f).trim()
        : f.mine
          ? `Your run waits. ${togo(f.mine)}.`
          : `Asleep.${record(f)}`);
const can = f => f.theirs || (!f.racing && (f.awake || !f.mine)),
  top = f => !f.bot && (f.awake || f.theirs || f.racing || told.has(f.id));
const one = f =>
  `<button class="line ${top(f) || f.bot ? 'up' : 'off'}${f.bot ? ' bot' : ''}" data-id="${esc(f.id)}"><img src="${headOf(wearOf(f))}" alt=""><span>${esc(f.name)}<small>${f.bot ? f.note.replace('Practice. ', '') : says(f)}</small></span>${can(f) ? `<span class="tag">${f.bot ? 'Practice' : 'Race'}</span>` : ''}</button>`;
/** Who can race right now (awake, or their run is waiting, or mine has ended), who is asleep, and Pepper to practice with: a tab for each once there are friends. The first one with somebody in it opens by itself, until a tap says otherwise. */
let side = null,
  from = 0,
  rowsOn = 0;
ui.onShow(id => {
  if (id === 'home') {
    side = null;
    from = 0;
  }
});
const groups = () => {
    const l = everyone(),
      rank = f => (f.theirs ? 0 : told.has(f.id) ? 1 : 2),
      up = l.filter(top).sort((a, b) => rank(a) - rank(b)),
      off = l.filter(f => !f.bot && !top(f)).sort((a, b) => can(b) - can(a)),
      bots = l.filter(f => f.bot);
    return up.length || off.length
      ? [
          ['Now', 'marigold', up.length, up],
          ['Asleep', 'ash', off.length, off],
          ['Practice', 'tomato', null, bots],
        ]
      : [['Practice', 'tomato', null, bots]];
  },
  at = g => (g.length < 2 ? 0 : (side ?? (g[0][3].length ? 0 : 1)));
const SLEEPY = () =>
    `<p class="pg-says">${side === 0 ? 'Nobody is awake right now. You can race them asleep, too.' : 'Nobody else is asleep.'}</p>`,
  fitting = top => Math.max(1, Math.floor(ui.area(top)[1] / ui.large(98)));
/** What the screen shows now: the tabs, the rows of this page, and which page that is. */
function sight() {
  const g = groups(),
    i = at(g),
    l = g[i][3],
    top = g.length > 1 ? 40 + ui.large(16) : 0,
    per = (rowsOn = fitting(top)),
    pages = Math.max(1, Math.ceil(l.length / per)),
    page = Math.min(pages - 1, (from / per) | 0),
    few = pages < 2;
  return {
    g,
    i,
    page,
    pages,
    per,
    html: `${g.length > 1 ? ui.tabRow(g, i, 'Friends') : ''}<div class="pg-box"><div class="pg rival" style="--c:${ui.INK(g[i][1])};--r:${per}">${few ? `<div class="hero"><span class="fit"><span>1v1</span></span>${cat(i === 1 && l.length ? 'curl' : 'run', 112, 0, 50)}</div>` : ''}${
      l.length
        ? l
            .slice(page * per, (page + 1) * per)
            .map(one)
            .join('')
        : SLEEPY()
    }</div></div>`,
  };
}
const words = () =>
  !people.api
    ? 'Race against Pepper. She has three speeds.'
    : !people.on()
      ? people.young()
        ? 'Race against Pepper. Friends come later.'
        : 'Race against Pepper, or sign up to race friends.'
      : !list
        ? 'Looking who is awake…'
        : list.calm
          ? 'You said no 1v1s today, so you look asleep.'
          : list.friends.some(f => f.theirs)
            ? `${esc(list.friends.find(f => f.theirs).name)} raced while you were away.`
            : list.friends.some(f => f.awake)
              ? 'Awake or asleep, everyone can race.'
              : list.friends.length
                ? 'All asleep. Race now, their turn comes later.'
                : 'Add a friend first, or practice with Pepper.';
const note = t => {
  const e = $('#rivals .slab i');
  t += e?.textContent.match(/ Page \d+ of \d+\.$/)?.[0] || '';
  if (e && e.textContent !== t) {
    e.innerHTML = t;
    ui.roomy($('#rivals'));
  }
};
let want = '',
  drawn = '';
const PLAIN = 'Same board for both. The first to win two rounds wins.';
/** The list has changed, or was looked at again. While a question is open nothing moves under it: the next look does it. */
function fill() {
  if (!here('rivals')) return;
  {
    const g = groups();
    note(online() && g.length > 1 && g[at(g)][0] === 'Practice' ? PLAIN : words());
  }
  const v = sight(),
    k = v.html + v.page + v.pages + !!list?.calm;
  if (k !== drawn && $('#sheet').hidden) {
    const a = document.activeElement,
      had = a?.dataset?.id,
      tab = a?.matches?.('[role=tab]');
    go('rivals', want);
    (had ? $(`#rivals [data-id="${CSS.escape(had)}"]`) : tab ? $('#rivals [aria-selected=true]') : null)?.focus({
      preventScroll: true,
    });
    return;
  }
  if (want && list) {
    const f = list.friends.find(f => f.name === want);
    want = '';
    if (f) pick(f);
  }
  if (list?.news?.length) tell();
}
/** Asleep, or their run is waiting: then it is another kind of race. */
const pick = f =>
  can(f)
    ? ready(f)
    : toast(
        f.racing
          ? `${f.name} is on the board right now. You’re next.`
          : `Your run is waiting for ${f.name}. ${togo(f.mine)}.`,
        4000,
      );
let came = '';
ui.onShow((id, was) => {
  if (id === 'rivals' && !['rivals', 'versus', 'play', 'end'].includes(was)) came = was;
}); // so the way back leads to the poster it was opened from
const out = () => (came === 'home' ? home() : home(5));
VIEW.rivals = name => {
  want = name || '';
  const v = sight(),
    to = p => {
      from = p * v.per;
      go('rivals', want);
    },
    alone = online() && v.g.length > 1 && v.g[v.i][0] === 'Practice';
  /* the tab with Pepper alone */ drawn = v.html + v.page + v.pages + !!list?.calm;
  return {
    ink: 'tomato',
    cls: 'sign snug',
    title: online() && !alone ? 'Race a friend' : 'Race Pepper',
    note: (alone ? PLAIN : words()) + ui.pageOf(v.page, v.pages),
    back: () => (came === 'home' ? home() : people.on() ? go('table') : home(5)),
    body: v.html,
    acts: ui.arrows(
      v.page,
      v.pages,
      to,
      ...(online() ? [] : [['Practice', () => pick(everyone().find(f => f.bot)), 'go']]),
      online()
        ? friendless()
          ? ['Add a friend', add, 'go']
          : ['Leaderboard', () => go('table')]
        : people.api && !people.young()
          ? [
              'Sign up',
              () =>
                ui.need('signin').then(m =>
                  m?.join(
                    () => go('rivals'),
                    () => go('rivals'),
                  ),
                ),
            ]
          : ['How it works', rules],
      ...(people.api ? [[list?.calm ? 'Wake me up' : 'More', () => (list?.calm ? quiet() : more())]] : []),
    ),
    wire: s => {
      ui.onTabs(s, i =>
        ui.turnTo(
          () => {
            side = i;
            from = 0;
            go('rivals', want);
          },
          i > v.i ? 1 : -1,
        ),
      );
      ui.leaf(s, v.page, v.pages, to);
      each(s, '[data-id]', b => {
        const f = everyone().find(f => f.id === b.dataset.id);
        ui.feel('light', 1);
        if (f) pick(f);
      });
      if (online() && list && (want || list.news?.length)) fill();
    },
  };
};
ui.onResize(() => {
  if (here('rivals') && $('#sheet').hidden && fitting(groups().length > 1 ? 40 + ui.large(16) : 0) !== rowsOn)
    go('rivals', want);
});
async function quiet() {
  const on = !list?.calm;
  try {
    await people.race('calm', { on });
    if (list) list.calm = on;
    fill();
    toast(on ? 'Nobody can ask you today.' : 'Your friends can ask you again.', 3500);
  } catch (e) {
    toast(people.why(e), 4000);
  }
}
const friendless = () => people.me().pals < 1,
  add = async () => (await ui.need('social'))?.invite();
const more = () =>
  sheet(
    `<h2 class="ask2">1v1</h2>${row('r', 'How it works')}${online() ? (friendless() ? row('t', 'Leaderboard') : row('a', 'Add a friend')) : ''}${online() ? row('q', 'Not today', 'Nobody can ask you for 12 hours') : ''}${row('n', 'Never mind', '', 'quiet')}`,
    {
      r: rules,
      t: () => {
        closeSheet();
        go('table');
      },
      a: () => {
        closeSheet();
        add();
      },
      q: () => {
        closeSheet();
        quiet();
      },
      n: closeSheet,
    },
  );
const rules = () =>
  sheet(
    `<h2 class="ask2">How 1v1 works</h2><p>You both get the very same board at the same moment. Whoever finds every Pepper first wins the round, and two rounds win the race.</p><p>There are no hints and no lives. ${GROWS} You see how many the other one has found, never where.</p><p>A friend is asleep? Race one board alone. They have three days to race your run, and the faster one wins. A board like that opens only once.</p><p>Your friends can see when you’re in the game. “Not today” hides that, and nobody can ask you for 12 hours.</p>${row('n', 'Got it', '', 'quiet')}`,
    { n: closeSheet },
  );

/* ---------- face to face: ready, asking and the countdown are one screen ---------- */
// How a board of each size looks. The real one is only made when both are in.
const LIKE = {
  6: 'aaabbcaabbdceaddddeafffdeeffffeeeeef',
  7: 'aaabbbbaabbbbbaaabbcbddeeeccdffgeccdfggggcdfffggc',
  8: 'abbcccddaaccccddaaeefdddaaeeffddaaeffddghhefhdgghhhhhdgghhhggggg',
  9: 'aaaabbbccaaaabbbcdeaeadddcdeeeeeedddeffeeddddffffffdggfhhhffgigfhhhhhgigfhhhhhggg',
  10: 'aabbcdddddaabcceedddaacceeeeeeaccfffffeeaccffffeeeaccfffghheicifjjggggiiiffjjgggijjjjjggggiijjjjjjgg',
};
const choice = () => {
    const D = E.S.duel;
    if (!LIKE[D.n]) D.n = 8;
    if (!HARD[D.tier]) D.tier = 3;
    return D;
  },
  called2 = () => {
    const D = choice();
    return `${D.n} by ${D.n}, ${HARD[D.tier]}`;
  };
const drawnB = new Map();
let ids = 0;
/** The picture of a board that size, in this player's own style. Made once: the shuffle shows five of them in half a second. */
function board(n) {
  const k = LOOKS.some(l => l[0] === E.S.set.look) ? E.S.set.look : 'q',
    prints = E.S.plain !== true,
    key = n + k + prints + night();
  if (drawnB.has(key)) return drawnB.get(key);
  const p = patchesOf(LIKE[n]),
    a = printed(n, p, k, choosePrints(n, p, k), prints),
    id = `b${++ids}t`,
    svg = `<svg viewBox="${a.box}" aria-hidden="true">${a.art.replace(/(id="|url\(#)t/g, `$1${id}`)}${a.lines}</svg>`;
  drawnB.set(key, svg);
  return svg; // its own names for the prints, because the real board has them too
}
let making = 0; /** All five, one at a time while Ready? lies still: in the shuffle and under a finger each of them cost a few pictures. */
const stock = () => {
  clearTimeout(making);
  const l = [6, 7, 8, 9, 10],
    next = () => {
      if (!here('versus') || X || !l.length) return;
      board(l.shift());
      making = setTimeout(next, 50);
    };
  making = setTimeout(next, 650);
};
const middle = () =>
  `<button class="pickb" aria-label="Change the board, now ${called2()}"><span>${board(choice().n)}</span><b aria-live="polite">${called2()}</b></button>`;
/** The board on the Ready page, after a choice. n and text while it shuffles. */
function put2(n = choice().n, text = called2()) {
  const e = $('#versus .pickb:not(.out,.fix)'),
    b = board(n);
  if (!e) return null;
  if (e.on !== b) {
    e.on = b;
    e.firstChild.innerHTML = b;
  }
  if (e.lastChild.textContent !== text) e.lastChild.textContent = text;
  e.setAttribute('aria-label', `Change the board, now ${called2()}`);
  return e;
}
$('#sheet').addEventListener('click', () => {
  if (here('versus') && !X) put2();
}); // also after another style, however that sheet was closed
onNight(() => {
  if (here('versus') && !X) put2();
});
/** run: how it goes. A run left for this player comes first, a friend who is awake is raced live, and one who is asleep later. */
let front = null; // what Ready? is about
function ready(f, run = f.theirs ? 'turn' : f.awake ? '' : 'run') {
  front = { them: f, run };
  const t = run === 'turn' && f.theirs;
  go('versus', { stage: 'ready', them: f, run, v: { n: t ? t.n : choice().n, tier: t?.tier, wins: [0, 0] } });
  clearTimeout(called);
  called = setTimeout(look, 1500);
}
let rolling = 0;
/** Any size, any difficulty, never what is there now. The board shuffles and lands, and Race is still theirs to press. */
function surprise() {
  const D = choice(),
    was = `${D.n}${D.tier}`;
  do {
    D.n = (6 + Math.random() * 5) | 0;
    D.tier = (2 + Math.random() * 3) | 0;
  } while (`${D.n}${D.tier}` === was);
  E.save();
  clearTimeout(rolling);
  const land = () => {
    const e = put2();
    if (e) {
      ui.feel('success');
      audio.play('tap', { step: 8 });
    }
    return e;
  };
  if (calm.matches) return void land();
  const others = [6, 7, 8, 9, 10].filter(n => n !== D.n);
  let at = 0;
  const next = () => {
    if (at === 4)
      return void land()?.firstChild.animate(
        [{ transform: 'scale(.86) rotate(-7deg)' }, { transform: 'scale(1.08) rotate(3deg)' }, { transform: 'none' }],
        { duration: 260, easing: 'ease-out' },
      );
    const e = put2(others[at++], '?');
    if (!e) return;
    ui.feel('selection', 1);
    audio.play('tap', { step: at });
    e.firstChild.animate([{ transform: `rotate(${at % 2 ? 8 : -8}deg) scale(.94)` }, { transform: 'none' }], {
      duration: 90,
    });
    rolling = setTimeout(next, 95);
  };
  next();
}
/** Two questions, and the board answers at once. */
function change() {
  const D = choice();
  clearTimeout(rolling);
  put2();
  sheet(
    `<h2 class="ask2">The board</h2><div class="live">${board(D.n)}</div><div class="size" role="group" aria-label="How big"><button data-a="less" aria-label="Smaller"></button><b aria-live="polite">${D.n} by ${D.n}</b><button data-a="plus" aria-label="Bigger"></button></div><div class="seg" role="radiogroup" aria-label="How hard">${[2, 3, 4].map(t => `<button role="radio" data-t="${t}" aria-checked="${t === D.tier}" tabindex="${t === D.tier ? 0 : -1}">${HARD[t]}</button>`).join('')}</div>${row('style', 'Style', LOOKS.find(l => l[0] === E.S.set.look)?.[1] || 'Quilt')}${row('ok', 'Done', '', 'quiet')}`,
    {
      less: () => size(-1),
      plus: () => size(1),
      style: () => {
        styles(() => change());
      },
      ok: closeSheet,
    },
  );
  const p = $('#panel'),
    size = d => {
      const n = Math.max(6, Math.min(10, D.n + d));
      if (n === D.n) return;
      D.n = n;
      E.save();
      ui.feel('selection', 1);
      show(d);
    },
    ends = () => {
      p.querySelector('[data-a=less]').setAttribute('aria-disabled', D.n === 6);
      p.querySelector('[data-a=plus]').setAttribute('aria-disabled', D.n === 10);
    };
  const show = () => {
    p.querySelector('.size b').textContent = `${D.n} by ${D.n}`;
    const l = p.querySelector('.live');
    l.innerHTML = board(D.n);
    if (!calm.matches)
      l.firstChild.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], {
        duration: 180,
        easing: 'ease-out',
      });
    ends();
    put2();
  };
  const all = [...p.querySelectorAll('[data-t]')];
  all.forEach((b, i) => {
    b.onclick = () => {
      all.forEach(o => {
        o.setAttribute('aria-checked', o === b);
        o.tabIndex = o === b ? 0 : -1;
      });
      D.tier = +b.dataset.t;
      E.save();
      ui.feel('selection', 1);
      b.focus({ preventScroll: true });
      put2();
    };
    b.onkeydown = e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) {
        e.preventDefault();
        all[(i + d + all.length) % all.length].click();
      }
    };
  });
  ends();
}
let sending = false;
async function challenge(f, { n, tier } = E.S.duel, run = '') {
  if (sending) return;
  sending = true;
  told.delete(f.id);
  const t = f.bot ? practice : net;
  try {
    begin(
      t,
      await (run === 'turn'
        ? t.runtake({ race: f.theirs.race })
        : run
          ? t.runleave({ id: f.id, n, tier })
          : t.raceask({ id: f.id, n, tier })),
      f,
    );
  } catch (e) {
    toast(people.why(e), 4500);
    if (!run && !f.bot && /asleep/.test(e.message)) ready({ ...f, awake: false });
    else if (!here('rivals')) go('rivals');
  } finally {
    sending = false;
  }
}
/* ---------- the race ---------- */
// zero: when this round starts, on this page's clock. moves: my guesses, have: how many of them the server knows. stage: asking, versus, race, over (a round has ended), round
let X = null;
const NEWS = 900;
function begin(t, v, f) {
  clearTimeout(called);
  clearTimeout(held);
  if (E.G && E.G.mode !== 'v') E.quit();
  /* the board they were on is kept */ asking = '';
  if (X) clearInterval(X.tick);
  const x = (X = {
    t,
    id: v.race,
    them: v.them,
    run: v.solo || '',
    bot: !!v.practice,
    f,
    round: 0,
    moves: [],
    have: 0,
    zero: Infinity,
    stage: '',
    say: '',
    heard: now(),
    spoke: 0,
    fails: 0,
    heardAt: v.says?.at || 0,
  });
  closeSheet();
  audio.unlock?.();
  x.tick = setInterval(tick, 100);
  take(v);
  x.timer = setTimeout(beat, 700);
}
/** The race is over for this page. The other one hears it when it was still on. */
function drop() {
  const x = X;
  if (!x) return;
  clearTimeout(x.timer);
  clearTimeout(x.hold);
  clearInterval(x.tick);
  X = null;
  x.t.raceleave({ race: x.id }).catch(() => {});
}
function finish() {
  const x = X;
  clearTimeout(x.timer);
  clearTimeout(x.hold);
  clearInterval(x.tick);
  X = null;
  return x;
}
async function beat() {
  const x = X;
  if (!x) return;
  clearTimeout(x.timer);
  if (x.busy) {
    x.again = true;
    return;
  }
  x.busy = true;
  x.again = false;
  const { round, have, say } = x,
    moves = x.moves.slice(have),
    from = now();
  try {
    const v = await x.t.race({ race: x.id, ...(moves.length && { round, from: have, moves }), ...(say && { say }) });
    if (X !== x) return;
    if (x.say === say) x.say = '';
    x.fails = 0;
    x.heard = now();
    take(v);
  } catch (e) {
    if (X !== x) return;
    if (e.status === 400) {
      x.moves.length = x.have;
      x.fresh = true;
    } /* the server saw it differently: its word counts */ else if (e.no) {
      finish();
      E.quit();
      toast(people.why(e), 4500);
      return go('rivals');
    } else x.fails++;
    words2();
  } finally {
    x.busy = false;
  }
  if (X !== x) return;
  const wait =
    x.stage === 'asking' ? 1500 : Math.max(100, (x.bot ? 300 : x.run === 'run' ? 5000 : 1000) - (now() - from));
  x.timer = setTimeout(beat, x.again ? 30 : x.fails ? 1500 : wait);
}
function take(v) {
  const x = X;
  x.v = v;
  x.id = v.race;
  x.them = v.them;
  if (v.state === 'asked') {
    x.stage = 'asking';
    if (!here('versus') || !$('#versus.asking')) go('versus', x);
    const s = Math.ceil(v.left / 1000),
      e = $('#versus .slab i'),
      t = `Waiting for ${v.them.name}.${s < 44 ? ` ${s} seconds left.` : ''}`;
    if (e && e.textContent !== t) e.textContent = t;
    return;
  }
  if (v.state === 'no') {
    finish();
    toast(
      v.why === 'late' ? `${v.them.name} didn’t hear Pepper. Try again later.` : `${v.them.name} can’t race right now.`,
      4500,
    );
    return go('rivals');
  }
  if (v.state === 'done') {
    const x2 = finish();
    return x2.stage === 'race'
      ? (over(v),
        setTimeout(
          () => {
            if (!X) result(x2, v);
          },
          calm.matches ? 500 : NEWS,
        ))
      : result(x2, v);
  }
  if (v.round !== x.round || x.fresh) {
    // a new round, or this page has just come (back) into it
    const ended = x.round && v.round !== x.round;
    x.round = v.round;
    x.moves = v.trail.map(m => [m[0], m[1]]);
    x.zero = Infinity;
    x.fresh = false;
    const was = x.stage;
    x.stage = 'next';
    x.began = false;
    if (ended && was === 'race') {
      x.stage = 'over';
      over(v);
      x.hold = setTimeout(
        () => {
          if (X === x) pause();
        },
        calm.matches ? 500 : NEWS,
      );
    } else if (ended) pause();
    else if (v.left > 0) versus();
  }
  x.have = v.have;
  x.zero = Math.min(x.zero, now() + v.left);
  if (x.began) E.match(x.zero);
  if (v.says && v.says.at !== x.heardAt) {
    x.heardAt = v.says.at;
    bubble('they', v.says.what);
    audio.play(v.says.what === 'hiss' ? 'zoom' : 'meow');
  }
  tick();
  if (x.stage === 'race') {
    lanes();
    words2();
  }
}
/** What the clock brings: the countdown, the start, and how long the wait still is. */
let counted = 0;
function tick() {
  const x = X;
  if (!x || x.stage === 'asking' || x.stage === 'over' || x.zero === Infinity) return;
  const left = x.zero - now();
  if (left <= 0) {
    if (x.stage !== 'race' && x.v.r) start();
    return;
  }
  const s = Math.ceil(left / 1000);
  if (left <= 3000 && x.stage === 'round') versus();
  if (x.stage === 'round') {
    const b = $('#round .acts .go'),
      t = `Round ${x.round} in ${s}`;
    if (b && b.textContent !== t) b.textContent = t;
  }
  if (
    x.stage === 'versus' &&
    x.v.r &&
    x.laid !== x.round &&
    now() > x.calm &&
    left > 400 &&
    left < 4000 &&
    left % 1000 > 550 &&
    left % 1000 < 750
  ) {
    const { round } = x;
    x.laid = round;
    duel.lay(
      { n: x.v.n, r: x.v.r },
      round,
      () => X === x && x.round === round && x.stage === 'versus',
      () => {
        $('#play').classList.add('duel');
        dress(x, x.v.n);
        put(GO);
      },
    );
  } // between two numbers, and not while the page still moves
  if (x.stage === 'versus' && s <= 3 && counted !== s) {
    counted = s;
    const e = $('#versus .num');
    if (!e) return;
    e.style.visibility = 'visible';
    ui.fit(e, s);
    ui.feel('light');
    audio.play('tap', { step: 12 - 3 * s });
    if (!calm.matches)
      e.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(.94)' }, { transform: 'none' }], {
        duration: 200,
        easing: 'ease-out',
      });
  }
}
function start() {
  const x = X;
  x.stage = 'race';
  x.began = true;
  kind();
  if (!E.race({ n: x.v.n, r: x.v.r, tier: x.v.tier, round: x.round, zero: x.zero, trail: x.v.trail })) {
    drop();
    return out();
  }
  lanes();
  words2();
  audio.play('star', { step: 1 });
  ui.feel('success');
}
const half = (k, o, ink, name, rec) =>
  `<div class="half ${k}" style="--c:${INK(ink)}">${pep(o)}<span class="fit"><span>${esc(name)}</span></span>${rec ? `<span class="rec">${rec}</span>` : ''}</div>`;
const napping = (x, rec) =>
  `<div class="half a nap" style="--c:${INK(vs(x.them))}"><img src="${poseOf('curl')}" alt=""><span class="fit"><span>${esc(x.them.name)}</span></span>${rec ? `<span class="rec">${rec}</span>` : ''}</div>`;
const halves = (x, a, b) =>
  `<div class="split">${x.run === 'run' ? napping(x, a) : half('a', wearOf(x.them), vs(x.them), x.them.name, a)}${half('b', mine(), 'marigold', 'You', b)}`;
const numb = '<span class="fit num" style="visibility:hidden"><span>3</span></span>';
const won = (f, k) => (f.won || f.lost ? `${f[k]} won` : ''); // from all the races before
// The first round goes on in the page they are looking at: only the words, the buttons and the board change.
VIEW.versus = x => {
  const at = x.stage,
    on = here('versus') && $('#versus .pickb:not(.out)'),
    first = at !== 'versus' || x.round < 2,
    whom = x.them.id + (x.run || ''),
    turn = x.run === 'turn',
    keep = first && !!on && $('#versus').dataset.them === whom,
    name = esc(x.them.name),
    ask = at === 'asking',
    score = k => (at === 'versus' ? (first ? '' : some(x.v.wins[k], 'round')) : won(x.f || x.them, k ? 'lost' : 'won'));
  const base = {
    ink: 'k',
    cls: `duel on ${at}`,
    back: null,
    keep,
    body: keep
      ? ''
      : `${halves(x, score(1), score(0))}${!first ? '' : at === 'versus' ? `<div class="pickb out">${board(x.v.n)}</div>` : turn ? `<div class="pickb fix"><span>${board(x.v.n)}</span><b>${x.v.n} by ${x.v.n}, ${HARD[x.v.tier]}</b></div>` : middle()}${numb}</div>`,
    wire: s => {
      s.dataset.them = whom;
      const b = s.querySelector('.pickb');
      if (!b) return;
      if (!keep && at === 'ready' && !turn) b.on = board(choice().n);
      /* it was just made with that picture */ if (at === 'ready' && !turn) stock();
      if (at === 'versus') {
        b.classList.add('out');
        s.querySelectorAll('.rec').forEach(e => {
          if (first) e.remove();
        });
      } else {
        clearTimeout(rolling);
        put2();
      }
      if (turn) return;
      b.disabled = at !== 'ready';
      b.onclick = () => {
        ui.feel('light', 1);
        change();
      };
    },
  };
  if (at === 'ready' && turn)
    return {
      ...base,
      title: 'Ready?',
      note: `${name}’s run is waiting. One board, first try counts.`,
      back: () => go('rivals'),
      acts: [
        ['Race', () => challenge(x.them, x.v, 'turn'), 'go'],
        x.them.awake ? ['Race live', () => ready(x.them, '')] : ['Not now', () => go('rivals')],
      ],
    };
  if (at === 'ready')
    return {
      ...base,
      title: 'Ready?',
      note: x.run
        ? `${name} is asleep. Race now, their turn comes later.`
        : 'Same board for both. Win two rounds to win.',
      back: () => go('rivals'),
      acts: [
        ['Race', () => challenge(x.them, E.S.duel, x.run), 'go'],
        ['New board', () => surprise()],
        ['Change', () => change()],
      ],
    };
  if (ask)
    return {
      ...base,
      title: 'Asking…',
      note: `Waiting for ${esc(x.them.name)}.`,
      acts: [
        [
          'Never mind',
          () => {
            const f = x.f || x.them;
            drop();
            ready(f);
          },
        ],
      ],
    };
  if (x.run)
    return {
      ...base,
      title: turn ? 'One board' : 'Your run',
      note: turn ? `Beat ${name}’s run.` : `Find all ${WORD[x.v.n].toLowerCase()} as fast as you can.`,
      acts: [['Get ready', () => {}, 'off']],
    };
  return {
    ...base,
    title: `Round ${x.round}`,
    note: `First to find all ${WORD[x.v.n].toLowerCase()} wins.`,
    acts: [['Get ready', () => {}, 'off']],
  };
};
/** What the board says it is, before it is laid out. */
const kind = () => {
  duel.title = X.run ? (X.run === 'run' ? 'Your run' : '1v1') : '';
  $('#play').classList.toggle('solo', !!X.run);
};
function versus() {
  X.stage = 'versus';
  X.calm = now() + 400;
  kind();
  counted = 0;
  go('versus', X);
  ui.around('k');
}
VIEW.round = x => {
  const l = x.v.log.at(-1),
    won = l.won === 'me',
    by = l.me && l.them ? Math.abs(l.me - l.them) : 0,
    name = esc(x.them.name);
  return {
    ink: 'k',
    cls: 'duel on',
    title: won ? `Round ${x.round - 1} is yours` : `Round ${x.round - 1} is lost`,
    note: by
      ? `By ${by < 1000 ? 'less than a second' : some(Math.round(by / 1000), 'second')}. Win two rounds to win.`
      : won
        ? 'Win two rounds to win.'
        : `${name} was faster. Win two rounds to win.`,
    back: null,
    body: `${halves(x, l.them ? secs(l.them) : '', l.me ? secs(l.me) : '')}<span class="fit pt they"><span>${x.v.wins[1]}</span></span><span class="fit pt me"><span>${x.v.wins[0]}</span></span></div>`,
    acts: [
      ['Next round', () => {}, 'go off'],
      ['Leave', leave],
    ],
  };
};
/** The score between two rounds. */
function pause() {
  const x = X;
  x.stage = 'round';
  if (E.G) E.quit();
  go('round', x);
  ui.around('k');
  tick();
}
/** The last look at the board, before the score. */
function over(v) {
  const l = v.log.at(-1);
  if (v.solo)
    return put(
      v.solo === 'run' ? 'That’s your run!' : v.won === 'me' ? 'Faster! You win.' : `${v.them.name} was faster.`,
    );
  if (l) put(v.why ? '' : l.won === 'me' ? 'First! That round is yours.' : `${v.them.name} found them all.`);
  if (v.state === 'done' && v.why) put('');
}

/* ---------- on the board ---------- */
const GO = 'Go! One in each row, column and color.',
  put = t => {
    const e = $('#word');
    if (e && t && e.textContent !== t) e.textContent = t;
  };
let heads = ''; // the lanes are made once for each round, behind the countdown, and then only move
function dress(x, n) {
  const box = $('#track .lanes'),
    key = `${x.id}${x.round}${mine()}`;
  if (heads !== key) {
    heads = key;
    const lane = (k, name, o, ink) =>
      `<div class="lane ${k}" style="--c:${INK(ink)};--n:${n}">${'<i></i>'.repeat(n)}<span class="goal">${FISH}</span><b>${esc(name)}</b><img src="${headOf(o)}" alt=""><span class="says"${k === 'they' && x.run === 'run' ? '>Zzz' : ' hidden>'}</span></div>`;
    box.innerHTML = lane('they', x.them.name, wearOf(x.them), vs(x.them)) + lane('me', 'You', mine(), 'paper');
    $('#score').textContent = `${x.v.wins[0]}–${x.v.wins[1]}`;
    $('#score').setAttribute('aria-label', `Rounds: you ${x.v.wins[0]}, ${x.them.name} ${x.v.wins[1]}`);
  }
  return box;
}
function lanes() {
  const x = X,
    g = E.G;
  if (!x || g?.mode !== 'v') return;
  const me = g.found,
    they = x.v.round === x.round ? x.v.found || 0 : 0,
    n = g.n,
    box = dress(x, n);
  [
    ['they', they],
    ['me', me],
  ].forEach(([k, at]) => {
    const e = box.querySelector('.' + k);
    if (e.at === at) return;
    e.at = at;
    e.querySelector('img').style.setProperty('--k1', at);
    /* on her alone: the whole lane would hear of it */ e.querySelectorAll('i').forEach((i, j) =>
      i.classList.toggle('on', j < at),
    );
    if (k === 'they' && at) audio.play('untap');
  });
  const how =
    x.run === 'run'
      ? `You have ${me} of ${n}. ${x.them.name} is asleep.`
      : `You have ${me} of ${n}, ${x.them.name} has ${they}.`;
  if (box.ariaLabel !== how) box.ariaLabel = how;
  box.classList.toggle('gone', x.v.away > 5000);
  box.querySelector('.they').classList.toggle('yarn', !!x.v.stuck);
}
/** One line about how it stands. */
function words2() {
  const x = X,
    g = E.G;
  if (!x || x.stage !== 'race' || g?.mode !== 'v') return;
  if (g.won)
    return put(
      x.fails > 1
        ? 'All found! Reaching for the connection…'
        : x.run === 'run'
          ? 'All found! Saving your run…'
          : 'All found! Checking who was first…',
    );
  if (x.fails > 1) return put('Your connection is gone. Trying again…');
  if (E.stuck()) return put(`Not there. Next time: ${inWords(stuckFor(E.slips() + 1, g.t))}.`);
  if (x.run === 'run') return put(g.found ? `${WORD[g.found]} found. ${WORD[g.n - g.found]} to go.` : GO);
  if (x.v.away > 5000)
    return put(`They lost the connection. Waiting ${Math.max(0, Math.ceil((20000 - x.v.away) / 1000))} s.`);
  if (x.v.stuck) return put('They guessed wrong and must wait. Go!');
  const me = g.found,
    they = x.v.found || 0,
    d = me - they,
    left = g.n - me,
    to = `${WORD[left]} to go.`;
  put(
    !me && !they
      ? GO
      : d
        ? d > 0
          ? `You’re ${WORD[d].toLowerCase()} ahead. ${to}`
          : `${WORD[-d]} behind. ${to}`
        : `Neck and neck. ${to}`,
  );
}
const bubbles = {};
function bubble(k, what) {
  const e = $(`#track .${k} .says`);
  if (!e) return;
  clearTimeout(bubbles[k]);
  e.textContent = what === 'hiss' ? 'Hiss!' : 'Meow!';
  e.hidden = false;
  bubbles[k] = setTimeout(() => {
    e.hidden = true;
  }, 2200);
}
duel.word = words2;
duel.say = what => {
  const x = X;
  if (!x || x.run || now() - x.spoke < 1200) return;
  x.spoke = now();
  x.say = what;
  bubble('me', what);
  audio.play(what === 'hiss' ? 'zoom' : 'meow');
  ui.feel('light');
  beat();
};
duel.leave = leave;
function leave() {
  const x = X;
  if (!x) {
    E.quit();
    return out();
  }
  sheet(
    `<h2 class="ask2">Leave the race?</h2><p>${x.run === 'run' ? 'Your run isn’t saved then.' : x.run ? `The board opens only once. ${esc(x.them.name)} wins if you go.` : `The clock keeps running, and ${esc(x.them.name)} wins if you go.`}</p>${row('y', 'Leave')}${row('n', 'Keep racing', '', 'go')}`,
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        drop();
        if (E.G) E.quit();
        go('rivals');
      },
    },
  );
  $('#sheet .out').innerHTML = `<img src="${poseOf('puzzled')}" alt="">`;
}
E.on('guess', m => {
  const x = X;
  if (!x || x.stage !== 'race') return;
  const last = x.moves.at(-1);
  x.moves.push([Math.max(m[0], last ? last[0] : 0), m[1]]);
  lanes();
  words2();
  beat();
});
E.on('raced', () => {
  words2();
  beat();
});
E.on('adopt', () => {
  if (X?.stage === 'race') X.fresh = true;
}); // the save was replaced by another tab: the board comes back from what the server knows

/* ---------- after it ---------- */
const gap = ms =>
  ms < 1000 ? 'a whisker' : ms < 99500 ? some(Math.round(ms / 1000), 'second') : `${secs(ms)} minutes`;
/** What Share sends after a race. The other one is always "a friend": their name is theirs to tell. */
const news = (big, title, text, ink = 'marigold', by = '1v1') => {
  let card = null;
  const picture = () => (card ??= postcard({ ink, big, title, by: signed(by) }));
  return { picture, tab: ['Share', () => picture().send(`PepperDoku 1v1: ${text}`, 'duel')] };
};
const CLOSE = 10000; // a race lost by less was a good one, and only those are offered to share
const YARN = () => ({
  ink: 'paper',
  art: still(
    poseOf('yarn'),
    '1100/1086',
    'min(118cqw,60cqh)',
    'calc(50cqw - var(--w)*.526)',
    'calc(var(--slab) - 6cqw)',
  ),
  numb: 'calc(var(--slab) + min(94cqw,48cqh))',
});
/** A race in two halves: my run is saved, or I have raced theirs. */
function solo(x, v) {
  const f = list?.friends.find(f => f.id === v.them.id),
    name = esc(v.them.name),
    l = v.log.at(-1) || {},
    rivals = ['Other players', () => go('rivals')],
    back = () => ready({ ...(f || {}), ...v.them, theirs: null });
  if (x.run === 'run') {
    if (f) f.mine = 3 * 864e5;
    const next = list?.friends
      .filter(o => o.id !== v.them.id && can(o))
      .sort((a, b) => !!b.theirs - !!a.theirs || b.awake - a.awake)[0];
    audio.play('win');
    ui.feel('success');
    const mine = news(
      secs(l.me || 0),
      'My run is in',
      `I found all ${v.n} in ${secs(l.me || 0)}. Now it’s a friend’s turn. Race me, too?`,
      'leaf',
      `1v1, ${v.n} by ${v.n}`,
    );
    return offer(
      end({
        ink: 'leaf',
        art: still(poseOf('curl'), '1/1', 'min(112cqw,56cqh)', 'calc(50cqw - var(--w)*.5)', 'calc(var(--slab) - 6cqw)'),
        numb: HIGH,
        big: secs(l.me || 0),
        word: 'Run saved',
        note: `${name} has 3 days to beat it. We’ll tell you here.`,
        main: next ? `Race ${esc(next.name)}` : 'Other players',
        go: next ? () => ready(next) : rivals[1],
        back: out,
        tabs: next ? [mine.tab, ['Players', rivals[1]]] : [mine.tab, ['Home', out]],
        extra: '<div class="extras"><span>A win brings 5 treats</span></div>',
      }),
      mine.picture,
    );
  }
  const won = v.won === 'me',
    by = l.me && l.them ? Math.abs(l.me - l.them) : 0,
    paid = won ? E.prize() : 0;
  if (f) {
    f.theirs = null;
    f[won ? 'won' : 'lost']++;
  }
  if (list) {
    waiting();
    ui.posters();
  }
  audio.play(won ? 'win' : 'lose');
  ui.feel(won ? 'success' : 'warning');
  const mine = won
      ? news(
          secs(l.me),
          'I beat a friend’s run',
          `${secs(l.me)}${by ? `, ${gap(by)} faster than a friend` : ' beats a friend’s run'}. Who’s next?`,
        )
      : by && by < CLOSE
        ? news(secs(l.me), 'So close', `${secs(l.me)}, only ${gap(by)} behind a friend. Who’s next?`)
        : null,
    tabs = [rivals, ...(mine ? [mine.tab] : []), ['Home', out]],
    facts = f ? `<div class="extras"><span>${record(f).trim().replace(/\.$/, '')}</span></div>` : '';
  const s = won
    ? end({
        ink: 'marigold',
        art: cheer(),
        numb: HIGH,
        big: secs(l.me),
        word: 'You win',
        note: `${gap(by).replace('a w', 'A w')} faster than ${name}’s run.`,
        main: 'Race back',
        go: back,
        back: out,
        tabs,
        extra: earned(paid) + facts,
      })
    : end({
        ...YARN(),
        big: secs(l.them || 0),
        word: 'So close',
        note: `That was ${name}’s time. ${by ? `You were ${gap(by)} behind.` : `You had found ${WORD[x.found || 0].toLowerCase()}.`}`,
        main: 'Race back',
        go: back,
        back: out,
        tabs,
        extra: facts,
      });
  wireTreats(s, ['Race back', back]);
  if (mine) offer(s, mine.picture);
}
function result(x, v) {
  if (x.run) x.found = E.G?.found;
  if (E.G) E.quit();
  if (x.run) return solo(x, v);
  const won = v.won === 'me',
    name = esc(v.them.name),
    l = v.log,
    last = l.at(-1),
    by = last?.me && last?.them ? Math.abs(last.me - last.them) : 0,
    best = Math.min(...l.map(r => r.me || Infinity)),
    full = !v.why;
  const paid = won && full && !x.bot ? E.prize() : 0,
    again = () => challenge({ ...(x.f || {}), ...v.them, bot: x.bot }, v),
    away = out,
    facts = [x.bot ? 'Practice pays no treats' : best < Infinity && `Best round ${secs(best)}`].filter(Boolean);
  const why =
    v.why === 'away'
      ? won
        ? `${name} lost the connection.`
        : 'Your connection was gone too long.'
      : v.why === 'left'
        ? won
          ? `${name} left the race.`
          : 'You left the race.'
        : '';
  audio.play(won ? 'win' : 'lose');
  ui.feel(won ? 'success' : 'warning');
  const score = `${v.wins[0]}–${v.wins[1]}`,
    mine =
      x.bot || !full
        ? null
        : won
          ? news(
              score,
              'I beat a friend',
              `I won ${score} against a friend.${best < Infinity ? ` My best round took ${secs(best)}.` : ''} Who’s next?`,
            )
          : by && by < CLOSE
            ? news(score, 'So close', `${score} against a friend, and only ${gap(by)} behind. Who’s next?`)
            : null;
  const tabs = [[mine ? 'Players' : 'Other players', () => go('rivals')], ...(mine ? [mine.tab] : []), ['Home', away]];
  const s = won
    ? end({
        ink: 'marigold',
        art: cheer(),
        numb: HIGH,
        big: score,
        word: 'You win',
        note:
          `You ${v.wins[0]}, ${name} ${v.wins[1]}. ` +
          (why || (by ? `By ${gap(by)} in the last round.` : `${name} was still looking.`)),
        main: 'Rematch',
        go: again,
        back: away,
        tabs,
        extra:
          (full && !x.bot ? earned(paid) : '') +
          (facts.length ? `<div class="extras">${facts.map(t => `<span>${t}</span>`).join('')}</div>` : ''),
      })
    : end({
        ...YARN(),
        big: score,
        word: `${name} wins`,
        note:
          `You ${v.wins[0]}, ${name} ${v.wins[1]}. ` +
          (why || (by ? `${name} won the last round by ${gap(by)}.` : `${name} was faster this time.`)),
        main: 'Rematch',
        go: again,
        back: away,
        tabs,
      });
  wireTreats(s, ['Rematch', again]);
  if (mine) offer(s, mine.picture);
}
