// A new player's first screen, the letter an update brings, the quick tour over the real home screen, and Pepper's free packs.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { early } from '../../state/first-steps.js';
import * as ui from '../../ui/screens.js';
import { join, frame, have } from '../account/sign-in-steps.js';
import { NEWS, items, newcomer, read, unread, word } from '../news/news.js';
import { outfitPicture } from '../../art.js';
const { $, VIEW, INK, go, home, toast, feel, head, pep, cat, pager, each, worn } = ui;

const low = n => word(n).toLowerCase();

/* ---------- the first visit ---------- */
VIEW.hello = () => ({
  ink: 'tomato',
  cls: 'hello',
  title: 'PepperDoku',
  note: 'Find where Pepper naps. A logic puzzle with no ads, real players only, and levels that never repeat.',
  back: null,
  body: `<button class="poster" aria-label="Play"><span class="fit"><span>Hello</span></span>${pep('none')}</button>`,
  acts: [
    ['Play', start, 'go'],
    ...(people.api && !people.young() && !people.on()
      ? [
          [
            'Sign in',
            () =>
              join(
                () => home(0),
                () => go('hello'),
              ),
          ],
        ]
      : []),
  ],
  wire: s => each(s, '.poster', start),
});
let starting = false; /** The very first board. shared-link.js starts it as well. */
export async function start() {
  if (starting) return;
  starting = true;
  if (!E.S.lvl && !people.on()) {
    E.S.intro = true;
    E.S.set.fill = true;
    E.save();
  }
  try {
    await E.play(0);
  } finally {
    starting = false;
  }
}

/* ---------- the letter ---------- */
/** What came with the newest version, first her free packs. Only what is true for this player: nobody reads about packs they didn't get. Every line opens what it is about. */
const about = i => (i.tour ? `${have()} came along.` : i.text);
let told = -1; // the free packs the open letter speaks of
const BIG = NEWS.find(n => n.letter); // smaller versions since then only show up under News
const TEASE = NEWS.slice(0, NEWS.indexOf(BIG)).find(n => n.tease),
  teased = () => (TEASE ? items(TEASE) : []);
VIEW.update = () => {
  const L = [...items(BIG), ...teased()];
  told = cards.free;
  return {
    ink: 'tomato',
    cls: 'sign letter',
    title: BIG.letter.title,
    note: BIG.letter.note || 'Shall I show you round? It’s quick.',
    back: null,
    body: `<div class="list plain"><div class="acchead" style="--c:${INK('tomato')}"><span class="fit"><span>New!</span></span>${cat('mail', 92, -34, 50)}</div>${L.map(i => `<button class="line two2"><span>${i.name}<small>${about(i)}</small></span></button>`).join('')}<p class="fine">Love, Pepper</p></div>`,
    acts: [
      [
        'Show me',
        () => {
          read();
          (BIG.letter.go || tour)();
        },
        'go',
      ],
      ['Later', later],
    ],
    wire: s => {
      ui.setBack('update', () => (from === 'news' ? go('news') : later()));
      each(s, '.line', (e, k) => {
        read();
        if (L[k].tour) tour();
        else L[k].go();
      });
    },
  };
};
let from = '';
ui.onShow((id, was) => {
  if (id === 'update') from = was;
}); // the back button leads there
const later = () => {
  put(BIG.v);
  home(0);
  if (unread().some(n => n.letter)) toast('The letter waits in the Menu, under News.');
};
// The packs come from the server a moment after the start. A letter that is open already gets the line then, and the lines keep their place.
for (const k of ['people', 'cards', 'saved'])
  E.on(k, () => {
    if (ui.cur.id !== 'update' || told === cards.free || !$('#sheet').hidden) return;
    const y = $('#update .list').scrollTop;
    go('update');
    $('#update .list').scrollTop = y;
  });
// "Later" is for this device only: the dot on News stays, but the letter doesn't jump out again.
const LATER = 'pepperdoku-later',
  put = v => {
    try {
      localStorage.setItem(LATER, v);
    } catch {}
  },
  put0 = () => {
    try {
      return localStorage.getItem(LATER);
    } catch {
      return '';
    }
  };

/** Somebody with an account whose free packs this device hasn't heard of yet: the letter waits for them, but not for long. */
const packed = () =>
  people.on() && !E.S.packs.keys && navigator.onLine !== false
    ? Promise.race([people.packs(), new Promise(r => setTimeout(r, 1800))])
    : null;
/** What the home screen should start with: 'hello', 'update' or nothing. Main asks once, when the page is up and no friend's link is open. */
export async function greet() {
  if (newcomer()) {
    read();
    let kept = false;
    try {
      kept = JSON.parse(localStorage.getItem('pepperdoku1')).seen === E.VERSION;
    } catch {}
    if (!kept) return '';
    go('hello');
    return 'hello';
  } // a browser that saves nothing would be greeted every time, so it isn't
  if (!unread().some(n => n.letter)) {
    if (!unread().includes(TEASE) || !teased().length || on) return '';
    go(TEASE.tease);
    return TEASE.tease;
  }
  if (put0() === BIG.v) return '';
  await packed();
  if (ui.cur.id !== 'home' || !$('#sheet').hidden || E.G || on) return ''; // they are doing something already: the letter waits under News, and for the next start
  go('update');
  return 'update';
}

/* ---------- 1v1, the first time ---------- */
const side = (k, o, ink, name) =>
  `<div class="half ${k}" style="--c:${INK(ink)}">${pep(o)}<span class="fit"><span>${name}</span></span></div>`;
/** Two Peppers face to face. A tap on a button counts as read, so somebody who closes the game first sees it again. */
VIEW.duel = () => {
  const me = worn(),
    done = fn => () => {
      read();
      fn();
    };
  return {
    ink: 'k',
    cls: 'duel',
    title: '1v1 is here',
    note: 'Race a friend on the same board. You pick the size, how hard it is and how it looks.',
    back: done(() => home()),
    body: `<div class="split">${side('a', me === 'pirate' ? 'bee' : 'pirate', 'leaf', 'Friend')}${side('b', me, 'marigold', 'You')}<span class="fit num"><span>1v1</span></span></div>`,
    acts: [
      ['Race a friend', done(() => go('rivals')), 'go'],
      ['Later', done(() => home())],
    ],
  };
};

/* ---------- the tour, over the real posters ---------- */
const STOPS = {
  level: ['Swipe', () => 'Every part of the game is a poster now. Swipe sideways, or tap a button at the bottom.'],
  daily: [
    'Streak',
    () =>
      `${E.streak() > 1 ? `${E.streak()} days in a row, and not one got lost. ` : ''}The daily pays 15 treats now, a whole pack.`,
  ],
  modes: [
    'Modes',
    () =>
      `Rush${people.duels && !people.young() ? ', Endless, 1v1 and Hardcore' : ', Endless and Hardcore'} live here.${E.S.rush.best ? ' Your best Rush came along too.' : ''}`,
  ],
  cards: ['Cards', () => 'All of yours are here, repainted. Packs hold five now, and each kind opens in its own way.'],
  outfits: ['Outfits', () => 'I dress up now. Outfits are rare, and each one changes the whole game’s color.'],
  friends: [
    'Friends',
    () =>
      people.young() || !people.api
        ? 'See who found me fastest.'
        : 'Race your friends every week. Nobody gets on your list until you say yes.',
  ],
};
let on = false,
  at = -1,
  seen = new Set(),
  bar = null,
  tick = 0;
const posters = () => [...pager.children],
  kind = i => Object.keys(STOPS).find(k => posters()[i].classList.contains('p-' + k)),
  way = () =>
    posters()
      .map((_, i) => i)
      .filter(kind);
const where = () => {
  cancelAnimationFrame(tick);
  tick = requestAnimationFrame(() => {
    const i = Math.round(pager.scrollLeft / (pager.clientWidth || 1));
    if (on && i !== at) stop(i);
  });
};
export const touring = () => on;
export function tour() {
  if (E.S.intro) {
    E.S.intro = false;
    E.save();
    ui.posters();
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'tour';
    $('#home').append(bar);
  }
  seen = new Set();
  on = true;
  at = -1;
  $('#home').classList.add('has', 'touring');
  bar.hidden = false;
  home(0);
  pager.addEventListener('scroll', where, { passive: true });
  stop(0);
}
function stop(i) {
  if (!on || !kind(i)) return;
  at = i;
  seen.add(i);
  const [t, n] = STOPS[kind(i)],
    W = way(),
    left = W.filter(k => !seen.has(k)),
    nx = left.find(k => k > i) ?? left[0],
    gift = cards.free > 0;
  bar.innerHTML = `<div class="slab" role="status"><b>${t}</b><i>${n()}</i></div><span class="pips2" role="img" aria-label="${seen.size} of ${W.length}">${W.map(k => `<i class="${seen.has(k) ? 'on' : ''}"></i>`).join('')}</span><div class="acts"><button class="go">${nx != null ? (i ? 'Next' : 'Next poster') : gift ? 'And a present' : 'Done'}</button>${nx != null ? '<button>Skip</button>' : ''}</div>`;
  bar.classList.toggle('first', i === 0);
  const home = $('#home'),
    sl = bar.querySelector('.slab');
  home.style.removeProperty('--more');
  const over = sl.scrollHeight - sl.clientHeight;
  if (over > 1 && !ui.land.matches) home.style.setProperty('--more', over + 'px');
  ui.refit(home);
  head(sl.querySelector('b'));
  const [a, b] = bar.querySelectorAll('button');
  a.onclick = () => {
    feel('light', 240);
    if (nx == null) finish();
    else {
      ui.home(nx);
      stop(nx);
    }
  };
  if (b) b.onclick = () => finish(true);
}
function finish(skip) {
  end();
  const n = cards.free;
  if (!skip && n > 0) return go('gift');
  home(0);
  if (n > 0) toast(n > 1 ? `Your ${low(n)} free packs are under Cards.` : 'Your free pack is under Cards.');
}
/** Also for anything that leaves the home screen in the middle of it. */
export function end() {
  if (!on) return;
  on = false;
  pager.removeEventListener('scroll', where);
  $('#home').classList.remove('has', 'touring');
  bar.hidden = true;
  bar.innerHTML = '';
  $('#home').style.removeProperty('--more');
  ui.posters();
  ui.refit($('#home'));
}

/* ---------- free packs ---------- */
VIEW.gift = () => {
  const n = cards.free || (early(8) && cards.can(0) ? 1 : 0);
  if (!n) {
    home(3);
    return null;
  }
  return {
    ink: 'leaf',
    cls: 'gift',
    title: n > 1 ? `${word(n)} on me` : E.S.lvl < 2 || early(8) ? 'Your first pack' : 'One on me',
    note: early(8)
      ? 'Five cards of me, to keep. Play more and you find more.'
      : n > 1
        ? `${word(n)} free packs, for being here early. Open one now, keep the rest.`
        : 'A free pack. Go on, open it.',
    back: () => {
      home(3);
      toast(n > 1 ? 'Your free packs are waiting here.' : 'Your free pack is waiting here.');
    },
    body: `<div class="step"><div class="top"><span class="fit rword"><span>For you</span></span><img class="present" src="${outfitPicture('wsnow')}" alt="A pack of cards"></div></div>`,
    acts: [
      early(8)
        ? ['Open it', () => ui.need('shop').then(m => m?.present()), 'go']
        : ['Open one', () => go('packs', 0), 'go'],
    ],
    wire: () => {
      if (early(8))
        ui.lazy('shop')
          .then(m => m.wrap())
          .catch(() => {});
    },
  };
};
