// Start-up and wiring. Only what the home screen needs is imported here; everything else loads on first use, and is
// fetched while the player looks at the posters.
import { E } from './state/game.js';
import { people } from './state/account/account.js';
import { cards } from './state/collection/collection.js';
import { audio } from './sound/game-sounds.js';
import { native } from './platform/iphone.js';
import { center } from './state/game-center.js';
import * as install from './parts/install-sheet.js';
import { setNight } from './ui/night-mode.js';
import * as ui from './ui/screens.js';
import { ROUTES } from './screens/routes.js';
import { useRoutes } from './ui/screen-loader.js';
import { first, settle, standing } from './screens/home/home.js';
const { app, home, toast, need, lazy, onShow } = ui;

useRoutes(ROUTES);
E.link({ people, cards });
const S = () => E.S,
  sound = () => {
    audio.setSound(S().set.sound);
    audio.setMusic(S().set.music);
  };
const remind = () => native.remind(S().set.nap ? S().set.napAt : null, !!S().daily[E.dayKey()]);

/* ---------- what the engine says to everybody ---------- */
let board = false; // is board-view.js there to draw what the engine starts?
const loadBoard = () =>
  lazy('play').then(m => {
    board = true;
    return m;
  });
E.on('start', async g => {
  // a board that was quicker than its screen waits for it, with its clock stopped
  if (board) return;
  E.pause();
  const m = await need('play');
  if (E.G !== g) return;
  if (!m) {
    E.quit();
    return;
  }
  board = true;
  E.resume();
  E.emit('start', g);
});
E.on('toast', t => toast(t.text ?? t, t.ms));
let making = false;
E.on('busy', on => {
  if (on) {
    if (ui.carried()) return;
    making = true;
    toast('One moment…', 0);
  } else if (making) {
    making = false;
    toast('');
  }
});
E.on('adopt', () => {
  sound();
  setNight(S().set.night);
  ui.text();
  home(0);
  ui.calmer();
}); // the save was replaced: another tab, another player, or a fresh start
E.on('saved', () => native.saved());
E.on('saved', () => {
  full = false;
});
E.on('invite', () => come());
E.on('chosen', () => {
  ui.text();
  ui.refit();
  ui.calmer();
});
E.on('set', k => {
  if (k === 'sound' || k === 'music') sound();
});
let full = false;
const kept = () => {
  if (E.saveNow() !== false || full) return;
  full = true;
  toast('This browser isn’t saving your game. Check that it has room left, and that it isn’t in private mode.', 7000);
};

/* ---------- back: the phone's gesture, the browser's button ---------- */
// One entry in the history stands for "not on the home screen", nor on the hello, where somebody new may want to go back to where they came from. Going back uses it up, and it is put back when there is still something to go back from.
const deep = () => (ui.cur.id !== 'home' && ui.cur.id !== 'hello') || !ui.$('#sheet').hidden,
  mark = () => {
    if (deep() && !history.state?.pd)
      try {
        history.pushState({ pd: 1 }, '');
      } catch {}
  };
/** Every entry of ours has a state. One without is a link that was opened just now, and not the back button. */
const ours = url => {
  if (url || !history.state)
    try {
      history.replaceState(history.state || { pd: 0 }, '', url);
    } catch {}
};
onShow(mark);
ui.onSheet(mark);
addEventListener('popstate', () => {
  if (!history.state || people.linked()) return;
  if (history.state?.pd) return;
  if (deep()) {
    ui.goBack();
    mark();
  } else history.back();
});

/* ---------- when something goes wrong ---------- */
document.addEventListener(
  'error',
  e => {
    if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden';
  },
  true,
); // a picture that didn't come is better than a broken one
document.addEventListener(
  'load',
  e => {
    if (e.target.tagName === 'IMG' && e.target.style.visibility === 'hidden') e.target.style.visibility = '';
  },
  true,
);
addEventListener('online', () => {
  if (ui.cur.id === 'home')
    document.querySelectorAll('#home img').forEach(i => {
      if (i.style.visibility === 'hidden') {
        const s = i.src;
        i.src = '';
        i.src = s;
      }
    });
  standing(true);
});

/* ---------- sound wakes at the first touch; background and back ---------- */
addEventListener('pointerdown', () => audio.unlock(), { capture: true, passive: true });
addEventListener('touchend', () => audio.unlock(), { passive: true }); // some iPhones only wake sound here
let day = E.dayKey();
const rest = () => {
    native.flush();
    remind();
  },
  wake = () => {
    remind();
    if (E.dayKey() !== day) {
      day = E.dayKey();
      if (['home', 'month'].includes(ui.cur.id)) home();
    } else if (ui.cur.id === 'home') {
      ui.posters();
      standing();
    }
  };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) rest();
  else wake();
});
native.watch(
  () => {
    audio.rest(true);
    E.rest();
    rest();
  },
  () => {
    audio.rest(false);
    E.wake();
    wake();
  },
); // the app hears it from iOS as well, which is surer
native.late = () => {
  E.adopt('Welcome back. Everything you’ve done is here.');
  center.again();
  remind();
  people.refresh();
};
native.tapped(() => {
  if (ui.cur.id === 'home' && ui.$('#sheet').hidden) ui.go('month');
});

/* ---------- the first screen ---------- */
setNight(S().set.night, true);
ui.text();
ui.calmer();
sound();
first();
app.classList.add('ready');
requestAnimationFrame(() => native.ready());

const arrive = async () => {
  const m = await need('social');
  return !!m && !!(await m.arrive());
};
// A link somebody sent. #friend=code stays in the address until it is answered, see friends.js. #see= is a card or a board, see shared-link.js.
const BUSY = /^(play|open|end|haul|gift|versus|round|fallen)$/,
  busy = () => BUSY.test(ui.cur.id);
let sent = '',
  held = false;
const link = () => {
  if (location.hash && !/^#friend=[a-z\d]{10}$/i.test(location.hash)) {
    /* by its looks: people.linked() is already false while the friend is being looked up */ sent =
      /^#see=([\w.-]{2,40})$/.exec(location.hash)?.[1] || '';
    ours(location.pathname + location.search);
  }
  ours();
};
const see = async () => {
  const to = sent;
  sent = '';
  const m = to && (await need('shared'));
  if (m && busy()) {
    sent = to;
    return (held = true);
  }
  return !!m && m.open(to);
};
const meet = async () => (people.linked() && (await arrive().catch(() => false))) || see();
/** Never over a board or a pack: then it waits until the player is somewhere else. */
const come = () => {
  if (!busy()) return meet();
  held = true;
  toast('Your link opens when you’re done here.');
};
addEventListener('hashchange', () => {
  link();
  mark();
  if (sent) come();
});
onShow(() => {
  if (held && !busy()) {
    held = false;
    meet();
  }
});
/** Pepper says hello to a new player, and brings a returning one a letter when an update has something new. Never over anything else. */
const newcomer = !S().seen && !S().lvl && !S().naps && !S().acct.on;
async function greet() {
  if (newcomer) {
    // the hello doesn't wait: hardly anybody has an account this browser forgot
    const back = people.recall().then(
      ok => {
        if (!ok) return false;
        const at = ui.cur.id;
        if (/^(hello|home|shared)$/.test(at)) E.emit('adopt');
        toast(`Welcome back${S().me.name ? `, ${S().me.name}` : ''}. Everything you’ve done is here.`, 4000);
        return true;
      },
      () => false,
    );
    if (people.linked() && (await Promise.race([back, new Promise(r => setTimeout(r, 1500))])) && !people.linked())
      return; // a friend's link asks whoever is signed in
  }
  if (await meet()) return; // a friend's link comes first, then what was shared
  if (ui.cur.id !== 'home' || !ui.$('#sheet').hidden) return;
  if (S().seen === E.VERSION) {
    if (!E.G) install.offer();
    return;
  }
  const m = await lazy('tour').catch(() => null); // offline before it was ever loaded: next time
  if (m && ui.cur.id === 'home' && ui.$('#sheet').hidden && !E.G) m.greet();
}
// On a developer's own computer a screen opens by its address (localhost/#table), and the tests get at the game. Nowhere else.
const here = !native.app && /^(localhost|127\.0\.0\.1)$/.test(location.hostname),
  to = here && /^#([a-z]+)$/.exec(location.hash)?.[1];
if (here) window.pd = { E, ui, cards, people };
link();
if (to && ui.knows(to)) ui.go(to);
else if (newcomer || sent || people.linked()) greet();
else setTimeout(greet, ui.calm.matches ? 0 : 700);

const idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 400));
const soon = () =>
  idle(async () => {
    // one after the other, so a tap never waits behind them
    await loadBoard().catch(() => {});
    await lazy('motion').catch(() => {});
    if (navigator.connection?.saveData) return;
    for (const i of document.querySelectorAll('#home img[loading]')) {
      await free();
      await new Promise(r =>
        idle(() => {
          i.loading = 'eager';
          (i.complete && i.naturalWidth
            ? i.decode()
            : new Promise(f => {
                i.onload = i.onerror = f;
                setTimeout(f, 8000);
              }).then(() => i.decode())
          )
            .catch(() => {})
            .then(r);
        }),
      );
    } // the other posters' pictures are there before anybody swipes to them
    for (const m of ['menus', 'news', 'shop', 'album', 'wardrobe', 'profile', 'social', 'signin', 'hardcore', 'tour']) {
      await free();
      await new Promise(r =>
        idle(() =>
          lazy(m)
            .catch(() => {})
            .then(r),
        ),
      );
    }
  });
// While a board or an opening is on the screen nothing is fetched or read ahead. boot.js hears it too.
let playing = false;
const waits = [];
const free = () => (playing ? new Promise(r => waits.push(r)) : null);
onShow(id => {
  const on = id === 'play' || id === 'open';
  if (on === playing) return;
  playing = on;
  dispatchEvent(new CustomEvent('pd-busy', { detail: on }));
  if (!on) waits.splice(0).forEach(f => f());
});
if (document.readyState === 'complete') soon();
else addEventListener('load', soon);
setTimeout(() => {
  settle();
  remind();
  kept();
  install.keep();
}, 600);
if (people.duels)
  setTimeout(
    () =>
      lazy('duel')
        .then(m => m.watch())
        .catch(() => {}),
    1500,
  );
setTimeout(() => center.start(() => cards.count ?? 0), 1200);
