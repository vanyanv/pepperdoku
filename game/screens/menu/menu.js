// More, Settings, the levels, the daily calendar, endless boards, the picture album, privacy and hidden players.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { native } from '../../platform/iphone.js';
import { center } from '../../state/game-center.js';
import { LOOKS } from '../../board/board-look.js';
import { letters, naps, pet } from '../home/home.js';
import { early } from '../../state/first-steps.js';
import { setNight } from '../../ui/night-mode.js';
import * as install from '../../parts/install-sheet.js';
import { clock, dayTime } from '../../rules/points.js';
import { postcard } from '../../parts/share-picture.js';
import * as ui from '../../ui/screens.js';
import { albumPicture, albumThumb } from '../../art.js';
const {
  $,
  VIEW,
  INK,
  go,
  home,
  sheet,
  closeSheet,
  row,
  each,
  some,
  seven,
  pep,
  cat,
  topper,
  toast,
  feel,
  esc,
  headOf,
  poseOf,
} = ui;

const num = n => n.toLocaleString('en-US');
const top = (word, art, ink) =>
  `<div class="acchead" style="--c:${INK(ink)}"><span class="fit"><span>${word}</span></span>${art}</div>`;
const line = (k, t, note = '', small = '') =>
  `<button class="line two2" data-k="${k}"><span>${t}${small ? `<small>${small}</small>` : ''}</span>${note ? `<small>${note}</small>` : ''}</button>`;
const flip = (k, t, on, small = '') =>
  `<button class="line two2" role="switch" aria-checked="${!!on}" data-k="${k}"><span>${t}${small ? `<small>${small}</small>` : ''}</span><span class="sw"></span></button>`;
const board = f => ui.need('play').then(m => m && f(m)); // the pause sheet's board styles and rules live with the board
const join = () =>
  ui.need('signin').then(m =>
    m?.join(
      () => home(),
      () => home(),
    ),
  );

/* ---------- the menu ---------- */
export function menu() {
  const on = people.on(),
    n = letters(),
    to = id => () => {
      closeSheet();
      go(id);
    };
  const have = E.PICS.filter(p => E.S.lvl >= p[0]).length,
    tile = (id, ink, t, small, img) =>
      `<button class="tile" data-a="${id}" style="--c:${INK(ink)}"><b>${t}</b><small>${small}</small>${img}</button>`,
    pose = (k, n) => `<img class="${k}" src="${poseOf(n)}" alt="">`,
    quiet = (id, t, small = '') =>
      `<button class="btn" data-a="${id}"><span>${t}${small ? `<small>${small}</small>` : ''}</span></button>`;
  sheet(
    `<div class="menu"><div class="mtop"><h2>Menu</h2><button class="x" data-a="close" aria-label="Close">${ui.CLOSE}</button></div><div class="tiles">${tile('levels', 'tomato', 'All levels', `${num(E.S.lvl)} solved`, `<img class="mh" src="${headOf()}" alt="">`) + tile('month', 'cobalt', 'Daily calendar', E.streak() ? `${some(E.streak(), 'day')} in a row` : 'Every daily puzzle', pose('mc', 'curl')) + tile('pictures', 'sky', 'Pictures', `${have} of ${E.PICS.length}`, have ? `<img class="mp" src="${albumThumb(have)}" alt="">` : pose('ms', 'sit')) + tile('who', 'marigold', 'Your profile', 'Your numbers', pose('mw', 'wave'))}</div>
    <div class="quiets">${quiet('how', 'How to play') + quiet('settings', 'Settings') + (early(12) ? '' : quiet('news', 'News', n ? `${some(n, 'letter')} to read` : '')) + quiet('pet', 'Pet Pepper') + (on ? quiet('account', 'Account', esc(people.me().name)) : people.api && !people.young() ? quiet('join', 'Sign up', 'or log in') : '') + (install.way() ? quiet('put', 'Home screen', 'Add the game to it') : '')}</div></div>`,
    {
      how: () => board(m => m.how(menu)),
      news: to('news'),
      levels: to('levels'),
      month: to('month'),
      pictures: to('pictures'),
      settings: to('settings'),
      account: to('account'),
      who: to('who'),
      join: () => {
        closeSheet();
        join();
      },
      put: install.open,
      pet: () => {
        closeSheet();
        home(0);
        pet.pat();
      },
      close: closeSheet,
    },
  );
}

/* ---------- Settings ---------- */
const NAPS = [
    [9, '9 am'],
    [13, '1 pm'],
    [19, '7 pm'],
  ],
  remind = () => native.remind(E.S.set.nap ? E.S.set.napAt : null, !!E.S.daily[E.dayKey()]);
/** After any switch: saved, heard and seen at once. */
export function apply(k) {
  audio.setSound(E.S.set.sound);
  audio.setMusic(E.S.set.music);
  if (k === 'large') {
    ui.text();
    ui.refit();
    ui.roomy(ui.cur);
  }
  if (k === 'calm') ui.calmer();
  if (k) E.emit('set', k);
}
const SWITCH = [
  ['large', 'Bigger text', 'Your phone’s own text size counts too'],
  ['calm', 'Less motion', 'Pepper and the screens hold still'],
  ['sound', 'Sounds'],
  ['music', 'Music'],
  ['buzz', 'Vibration', native.app ? '' : 'On phones that support it'],
  ['clock', 'Show the timer'],
  ['only', 'Only the Pepper button places her', 'A double tap or a hold never guesses'],
];
/** What is crossed off by itself when she is found. */
const AROUND = [
    ['', 'Nothing'],
    ['near', 'Around her'],
    ['fill', 'All'],
  ],
  ABOUT = {
    '': 'You cross off every square yourself.',
    near: 'When you find Pepper, the squares touching her are crossed off.',
    fill: 'When you find Pepper, her row, column and color are crossed off, too. Easier.',
  },
  around = () => (E.S.set.fill ? 'fill' : E.S.set.near ? 'near' : '');
const legal = (path, t) =>
  !document.querySelector('meta[name="pd-pages"]')
    ? ''
    : `<a class="line" href="${path}" target="_blank" rel="noopener"><span>${t}</span></a>`;
const QUIET = ['sound', 'music', 'buzz'],
  LOOK = ['large', 'calm'],
  swap = l => l.map(([k, t, d]) => flip(k, t, E.S.set[k], d)).join(''),
  art = (word, her) => `<div class="hero pose"><span class="fit"><span>${word}</span></span>${her}</div>`;
/** tab: 0 how it looks, 1 the board, 2 sound, 3 help. Without it, the one that was open. A new switch in SWITCH lands under Board. */
VIEW.settings = (back = () => home(), tab) => {
  const set = E.S.set,
    style = () => LOOKS.find(l => l[0] === set.look)?.[1] || LOOKS[0][1],
    on = people.on(),
    hid = people.hiddenNames().length;
  if (tab != null) ui.openTab('set', tab);
  return {
    ink: 'leaf',
    cls: 'snug',
    title: 'Settings',
    note: 'Free to play. No ads.',
    back,
    body: ui.tabs('set', [
      [
        'Look',
        'leaf',
        `${art('My way', pep())}<div class="line two2"><span id="nightT">Night mode</span></div><div class="seg" role="radiogroup" aria-labelledby="nightT">${[
          ['off', 'Off'],
          ['on', 'On'],
          ['phone', 'Auto'],
        ]
          .map(([v, t]) => `<button role="radio" data-night="${v}" aria-checked="${set.night === v}">${t}</button>`)
          .join('')}</div>${line('style', 'Board style', style())}${swap(SWITCH.filter(([k]) => LOOK.includes(k)))}`,
      ],
      [
        'Board',
        'leaf',
        `${art('Your move', cat('sit', 104, -20))}${swap(SWITCH.filter(([k]) => !QUIET.includes(k) && !LOOK.includes(k)))}
      <div class="line two2"><span id="aroundT">Cross off for me<small data-about role="status">${ABOUT[around()]}</small></span></div><div class="seg" role="radiogroup" aria-labelledby="aroundT">${AROUND.map(([v, t]) => `<button role="radio" data-around="${v}" aria-checked="${around() === v}">${t}</button>`).join('')}</div>`,
      ],
      [
        'Sound',
        'leaf',
        `${art('Shhh', cat('shy', 86, -16))}${swap(SWITCH.filter(([k]) => QUIET.includes(k)))}
      ${native.app ? flip('nap', 'Daily puzzle reminder', set.nap, 'Once a day, unless you’ve found her already') + `<div class="seg" data-at role="radiogroup" aria-label="When to remind you" ${set.nap ? '' : 'hidden'}>${NAPS.map(([v, t]) => `<button role="radio" data-v="${v}" aria-checked="${set.napAt === v}">${t}</button>`).join('')}</div>` : ''}`,
      ],
      [
        'Help',
        'leaf',
        `${art('Ask me', cat('mail', 112, -34, 64))}${line('how', 'How to play')}${native.app ? line('center', center.live ? 'Open Game Center' : 'Sign in to Game Center') : ''}${line('news', 'What’s new')}
      ${people.api && !people.young() ? line('trouble', 'Something’s wrong?', '', 'Tell the people who make this') : ''}${on ? line('account', 'Account', esc(people.me().name)) : people.api && !people.young() ? line('join', 'Sign up or log in') : ''}${hid ? line('hidden', 'Hidden players', num(hid)) : ''}${line('privacy', 'Privacy')}${people.api ? legal('/support', 'Help and questions') : ''}
      ${on ? '' : line('erase', 'Erase my progress')}<p class="fine">PepperDoku ${E.VERSION}</p>`,
      ],
    ]),
    wire: s => {
      ui.tabbed(s);
      const at = s.querySelector('[data-at]'),
        again = () => go('settings', back),
        DO = {
          style: () =>
            board(m => {
              const done = () => {
                closeSheet();
                if (s.isConnected && ui.cur === s)
                  s.querySelector('[data-k=style]').lastElementChild.textContent = style();
              };
              m.styles(done);
            }),
          how: () => board(m => m.how(closeSheet)),
          news: () => go('news', again),
          account: () => go('account'),
          join,
          hidden: () => go('hidden'),
          privacy: () => go('privacy'),
          trouble,
          erase,
          center: async b => {
            const { live, text } = await center.open();
            b.firstElementChild.textContent = live ? 'Open Game Center' : 'Sign in to Game Center';
            if (text) toast(text, 5000);
          },
          nap: async b => {
            // iOS asks for permission the first time it is switched on, and never before
            const want = b.getAttribute('aria-checked') !== 'true';
            b.setAttribute('aria-checked', want);
            const yes = want && (await native.mayRemind());
            if (b.getAttribute('aria-checked') !== String(want)) return; // switched back while iOS was asking
            set.nap = yes;
            E.saveNow();
            b.setAttribute('aria-checked', yes);
            at.hidden = !yes;
            remind();
            if (want && !yes)
              toast('Notifications are off for PepperDoku. You can allow them in your iPhone’s Settings.', 5000);
          },
        };
      each(s, '[data-k]', b => {
        const k = b.dataset.k;
        feel('selection', 1);
        if (DO[k]) return DO[k](b);
        set[k] = !set[k];
        if (k === 'music') set.offered = true;
        b.setAttribute('aria-checked', set[k]);
        E.save();
        apply(k);
      });
      each(s, '[data-night]', b => {
        set.night = b.dataset.night;
        E.save();
        feel('selection', 1);
        s.querySelectorAll('[data-night]').forEach(e => e.setAttribute('aria-checked', e === b));
        setNight(set.night);
      });
      each(s, '[data-around]', b => {
        const v = b.dataset.around;
        set.near = v !== '';
        set.fill = v === 'fill';
        set.picked = true;
        E.save();
        people.changed();
        feel('selection', 1);
        s.querySelectorAll('[data-around]').forEach(e => e.setAttribute('aria-checked', e === b));
        s.querySelector('[data-about]').textContent = ABOUT[v];
      });
      each(s, '[data-v]', b => {
        set.napAt = +b.dataset.v;
        E.save();
        feel('selection', 1);
        s.querySelectorAll('[data-v]').forEach(e => e.setAttribute('aria-checked', e === b));
        remind();
      });
      s.querySelectorAll('a.line').forEach(outside);
    },
  };
};
/** What is wrong, picked from a list. Only somebody with an account, who is 13 or older, can add words of their own. */
const WRONG = [
  ['load', 'Something doesn’t load'],
  ['board', 'The board acts up'],
  ['cards', 'Cards or treats are missing'],
  ['sign', 'I can’t sign in'],
  ['look', 'It looks wrong'],
  ['other', 'Something else'],
];
function trouble() {
  const send =
    (what, text = '') =>
    async b => {
      if (b.disabled) return;
      b.disabled = true;
      try {
        await people.trouble(what, text);
        closeSheet();
        toast('Thank you. Somebody will look at it.', 4000);
      } catch (e) {
        b.disabled = false;
        toast(people.why(e), 4000);
      }
    };
  const say = (what, t) => {
    const p = sheet(
      `<h2 class="ask2">${t}</h2><form class="tell" novalidate><textarea maxlength="400" rows="4" aria-label="What happened? You can leave this empty" placeholder="What happened? You can leave this empty."></textarea></form><p>Please leave out names and addresses. We also get your version, screen size and browser.</p>${row('n', 'Never mind')}${row('y', 'Send', '', 'go')}`,
      { n: closeSheet, y: b => send(what, p.querySelector('textarea').value)(b) },
    );
  };
  sheet(
    `<h2 class="ask2">What’s wrong?</h2>${people.on() ? '' : '<p>We also get your version, screen size and browser.</p>'}${WRONG.map(([k, t]) => row(k, t)).join('')}${row('n', 'Never mind', '', 'quiet')}`,
    { n: closeSheet, ...Object.fromEntries(WRONG.map(([k, t]) => [k, people.on() ? () => say(k, t) : send(k)])) },
  );
}
const outside = a => {
  a.onclick = e => {
    feel('light', 1);
    if (native.app) {
      e.preventDefault();
      native.visit(a.getAttribute('href'));
    }
  };
};
const erase = () =>
  sheet(
    `<h2 class="ask2">Erase everything?</h2><p>Your levels, streak, cards and outfits on this device go for good. Nobody can bring them back, not even Pepper.</p>${row('y', 'Erase it all', '', 'sure')}${row('n', 'Keep it', '', 'quiet')}`,
    {
      y: () => {
        closeSheet();
        E.erase();
        home(0);
        toast('All fresh. Level 1 is waiting.');
      },
      n: closeSheet,
    },
  );

VIEW.privacy = (back = () => go('settings')) => ({
  ink: 'leaf',
  cls: 'sign',
  title: 'Privacy',
  note: 'The short version.',
  back,
  body: `<div class="list plain">${top('I can keep a secret', cat('shy', 84, -30), 'leaf')}${[
    ['Your email', 'Only for signing in. Never shown, never sold.'],
    ['Your nickname', 'Other players see it, with your scores, what I wear and three cards. Friends see more.'],
    ['Your birthday', 'Never kept. Only whether you’re old enough.'],
    ['Ads and tracking', 'None.'],
    [
      'Changed your mind?',
      people.on()
        ? 'Delete everything any time under Account.'
        : 'Without an account, your saved game stays on this device.',
    ],
  ]
    .map(([a, b]) => `<div class="line two2"><span>${a}<small>${b}</small></span></div>`)
    .join('')}${people.api ? legal('/privacy', 'The full policy') : ''}</div>`,
  wire: s => s.querySelectorAll('a.line').forEach(outside),
});

VIEW.hidden = () => {
  const names = people.hiddenNames();
  return {
    ink: 'paper',
    title: names.length ? some(names.length, 'hidden player') : 'Nobody',
    note: names.length ? 'You don’t see them. They aren’t told.' : 'You see every player.',
    back: () => go('settings'),
    body: `<div class="list plain">${top('Out of sight', cat('box', 84, -8), 'cobalt')}${names.map((n, i) => `<button class="line" data-i="${i}" aria-label="Show ${esc(n)} again"><span>${esc(n)}</span><small>Show again</small></button>`).join('')}</div>`,
    wire: s =>
      each(s, '[data-i]', (e, i) => {
        feel('light', 1);
        people.show(names[i]);
        go('hidden');
        toast(`${names[i]} is back.`);
      }),
  };
};

/* ---------- Levels: fifty on a page, or fewer where the squares would get too small for a finger, and more than 15,000 of them ---------- */
const SHEET = ['leaf', 'cobalt', 'pink', 'tomato', 'marigold'],
  all = () => Math.max(E.total() || 200, E.S.lvl + 1),
  HEAD = () => 48 + ui.large(12);
/** How many levels a page has, and in how many columns. */
const sheetOf = () => {
  const [W, H] = ui.area(HEAD()),
    cols = W > 1.1 * H && W >= 480 ? 10 : 5,
    per = [50, 40, 30, 20].find(n => ((H - 4) * cols) / n >= 48) || 15;
  return { cols, per, W, H };
};
let shown = 0,
  per_ = '';
/** at: any level on the page to show, or nothing for the next one to play. here: a level to stand on. */
VIEW.levels = (at = E.S.lvl, here) => {
  const { cols, per, W, H } = sheetOf(),
    last = Math.ceil(all() / per) - 1,
    now = Math.floor(E.S.lvl / per),
    page = Math.max(0, Math.min(last, Math.floor(at / per))),
    a = page * per,
    b = Math.min(all(), a + per),
    ink = SHEET[page % 5];
  shown = a;
  per_ = `${cols} ${per}`;
  const perfect = Object.values(E.S.stars).filter(v => v > 2).length,
    pic = E.PICS.find(p => p[0] > E.S.lvl),
    of = Math.min(b, E.S.lvl) - a,
    to = p => go('levels', p * per);
  const tag = i =>
    E.isHard(i) ? '<em aria-hidden="true">Hard</em>' : E.isBig(i) ? '<em aria-hidden="true">Big</em>' : '';
  const cell = i => {
    const { open, stars } = E.levelInfo(i),
      n = i + 1,
      c = n > 9999 ? 'xl' : n > 999 ? 'l' : '';
    return i === E.S.lvl
      ? `<button class="cur ${c}" data-n="${i}" aria-label="Level ${n}, the next one${E.isHard(i) ? ', hard' : E.isBig(i) ? ', a big one' : ''}"><span>${n}</span><img src="${headOf()}" alt=""></button>`
      : open
        ? `<button class="done ${c}" data-n="${i}" aria-label="Level ${n}, ${stars ? `${stars} of 3 hearts` : 'solved'}"><span>${n}</span>${stars ? `<i class="h${stars}" aria-hidden="true"></i>` : ''}</button>`
        : `<button class="far ${c}" aria-disabled="true" data-n="${i}" aria-label="Level ${n}, not open yet${E.isHard(i) ? ', hard' : ''}"><span>${n}</span>${tag(i)}</button>`;
  };
  return {
    ink: 'k',
    title: 'Levels',
    note: pic
      ? `${num(E.S.lvl)} solved. Level ${num(pic[0])} comes with a picture.`
      : `${num(E.S.lvl)} solved${perfect ? `, ${num(perfect)} without a mistake` : ''}. ${num(all())} in all.`,
    back: () => home(0),
    body: `<div class="pg-box"><div class="lv-top" style="--c:${INK(ink)}"><b>${num(a + 1)} to ${num(b)}</b><button class="btn small" data-find>Find a level</button></div><div class="pg"><div class="nums" style="--c:${INK(ink)};--n:${cols};--r:${per / cols}">${b > E.S.lvl ? `<img class="nap" src="${poseOf('curl')}" alt="" style="--at:${((Math.max(0, Math.floor(of / cols)) * cols) / per + 1) * 50}%">` : ''}${Array.from({ length: b - a }, (_, i) => cell(a + i)).join('')}</div></div></div>`,
    acts: ui.arrows(
      page,
      last + 1,
      to,
      page === now
        ? [`Play level ${num(E.S.lvl + 1)}`, () => E.play(), 'go']
        : ['My level', () => ui.turnTo(() => go('levels'), page > now ? -1 : 1)],
    ),
    wire: s => {
      s.querySelector('.nums').onclick = e => {
        const b = e.target.closest('[data-n]');
        if (!b) return;
        const i = +b.dataset.n;
        if (i > E.S.lvl) {
          feel('error');
          return toast(`Solve level ${num(E.S.lvl + 1)} first, then they open one by one.`);
        }
        feel('light', 1);
        E.play(i);
      };
      s.querySelector('[data-find]').onclick = () => {
        feel('light', 1);
        find();
      };
      ui.leaf(s, page, last + 1, to);
      if (here != null) {
        const e = s.querySelector(`[data-n="${here}"]`);
        e?.classList.add('here');
        e?.focus({ preventScroll: true });
      }
      if (!E.total())
        E.ready().then(ok => {
          if (ok && ui.cur === s && shown === a) go('levels', at);
        });
    },
  };
};
ui.onResize(() => {
  if (ui.cur.id !== 'levels') return;
  const { cols, per } = sheetOf();
  if (per_ !== `${cols} ${per}`) go('levels', shown);
});
const find = () => {
  const p = sheet(
    `<h2>Which level?</h2><form class="ask1"><label><span class="vh">Level number</span><input inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" enterkeyhint="go" placeholder="${E.S.lvl + 1}"></label></form>${row('n', 'Never mind')}${row('y', 'Show me', '', 'go')}`,
    { n: closeSheet, y: () => show() },
  );
  const show = () => {
    const n = parseInt(p.querySelector('input').value.replace(/\D/g, ''), 10) || E.S.lvl + 1,
      i = Math.max(0, Math.min(all(), n) - 1);
    closeSheet();
    go('levels', i, i);
  };
  p.querySelector('form').onsubmit = e => {
    e.preventDefault();
    show();
  };
  p.querySelector('input').focus({ preventScroll: true });
};

/* ---------- the daily calendar: every nap so far, also the ones that were missed ---------- */
/** Another month on the same screen. A day keeps its button and only says something else, blank squares come and go: made anew, thirty of them were 40 ms to style and to lay out on a slow phone. */
function relay(c, n) {
  const of = e => {
      const l = [...e.children].slice(8),
        d = l.filter(x => x.textContent);
      return { l, d, lead: l.indexOf(d[0]) };
    },
    a = of(c),
    b = of(n),
    both = Math.min(a.d.length, b.d.length);
  c.firstElementChild.replaceWith(n.firstElementChild); // the arrows
  a.l.slice(a.lead + both).forEach(e => e.remove());
  a.l.slice(0, Math.max(0, a.lead - b.lead)).forEach(e => e.remove());
  a.d[0].before(...b.l.slice(0, Math.max(0, b.lead - a.lead)));
  for (let i = 0; i < both; i++) {
    const o = a.d[i],
      e = b.d[i];
    if (o.tagName !== e.tagName) o.replaceWith(e);
    else
      for (const k of ['class', 'data-day', 'aria-label']) {
        const v = e.getAttribute(k);
        if (v != null && v !== o.getAttribute(k)) o.setAttribute(k, v);
      }
  }
  c.append(...b.l.slice(b.lead + both));
}
function turn(m) {
  const s = $('#month'),
    v = VIEW.month(m),
    b = s.querySelector('.slab b'),
    w = ui.heads(b, [v.title])[0],
    t = document.createElement('div');
  t.innerHTML = v.body;
  for (const q of ['.fit', '.cal']) {
    const e = s.querySelector('.in>' + q),
      k = t.querySelector(':scope>' + q).className;
    if (e.className !== k) e.className = k;
  }
  relay(s.querySelector('.cal'), t.querySelector('.cal'));
  b.textContent = v.title;
  if (w) b.style.fontStretch = w;
  v.wire(s);
  ui.after(() => {
    if (ui.cur === s && !s.contains(document.activeElement)) b.focus({ preventScroll: true });
  });
}
const FIRST = '2026-01-05',
  key = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
  said = {},
  words = (k, o) => (said[o.month + o.day] ??= new Intl.DateTimeFormat('en-US', o)).format(new Date(k + 'T12:00')); // made once: thirty new ones take a slow phone 15 ms
/** The picture of a streak. */
let row1 = null;
const days = k => {
  const by = people.on() && E.S.me.name ? `${E.S.me.name}, the daily` : 'The daily',
    is = k + ui.worn() + by;
  return row1?.is === is
    ? row1.card
    : (row1 = { is, card: postcard({ ink: 'cobalt', big: num(k), title: 'Days in a row', by }) }).card;
};
VIEW.month = m => {
  const today = E.dayKey(),
    M = m || today.slice(0, 7),
    [y, mo] = M.split('-').map(Number),
    len = new Date(y, mo, 0).getDate(),
    lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7,
    k = E.streak(),
    mend = E.mend(),
    done = E.S.daily[today],
    n = naps();
  const move = d => {
      const t = new Date(y, mo - 1 + d, 1);
      turn(key(t.getFullYear(), t.getMonth() + 1, 1).slice(0, 7));
    },
    first = M <= FIRST.slice(0, 7),
    last = M >= today.slice(0, 7),
    tail = (7 - ((lead + len) % 7)) % 7,
    w = `w${(lead + len + tail) / 7}`; // how many weeks: said where it is needed and not on the screen, or every day is styled again when it changes
  const day = d => {
    const q = key(y, mo, d),
      on = E.S.daily[q],
      late = E.S.late[q],
      shut = q > today || q < FIRST,
      name = words(q, { month: 'long', day: 'numeric' });
    return shut
      ? `<span class="f">${d}</span>`
      : `<button data-day="${q}" class="${on ? 'y' : late ? 'l' : ''} ${q === today ? 't' : ''} ${q === mend?.day ? 'm' : ''}" aria-label="${name}${q === today ? ', today' : ''}${on ? `, found in ${clock(dayTime(q, on))}${dayTime(q, on) > on.ms ? `, ${clock(dayTime(q, on) - on.ms)} of it for help, mistakes or time away` : ''}` : late ? ', found later' : q === mend?.day ? ', missed. Find her to mend your streak' : ', not played'}"><span>${d}</span></button>`;
  }; // her head is a background: two things a day and not four, so a slow phone styles the month in half the time
  return {
    ink: 'cobalt',
    title: `${words(M + '-01', { month: 'long' })}${y === +today.slice(0, 4) ? '' : ` ${y}`}`,
    cls: 'month',
    back: () => home(1),
    note: `${seven(n)}<span>${n === 7 ? 'All 7 done: 60 treats' : `${7 - n} more days for 60 treats`}</span>`,
    body: `<span class="fit ${w}"><span>${k ? some(k, 'day') : 'Hello'}</span></span><div class="cal ${w}"><div class="turn"><button data-go="-1" ${first ? 'aria-disabled="true"' : ''} aria-label="The month before"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M21 4L9 16l12 12" fill="none" stroke="currentColor" stroke-width="7"/></svg></button><p>${mend ? `Find ${words(mend.day, { month: 'short', day: 'numeric' })}: ${mend.days} in a row` : 'Tap any day to play it'}</p><button data-go="1" ${last ? 'aria-disabled="true"' : ''} aria-label="The next month"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 4l12 12-12 12" fill="none" stroke="currentColor" stroke-width="7"/></svg></button></div>${[...'MTWTFSS'].map(d => `<i aria-hidden="true">${d}</i>`).join('')}${'<span class="f"></span>'.repeat(lead)}${Array.from({ length: len }, (_, i) => day(i + 1)).join('')}${'<span class="f"></span>'.repeat(tail)}</div>`,
    acts: [
      [done ? 'Play it again' : E.S.cur.d?.id === today ? 'Keep playing' : 'Play today’s', () => E.playDaily(), 'go'],
      ...(people.api ? [['Leaderboard', () => go('table', 'day')]] : []),
      ...(k > 1 && !people.young()
        ? [
            [
              'Share',
              () => days(k).send(`${some(k, 'day')} in a row in PepperDoku. Come and find Pepper with me?`, 'month'),
            ],
          ]
        : []),
    ],
    wire: s => {
      const b = k > 1 && !people.young() && s.querySelector('.acts button:last-child');
      if (b)
        b.onpointerdown = () => {
          days(k).picture();
        };
      /* drawn once a finger is on it */ const c = s.querySelector('.cal'),
        t = s.querySelector('.cal .t');
      if (t) c.scrollTop = t.offsetTop + t.offsetHeight - c.clientHeight;
      /* on a small screen the month scrolls */ each(s, '[data-day]', b => {
        feel('light', 1);
        b.dataset.day === today ? E.playDaily() : E.playLate(b.dataset.day);
      });
      each(s, '[data-go]', b => {
        if (b.getAttribute('aria-disabled')) return;
        feel('selection', 1);
        move(+b.dataset.go);
      });
    },
  };
};

/* ---------- endless: a new board of the size and kind you like ---------- */
const TIERS = [
  [2, 'Easy'],
  [3, 'Medium'],
  [4, 'Hard'],
];
VIEW.endless = () => {
  const e = E.S.endless,
    c = E.S.cur.e?.lv,
    seg = (k, list, name) =>
      `<div class="seg" role="radiogroup" aria-label="${name}">${list.map(([v, t, l]) => `<button role="radio" data-e="${k}" data-v="${v}" aria-checked="${e[k] === v}" ${l ? `aria-label="${l}"` : ''}>${t}</button>`).join('')}</div>`,
    best = () =>
      E.S.fast[e.n]
        ? `Your quickest ${e.n} by ${e.n} took ${clock(E.S.fast[e.n])}.`
        : `A new ${e.n} by ${e.n}, just for you.`;
  return {
    ink: 'pink',
    title: 'Endless',
    note: best(),
    back: () => home(),
    body: `<div class="list plain">${top('Endless', topper('yarn', 88, -18), 'pink')}<h3 class="cap">How big</h3>${seg(
      'n',
      E.SIZES.map(n => [n, `${n}<small>by ${n}</small>`, `${n} by ${n}`]),
      'How big',
    )}<h3 class="cap">How hard</h3>${seg('tier', TIERS, 'How hard')}<div class="line"><span>Puzzles solved</span><b>${num(e.won)}</b></div></div>`,
    acts: c
      ? [
          [`Carry on, ${c.n} by ${c.n}`, () => E.playEndless(), 'go'],
          ['New board', () => E.playEndless(true)],
        ]
      : [['Play', () => E.playEndless(true), 'go']],
    wire: s => {
      let t = setTimeout(E.bakeEndless, 700);
      /* not before the page lies still */ const soon = () => {
        clearTimeout(t);
        t = setTimeout(() => ui.cur === s && E.bakeEndless(), 400);
      };
      each(s, '[data-e]', b => {
        e[b.dataset.e] = +b.dataset.v;
        E.save();
        feel('selection', 1);
        s.querySelectorAll(`[data-e=${b.dataset.e}]`).forEach(q => q.setAttribute('aria-checked', q === b));
        s.querySelector('.slab i').textContent = best();
        soon();
      });
    },
  };
};

/* ---------- the picture album: one for every milestone ---------- */
VIEW.pictures = open => {
  const P = E.PICS,
    have = P.filter(p => E.S.lvl >= p[0]).length,
    nx = P.find(p => E.S.lvl < p[0]),
    [W, H] = ui.area(0, false),
    n = [3, 4, 5, 6, 7, 8]
      .map(n => [n, Math.abs(Math.log(W / n / (H / Math.ceil(P.length / n))))])
      .sort((a, b) => a[1] - b[1])[0][0];
  return {
    ink: 'k',
    title: 'Pictures',
    note: `You have ${have} of ${P.length}. You get them by solving levels.${nx ? ` The next one comes at level ${num(nx[0])}.` : ''}`,
    back: () => home(),
    body: `<div class="pics" style="--n:${n}">${P.map(([at, name], i) => (E.S.lvl >= at ? `<button data-p="${i}" aria-label="${name}"><img decoding="async" src="${albumThumb(i + 1)}" alt=""></button>` : `<div aria-label="A picture at level ${num(at)}" role="img"><b>${num(at)}</b><span>Level</span></div>`)).join('')}</div>`,
    wire: s => {
      const big = i => {
        sheet(
          `<div class="pic1"><img src="${albumPicture(i + 1)}" alt="Pepper: ${P[i][1]}"></div><h2>${P[i][1]}</h2>${row('ok', 'Lovely', '', 'quiet')}`,
          { ok: closeSheet },
          { ink: 'k' },
        );
      };
      each(s, '[data-p]', b => {
        feel('light', 1);
        big(+b.dataset.p);
      });
      if (open != null && P[open] && E.S.lvl >= P[open][0]) big(+open);
    },
  };
};
ui.onResize(() => {
  if (ui.cur.id === 'pictures' && $('#sheet').hidden) go('pictures');
});
