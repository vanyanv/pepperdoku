// Signing up and signing in, one screen per step, the account, and the moments Pepper asks a player without one to join.
// "Not now" and the corner are always there (where there is no corner, the phone's back button does the same as the button that says no), and the game goes on either way. account.js does the talking; these are only the screens.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { item } from '../../data/pieces.js';
import { GIFT_UNTIL, word } from '../news/news.js';
import { early } from '../../state/first-steps.js';
import * as ui from '../../ui/screens.js';
import { outfitPicture } from '../../art.js';
const {
  $,
  app,
  VIEW,
  INK,
  go,
  home,
  sheet,
  closeSheet,
  row,
  toast,
  feel,
  each,
  refit,
  esc,
  pep,
  cat,
  some,
  calm,
  onShow,
  poseOf,
  moves,
} = ui;

export const num = n => (Number(n) || 0).toLocaleString('en-US');
export const owned = () => cards.found;
const list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
/** What a player has to lose, in words: "Level 31, 12 cards and 8 days". */
export const have = () => {
  const c = owned(),
    d = E.streak();
  return list([`Level ${num(E.S.lvl + 1)}`, c > 0 && some(c, 'card'), d > 1 && `${num(d)} days`].filter(Boolean));
};
/** A big word, Pepper under it, and the white field for typing with room for what went wrong. */
export const frame = (word, art, form = '') =>
  `<div class="step"><div class="top"><span class="fit rword"><span>${word}</span></span>${art}</div>${form.startsWith('<dl') ? form : form && `<form class="form" novalidate><p class="err" role="alert" hidden></p>${form}<button hidden></button></form>`}</div>`;

/* ---------- what comes later than its page ---------- */
export const frames = n =>
  new Promise(r => {
    const f = () => (n-- > 0 ? requestAnimationFrame(f) : r());
    f();
  });
let since = -1e9;
onShow(() => {
  since = performance.now();
}, true);
/** Resolves when the screen and everything on it lies still, and the one under it is away. What a server answers waits for that. It goes by the clock: to ask what still moves would make the browser style the page while it does. */
export const settled = async () => {
  let ms,
    late = false;
  while ((ms = since + (moves.on ? 660 : 280) - performance.now()) > 0) {
    late = true;
    await new Promise(r => setTimeout(r, ms));
  }
  if (late) await frames(1);
};

/* ---------- a step with a form ---------- */
const here = id => ui.cur.id === id;
const NEXT = [
  [/already has that name/, ' Try another one.'],
  [/doesn’t look right/, ' Check it and try again.'],
  [/code has run out/, ''],
  [/has 6 digits/, ' Type all of them.'],
];
/** Every message says what to do next, also the server's short ones. */
const hint = e => {
  const t = people.why(e);
  return t + (NEXT.find(([r]) => r.test(t))?.[1] || '');
};
/** Pepper is puzzled and says what to do next. */
export function oops(s, t, el) {
  const e = s.querySelector('.err'),
    w = s.querySelector('.who');
  e.textContent = t;
  e.hidden = false;
  if (w && !w.dataset.was) w.dataset.was = w.getAttribute('src');
  if (w) w.src = poseOf('puzzled');
  feel('error', 1);
  refit(s);
  if (!calm.matches)
    s.querySelector('.form').animate(
      [
        { transform: 'none' },
        { transform: 'translateX(-10px)' },
        { transform: 'translateX(9px)' },
        { transform: 'none' },
      ],
      { duration: 220, easing: 'ease-in-out' },
    );
  el?.focus({ preventScroll: true });
}
export function better(s) {
  const e = s.querySelector('.err'),
    w = s.querySelector('.who');
  if (e.hidden) return;
  e.hidden = true;
  if (w?.dataset.was) {
    w.src = w.dataset.was;
    delete w.dataset.was;
  }
  refit(s);
}
/** The field answers Enter and forgets the last mistake as soon as somebody types. The keyboard comes up where phones allow it. */
export function typed(s, send) {
  const f = s.querySelector('form'),
    i = f.querySelector('input');
  f.onsubmit = e => {
    e.preventDefault();
    send();
  };
  f.addEventListener('input', () => better(s));
  i.focus({ preventScroll: true });
  return i;
}
let busy = false;
/** One request at a time. The button says what is happening, and is itself again after a mistake. fn may have left the screen when it's done. */
export async function wait(s, label, fn, el) {
  if (busy) return;
  busy = true;
  const b = s.querySelector('.acts .go'),
    was = b.textContent;
  b.textContent = label;
  b.setAttribute('aria-disabled', 'true');
  try {
    await fn();
  } catch (e) {
    if (!s.inert && !s.hidden) e?.young ? go('young') : oops(s, hint(e), el);
  } finally {
    busy = false;
    if (b.isConnected) {
      b.textContent = was;
      b.removeAttribute('aria-disabled');
    }
  }
}

/* ---------- the way through ---------- */
let after = null,
  from = null; // after: runs once somebody is signed in. after.quiet: the same without leaving the screen, for somebody who goes elsewhere first. from: where the corner leads, the screen that asked
const leave = () => {
  const f = from;
  after = from = null;
  f ? f() : home();
};
/** Starts signing up or in at the right step, or goes straight on when there is nothing to do. back: where "no" leads, home without it. */
export async function join(then, back) {
  if (people.on() && E.S.me.name) return then ? then() : go('account');
  after = then || null;
  from = back || null;
  if (people.on()) return go('nick');
  if (!people.api) return leave();
  const was = ui.cur.id,
    to = await people.prepare();
  if (ui.cur.id === was) go(to);
}
// The iPhone may answer the age question itself, a moment later. Then the screen moves on.
E.on('people', () => {
  if (!people.on() && (here('age') || here('email')) && !busy) {
    const to = people.entry();
    if (to !== ui.cur.id) go(to);
  }
});

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
VIEW.age = () => {
  const year = new Date().getFullYear(),
    next = () => {
      const s = $('#age'),
        m = s.querySelector('[data-m]'),
        y = s.querySelector('[data-y]'),
        d = new Date();
      if (!m.value || !y.value) return oops(s, 'Pick a month and a year first.', m.value ? y : m);
      if ((d.getFullYear() - y.value) * 12 + d.getMonth() - m.value < 0)
        return oops(s, 'That month hasn’t come yet. Pick the one you were born in.', m);
      sheet(
        `<h2 class="ask2">${MONTHS[m.value]} ${esc(y.value)}?</h2>${row('n', 'Change it')}${row('y', 'That’s right', '', 'go')}`,
        {
          n: closeSheet,
          y: () => {
            closeSheet();
            try {
              go(people.age(y.value, m.value));
            } catch (e) {
              oops(s, hint(e), m);
            }
          },
        },
      );
    };
  return {
    ink: 'pink',
    cls: 'sign',
    title: 'Born when?',
    note: 'Friends and sign-up have an age rule. I only remember if you’re old enough.',
    back: leave,
    body: frame(
      'I’m not looking',
      cat('shy', 96, -30),
      `<div class="two"><label><span class="vh">Month</span><select data-m autocomplete="off"><option value="">Month</option>${MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join('')}</select></label><label><span class="vh">Year</span><select data-y autocomplete="off"><option value="">Year</option>${Array.from({ length: 110 }, (_, i) => `<option>${year - i}</option>`).join('')}</select></label></div>`,
    ),
    acts: [['Next', next, 'go']],
    wire: s => {
      const f = s.querySelector('form');
      f.onsubmit = e => {
        e.preventDefault();
        next();
      };
      f.onchange = () => better(s);
      ui.after(() => {
        if (here('age') && $('#sheet').hidden) s.querySelector('.slab b').focus({ preventScroll: true });
      });
    },
  };
};
VIEW.young = () => ({
  ink: 'leaf',
  cls: 'sign',
  title: 'Just play',
  note: 'No account yet, and that’s okay. It all stays on this device.',
  back: null,
  body: frame('No name needed', cat('party', 112, -34)),
  acts: [['Let’s play', leave, 'go']],
  wire: () => ui.setBack('young', leave),
});

let email = '';
VIEW.email = () => {
  const send = () => {
    const s = $('#email'),
      i = s.querySelector('input'),
      v = i.value.trim();
    if (!v) return oops(s, 'Type your email first.', i);
    if (!/^\S+@\S+\.\S{2,}$/.test(v)) return oops(s, 'That doesn’t look like an email yet. Check it and try again.', i);
    wait(
      s,
      'Sending…',
      async () => {
        await people.sendCode(v);
        email = v;
        if (here('email')) go('code');
      },
      i,
    );
  };
  return {
    ink: 'marigold',
    cls: 'sign',
    title: 'Your email',
    note: `We send you a code. You don’t need a password.${E.S.packs.log ? ' If your account has cards already, those stay, and packs opened here turn back into treats.' : ''}`,
    back: leave,
    body: frame(
      'Hello you',
      cat('wave', 108, -52),
      `<label class="big"><span class="vh">Your email</span><input type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="200" placeholder="you@example.com" value="${esc(email)}"></label>`,
    ),
    acts: [
      ['Send my code', send, 'go'],
      ['Privacy', () => go('privacy', () => go('email'))],
    ],
    wire: s => {
      typed(s, send);
    },
  };
};

VIEW.code = () => {
  const six = i => i.value.replace(/\D/g, '').slice(0, 6),
    draw = s => {
      const v = six(s.querySelector('input'));
      s.querySelectorAll('.six i').forEach((e, k) => {
        e.textContent = v[k] || '';
        e.className = k === v.length ? 'at' : '';
      });
      return v;
    };
  const enter = () => {
    const s = $('#code'),
      i = s.querySelector('input'),
      v = six(i);
    if (busy) return;
    if (v.length < 6) return oops(s, 'Type all six digits from the email.', i);
    wait(
      s,
      'One moment…',
      async () => {
        let r;
        try {
          r = await people.enterCode(v);
        } catch (e) {
          if (e.no) i.value = '';
          draw(s);
          throw e;
        }
        if (here('code') || r.other) r.isNew ? go('nick') : go('hi', true);
      },
      i,
    );
  };
  const again = b => {
    const s = $('#code');
    if (busy || people.wait() > 0) return;
    busy = true;
    b.setAttribute('aria-disabled', 'true');
    people
      .sendCode(email)
      .then(
        () => {
          better(s);
          toast('A new code is on its way.');
        },
        e => {
          if (here('code')) oops(s, hint(e));
        },
      )
      .finally(() => {
        busy = false;
      });
  };
  return {
    ink: 'cobalt',
    cls: 'sign',
    title: 'Six digits',
    note: `<span class="em">${mail(email)}</span>Not there? Look in junk.`,
    back: () => go('email'),
    body: frame(
      'You’ve got mail',
      cat('mail', 104, -46),
      `<label class="six"><span class="vh">The six digits</span><input name="code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" autocorrect="off" spellcheck="false" enterkeyhint="done">${'<i></i>'.repeat(6)}</label>`,
    ),
    acts: [
      ['Let me in', enter, 'go'],
      ['New code', again],
    ],
    wire: s => {
      const i = typed(s, enter),
        nb = s.querySelectorAll('.acts button')[1];
      draw(s);
      i.oninput = () => {
        const v = draw(s);
        if (i.value !== v) i.value = v;
        feel('selection', 1);
        if (v.length === 6) enter();
      }; // no maxlength: a pasted "482 913" is longer than six
      i.onpaste = e => {
        const v = /\d{3}\s?\d{3}/.exec(e.clipboardData?.getData('text') || '')?.[0];
        if (!v) return;
        e.preventDefault();
        i.value = v;
        i.dispatchEvent(new Event('input', { bubbles: true }));
      }; // the whole email may be on the clipboard
      const count = () => {
          if (!nb.isConnected || !here('code')) return clearInterval(t);
          const w = people.wait(),
            text = w > 0 ? `New code 0:${String(w).padStart(2, '0')}` : 'New code';
          if (nb.textContent !== text) nb.textContent = text;
          if (w > 0 || !busy) nb.setAttribute('aria-disabled', w > 0);
        },
        t = setInterval(count, 500);
      count();
    },
  };
};

// Two words and at most 14 letters, so there are enough for everybody. Once one was taken, a number goes along.
const A = 'Sofa Blanket Moon Captain Sock Toast Midnight Box Sleepy Cozy Cloud Pillow Sunny Velvet Pocket Snack'.split(
    ' ',
  ),
  B = 'Pirate Thief Whisker Nap Hunter Paws Loaf Inspector Tiger Dreamer Bandit Star Yawn Scout'.split(' ');
let taken = false;
const pick = a => a[(Math.random() * a.length) | 0],
  random = () => {
    for (;;) {
      const n = pick(A) + pick(B) + (taken ? (2 + Math.random() * 97) | 0 : '');
      if (n.length <= 14) return n;
    }
  };
VIEW.nick = (change = false) => {
  const save = () => {
    const s = $('#nick'),
      i = s.querySelector('input'),
      n = i.value.trim();
    if (n.length < 2) return oops(s, 'Type a nickname first, or tap Pick one.', i);
    if (change && n === E.S.me.name) return go('account');
    wait(
      s,
      'One moment…',
      async () => {
        try {
          await people.setName(n);
        } catch (e) {
          taken ||= /already has/.test(e.message);
          throw e;
        }
        if (!here('nick')) return;
        if (change) {
          go('account');
          toast('Nickname changed.');
        } else go('hi');
      },
      i,
    );
  };
  return {
    ink: 'tomato',
    cls: 'sign',
    title: 'Your nickname',
    note: 'The only thing about you that other players see.',
    back: change ? () => go('account') : leave,
    body: frame(
      'Who’s this?',
      `<img class="who fitted" src="${outfitPicture('detective')}" alt="" style="--w:152;--y:-88;--x:51.6%">`,
      `<label class="big"><span class="vh">Your nickname</span><input name="nickname" maxlength="14" autocomplete="nickname" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Up to 14 letters" value="${esc(change ? E.S.me.name : '')}"></label>`,
    ),
    acts: [
      ['That’s me', save, 'go'],
      [
        'Pick one',
        () => {
          if (busy) return;
          const s = $('#nick'),
            i = s.querySelector('input');
          i.value = random();
          better(s);
          feel('selection');
        },
      ],
    ],
    wire: s => {
      typed(s, save);
    },
  };
};
let gave = -1; // the free packs the open welcome speaks of. They come from the server a moment after signing in
VIEW.hi = back => {
  const n = (gave = cards.free),
    on = f => () => {
      after = from = null;
      f();
    };
  return {
    ink: back ? 'cobalt' : 'leaf',
    cls: 'sign',
    title: back ? 'All here' : 'All safe',
    note: `${have()} ${back ? 'came back with you.' : 'will follow you to any phone.'}${n ? ` ${word(n)} free ${n === 1 ? 'pack' : 'packs'} from me, too.` : ''}`,
    back: null,
    body: frame(back ? 'Hi again' : `Hi, ${esc(E.S.me.name)}`, cat('party', 118, -30)),
    acts: [
      [after ? 'Carry on' : 'Play', on(after || (() => home(0))), 'go'],
      ...(n
        ? [
            [
              n === 1 ? 'Free pack' : 'Free packs',
              on(
                (quiet => () => {
                  go('gift');
                  quiet?.();
                })(after?.quiet),
              ),
            ],
          ]
        : []),
    ],
    wire: s => {
      s.dataset.back = back ? 1 : '';
      ui.setBack('hi', on(after || (() => home(0))));
    },
  };
};
ui.onShow(id => {
  if (id === 'hi') feel('success', 1);
});
for (const k of ['people', 'saved'])
  E.on(k, () => {
    if (here('hi') && gave !== cards.free) go('hi', !!ui.cur.dataset.back);
  });

/* ---------- the account ---------- */
VIEW.account = () => {
  const m = people.me();
  if (!m.on) {
    setTimeout(join);
    return null;
  }
  return {
    ink: 'leaf',
    cls: 'sign',
    title: 'Account',
    note: E.S.acct.dirty ? 'The last bit gets saved as soon as you’re online.' : 'Everything is saved.',
    back: () => home(),
    body: `<div class="list plain"><div class="acchead" style="--c:${INK('leaf')}"><span class="fit"><span>${esc(m.name || 'Hello')}</span></span>${pep()}</div><button class="line" data-k="name"><span>Nickname</span><small>${esc(m.name || 'Pick one')}</small></button><div class="line"><span>Email</span><small class="addr">${mail(m.email)}</small></div>${m.boss ? '<button class="line" data-k="review"><span>Look after the leaderboard</span></button>' : ''}${m.suits ? `<button class="line two2" data-k="suits" role="switch" aria-checked="${m.lent}"><span>Try every outfit</span><span class="sw"></span></button>` : ''}<button class="line" data-k="out"><span>Sign out</span></button><button class="line" data-k="others"><span>Sign out other devices</span></button><button class="line" data-k="del"><span>Delete my account</span></button><p class="fine">Your email is only for signing in. No newsletters, and nobody else ever sees it.</p></div>`,
    wire: s =>
      each(s, '[data-k]', e =>
        ({
          name: () => go('nick', !!m.name),
          review: () => go('review'),
          suits: () => {
            people.lend(!m.lent);
            if (cards.wear === 'none') cards.setWear('none');
            /* a borrowed one goes back, for everybody who looks */ ui.dress();
            go('account');
            $('#account [data-k=suits]').focus({ preventScroll: true });
          },
          out,
          others,
          del,
        })[e.dataset.k](),
      ),
  };
};
/** A question with one answer that takes a moment. What goes wrong is said in the sheet, which stays. */
export function sure(h, p, yes, no, fn, cls = '') {
  let doing = false;
  sheet(
    `<h2 class="ask2">${h}</h2><p data-p role="status">${p}</p>${row('y', yes, '', cls)}${row('n', no, '', 'quiet')}`,
    {
      n: () => {
        if (!doing) closeSheet();
      },
      y: async b => {
        if (doing) return;
        doing = true;
        const t = b.firstElementChild,
          was = t.textContent,
          say = b.closest('#panel').querySelector('[data-p]');
        t.textContent = 'One moment…';
        try {
          await fn();
        } catch (e) {
          doing = false;
          if (b.isConnected) {
            t.textContent = was;
            say.textContent = people.why(e);
            feel('error', 1);
          } else toast(people.why(e), 4500);
        }
      },
    },
  );
}
const out = () =>
  sure(
    'Sign out?',
    'Everything stays on your account. Sign in again and it all comes back.',
    'Sign out',
    'Stay',
    async () => {
      await people.signOut();
      email = '';
      go('hello');
      toast('Signed out. Your game is waiting on your account.', 4000);
    },
  );
const others = () =>
  sure(
    'Sign out everywhere else?',
    'Only this device stays signed in. What the others have on them stays there.',
    'Sign them out',
    'Cancel',
    async () => {
      const n = await people.signOutOthers();
      closeSheet();
      toast(n ? `${some(n, 'other device')} signed out.` : 'No other device was signed in.', 4000);
    },
  );
E.on('adopt', () => {
  for (const i of ['email', 'code', 'nick', 'account']) if (ui.cur.id !== i) $('#' + i)?.replaceChildren();
}); // another player's address doesn't linger
const del = () =>
  sure(
    'Delete everything?',
    `Your scores, friends, email and progress go for good: ${have()}. Nobody can bring them back, not even Pepper.`,
    'Delete it all',
    'Keep it',
    async () => {
      await people.erase();
      email = '';
      go('gone');
    },
    'sure',
  );
const mail = e => esc(e).replace('@', '@<wbr>'); // a long address breaks there first
VIEW.gone = () => ({
  ink: 'marigold',
  cls: 'sign',
  title: 'All deleted',
  note: 'Your scores, friends and email are gone too. You can still play, starting fresh.',
  back: null,
  body: frame('Bye for now', cat('yarn', 112, -22)),
  acts: [['Start fresh', () => go('hello'), 'go']],
  wire: () => ui.setBack('gone', () => go('hello')),
});

/* ---------- Pepper asks: once after level 3, and when a pack held something rare ---------- */
const LEVELS = 3,
  RARE = 3; // from this many levels on she asks, and this many rare finds at most, one a day
const J = () => E.S.join,
  can = () => people.api && !people.on() && !people.young() && navigator.onLine !== false && J().day !== E.dayKey();
/** Whether leaving a finished level is the moment for the one ask about levels. Never on the same day as one about a card. */
export const due = () => can() && !J().lvl && E.S.lvl >= (E.S.intro ? 8 : LEVELS); // somebody new learns the game first, see first-steps.js
/** True when she asks. `next` runs once the player is done with her, signed in or not. */
export function guardLevel(next) {
  if (!due()) return false;
  J().lvl = true;
  E.saveNow();
  go('guard', 'level', next);
  return true;
}
/** The same for a card or outfit worth keeping: rare or better, by the numbers in pieces.js. */
export function guardCard(id, next) {
  const c = item(id);
  if (!c || c.r < 1 || !can() || early(8) || J().rare >= RARE) return false;
  J().rare++;
  J().day = E.dayKey();
  E.saveNow();
  go('guard', c, next);
  return true;
}
VIEW.guard = (what = 'level', next) => {
  const card = typeof what === 'object',
    done = () => (next ? next() : home(card ? 3 : 0)),
    facts = [
      [num(E.S.lvl + 1), 'your level'],
      E.streak() > 1 && [num(E.streak()), 'day streak'],
      owned() > 0 && [num(owned()), owned() === 1 ? 'card' : 'cards'],
    ].filter(Boolean);
  return {
    ink: card ? 'cobalt' : 'marigold',
    cls: 'sign',
    title: card ? 'Save your cards?' : 'Save your game?',
    note: card
      ? `${what.name} is only on this device. Sign up for free, and your cards are safe on any phone.`
      : `Your game is only on this device. Sign up for free, and it’s safe on any phone.${Date.now() < GIFT_UNTIL ? ' Join by January 1 and get 10 free packs.' : ''}`,
    back: null,
    body: card
      ? `<span class="fit rword"><span>A rare me!</span></span>${what.outfit ? ui.pep(what.id) : '<div class="deal" data-card></div>'}`
      : frame(
          'All yours',
          cat('box', 112, -4, 48),
          `<dl class="keep">${facts.map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl>`,
        ),
    acts: [
      [card ? 'Sign up' : 'Sign up', () => join(done, done), 'go'],
      ['Not now', done],
    ],
    wire: s => {
      ui.setBack('guard', done);
      if (card)
        ui.lazy('album')
          .then(m => {
            const d = s.querySelector('[data-card]');
            if (d && m.bigCard) d.replaceChildren(m.bigCard(what.id));
          })
          .catch(() => {});
    },
  };
};

/* ---------- the keyboard ---------- */
// Phones draw it over the page, and may push the page up to show the field. The screen being typed on follows the part that is still visible.
const vv = window.visualViewport,
  forms = new Set(['email', 'code', 'nick', 'seek']);
let was = '0|0';
function follow() {
  const type = forms.has(ui.cur.id) && vv && vv.scale < 1.01,
    low = type ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0,
    top = type && low + vv.offsetTop > 80 ? Math.max(0, Math.round(vv.offsetTop)) : 0,
    up = low + top > 80,
    now = `${up ? low : 0}|${top}`;
  if (now === was) return;
  was = now;
  app.style.setProperty('--keys', up ? low + 'px' : '0px');
  app.style.setProperty('--pan', top + 'px');
  app.classList.toggle('typing', up);
  app.classList.toggle('tight', up && innerHeight - low - top < 380);
  refit(ui.cur);
}
let asked = 0;
const once = () => {
  asked ||= requestAnimationFrame(() => {
    asked = 0;
    follow();
  });
}; // while the keyboard slides, these come several times a frame
vv?.addEventListener('resize', once);
vv?.addEventListener('scroll', once);
onShow(follow);
