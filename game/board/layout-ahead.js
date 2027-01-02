// Lays out the board a player is about to open while another screen still stands, so that the tap only slides it in.
// The work is cut into tasks that a slow phone can do between two pictures. The waits in here were measured: keep them.
import { formatClock } from '../lib/dates.js';
import { CROSS, PEPPER } from '../rules/board-logic.js';
import { RULES, RUSH } from '../rules/modes.js';
import { E } from '../state/game.js';
import { night } from '../ui/night-mode.js';
import { outfitWorn } from '../parts/pepper-pictures.js';
import { currentScreen } from '../ui/current-screen.js';
import { inkColor, pager, app } from '../ui/app-element.js';
import { onShow } from '../ui/show-screen.js';
import { ownInk, putClothOn } from './board-cloth.js';
import { patchesOf } from './board-prints.js';
import { foundEl, playScreen, timeEl, toolButtons } from './board-markup.js';
import { dressPepper } from './board-pepper.js';
import { duel } from './board-slots.js';
import { makeSquares, measure, paint } from './board-squares.js';
import { boardStyle, hasPatterns, isRush, view } from './board-state.js';
import {
  helpers,
  hideWhatComesLater,
  noClock,
  setClock,
  setTool,
  showCount,
  showLives,
  showTitle,
  showTools,
} from './board-status.js';
import { greet, isHardLevel } from './board-words.js';

let poster = 0, // the poster of the home screen that is in front: 0 level, 1 daily, 2 rush
  made = '', // the key of the board that lies there, ready
  aheadT = 0;

/** Everything that changes how a board is laid out. */
export const layoutKey = lv =>
  [poster, lv.r, boardStyle(), hasPatterns(), night(), outfitWorn(), innerWidth, innerHeight].join();

/** What was laid out no longer fits. */
export const forgetLayout = () => {
  made = '';
};

/** Does this board already lie there, with everything around it? */
export const isLaidOut = lv => !!made && made === layoutKey(lv);

/** The board the player is about to open, drawn and laid out while the home screen is quiet. The tap then only slides it in.
    (Asking a hidden screen where something is makes the browser lay it out, and it stays that way.) */
function layOutNext() {
  if (view.game || E.G || currentScreen === playScreen || !playScreen.hidden || poster > 2) return;
  const lv = poster === 2 ? { n: 5, r: 'aabbcaabbcaddbcaddeeadeee' } : E.peek(poster ? 'd' : E.S.lvl);
  if (!lv) return poster ? undefined : E.near(() => planLayout(50));
  const key = layoutKey(lv);
  if (made === key) return;
  const kind = 'jdx'[poster],
    id = poster ? E.dayKey() : E.S.lvl,
    c = E.S.cur[kind];
  layOut(
    lv,
    key,
    [ownInk(), 'cobalt', 'marigold'][poster],
    () => !view.game && currentScreen.id === 'home',
    kind,
    id,
    c?.id === id ? c : null,
  );
}

/**
 * Draws a board on the hidden play screen. lv: the board, key: its layoutKey, ink: the color around it, still: is the screen it waits behind still there?,
 * mode and id: what will be played, c: the board as it was left, when it was.
 */
export function layOut(lv, key, ink, still, mode, id, c) {
  made = '';
  playScreen.classList.toggle('duel', mode === 'v');
  playScreen.classList.toggle('hc', mode === 'h');
  view.size = lv.n;
  view.patches = patchesOf(lv.r);
  ink = inkColor(ink);
  if (playScreen.style.getPropertyValue('--ink') !== ink) playScreen.style.setProperty('--ink', ink);
  makeSquares();
  putClothOn();
  aheadT = setTimeout(() => {
    if (still()) layOutAround(key, still, mode, id, c);
  }, 50); // the browser lays out the squares by themselves first: with the words it was one job of 30 ms on a slow phone, while somebody swiped
}

/** The words around the board, too: setting them for the first time takes longer than all the squares. */
function layOutAround(key, still, mode, id, c) {
  // a game that isn't one: everything around the board reads it, and it is gone again at the end of this function
  const was = view.game;
  const st = c && !c.turn && c.st?.length === view.size * view.size ? [...c.st] : [];
  view.game = {
    mode,
    slot: mode === 'j' && id < E.S.lvl ? 'r' + id : mode,
    id,
    st: Uint8Array.from({ length: view.size * view.size }, (_, i) => (st[i] === '3' ? CROSS : +st[i] || 0)),
    bad: Uint8Array.from({ length: view.size * view.size }, (_, i) => st[i] === '3'),
    found: st.filter(v => +v === PEPPER).length,
    treats: c?.treats ?? (RULES[mode].lives || 3),
  };
  view.laying = mode;
  for (let i = 0; i < view.size * view.size; i++) paint(i);
  showTitle();
  showLives();
  if (!helpers[0].was || helpers[0].b.hidden !== isRush()) showTools(); // what help costs is only known once it is open, and mostly the same as last time
  setTool(toolButtons.some(b => b.dataset.m === c?.tool) ? c.tool : 'cross');
  if (mode !== 'v') greet();
  showCount();
  foundEl.classList.toggle('hard', isHardLevel());
  hideWhatComesLater();
  timeEl.hidden = noClock();
  setClock(formatClock(mode === 'x' ? RUSH : (c?.ms || 0) + (mode === 'd' && c ? E.added(c) : 0)));
  view.game = was;
  view.laying = '';
  dressPepper();
  aheadT = setTimeout(() => {
    if (still()) {
      measure();
      made = key;
    }
  }, 30); // the dear part, in a task of its own
}

/** The board a player is about to open, in so many ms and when the browser is idle. */
export const planLayout = ms => {
  clearTimeout(aheadT);
  aheadT = setTimeout(() => {
    if (currentScreen.id !== 'home' || document.hidden) return;
    const go = () => {
      if (currentScreen.id === 'home') layOutNext();
    };
    window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go();
  }, ms);
};

E.on('poster', i => {
  poster = i;
  planLayout(i ? 1500 : 250);
});

/* somebody leafing through the posters doesn't lose the level that is ready */
onShow(id => {
  if (id === 'home') planLayout(500);
  else {
    clearTimeout(aheadT);
    made = '';
  }
});

pager.addEventListener(
  'pointerdown',
  () => {
    if (made.startsWith(`${poster},`)) return;
    clearTimeout(aheadT);
    aheadT = setTimeout(layOutNext, 30);
  },
  { passive: true },
);

pager.addEventListener(
  'pointercancel',
  () => {
    if (!made.startsWith(`${poster},`)) planLayout(800);
  },
  { passive: true },
); // somebody faster than that: while the finger is still down, unless it swipes

E.ready().then(() => planLayout(900));

// The same in the list of levels: which one it will be is known once the finger is down, and it lifts a tenth of a second later.
let listT = 0;

app.addEventListener(
  'pointerdown',
  e => {
    clearTimeout(listT);
    const b = e.target.closest('#levels [data-n]'),
      i = b ? +b.dataset.n : 1e9;
    if (i > E.S.lvl) return;
    listT = setTimeout(() => {
      const lv = !view.game && !E.G && playScreen.hidden && currentScreen.id === 'levels' && E.peek(i);
      if (!lv) return;
      const c = E.S.cur[i < E.S.lvl ? 'r' + i : 'j'];
      layOut(
        lv,
        layoutKey(lv),
        ownInk(),
        () => !view.game && currentScreen.id === 'levels',
        'j',
        i,
        c?.id === i ? c : null,
      );
    }, 25);
  },
  { passive: true },
);

app.addEventListener('pointercancel', () => clearTimeout(listT), { passive: true });

/** The next board of a race or a hardcore run, laid out while the page before it lies still, so that its first picture comes at once. In pieces, each laid out before the next one is begun. words: what stands around it. */
export function prelay(lv, mode, id, ink, still, words) {
  if (!playScreen.hidden || currentScreen === playScreen) return;
  clearTimeout(aheadT);
  const set = () => {
      view.size = lv.n;
      view.patches = patchesOf(lv.r);
    },
    l = [
      words,
      () => {
        set();
        makeSquares();
      },
      () => {
        set();
        putClothOn();
      },
    ];
  const next = () => {
    if (!playScreen.hidden || !still()) return;
    const f = l.shift();
    if (!f) return layOut(lv, layoutKey(lv), ink(), still, mode, id, null);
    f();
    aheadT = setTimeout(() => {
      playScreen.offsetHeight;
      aheadT = setTimeout(next, 30);
    }, 0);
  };
  next();
}

/** The board of a round, behind the countdown. */
duel.lay = (lv, id, still, words) => prelay(lv, 'v', id, ownInk, still, words);
