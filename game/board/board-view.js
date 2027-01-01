// The board: what you see, touch and hear while playing, the first lesson, the pause sheet, and the posters after a win, a loss or a rush.
// The rules are in game.js. This file turns fingers and keys into E.cross, E.maybe and E.guess, and draws what E says happened.
//
// Speed is the point here. A board's squares are made once and reused, a move changes only the class of the squares it is about,
// nothing is measured after something was written, and only transform and opacity ever move.
import { E } from '../state/game.js';
import { cards } from '../state/collection/collection.js';
import { people } from '../state/account/account.js';
import { audio } from '../sound/game-sounds.js';
import { native } from '../platform/iphone.js';
import { colOf } from '../rules/board-logic.js';
import { postcard } from '../parts/share-picture.js';
import { BIG, HARD } from '../rules/packs.js';
import { ANYWHERE, RULES, RUSH, stuckFor, tagOf } from '../rules/modes.js';
import { clock, dayRun, dayTime, went } from '../rules/points.js';
import { nth } from '../rules/ranks.js';
import { flipped, night, onNight, setNight } from '../ui/night-mode.js';
import { heard, meet } from '../parts/mode-list.js';
import { LEARN, TIPS, TOOLS, early, fresh, page } from '../state/first-steps.js';
import { gave, later, news, newsTag, thanks, treatRow, wireNews, wireTreats } from '../parts/treat-row.js';
import * as ui from '../ui/screens.js';
import { LOOKS, choosePrints, dim, patchesOf, printed, sample, sewn, tints } from './board-look.js';
import { answers, lastBoard, shiver, tookBack } from './board-answers.js';

const { $, app, INK, calm } = ui,
  now = () => performance.now(),
  wait = (fn, ms) => setTimeout(fn, ms);
const EMPTY = 0,
  CROSS = 1,
  PEPPER = 2,
  MAYBE = 4;
const S = () => E.S,
  look = () => (LOOKS.some(l => l[0] === S().set.look) ? S().set.look : 'q'),
  prints = () => S().plain !== true; // the switch is new in 2.0: prints are on for everybody until they are switched off;

/* ---------- the parts of the screen, made once ---------- */
const play =
  $('#play') ||
  app.insertBefore(
    Object.assign(document.createElement('section'), { id: 'play', className: 'scr', hidden: true }),
    app.querySelector('#wipe'),
  );
const PAWS =
  'M20 34c-6 0-9-3-9-6 0-4 5-9 9-9s9 5 9 9c0 3-3 6-9 6zM8 23c-3 0-5-3-5-6s2-5 4-5 5 3 5 6-2 5-4 5zM32 23c-2 0-4-2-4-5s3-6 5-6 4 2 4 5-2 6-5 6zM15 16c-3 0-4-3-4-6s2-6 4-6 4 3 4 6-1 6-4 6zM25 16c-3 0-4-3-4-6s2-6 4-6 4 3 4 6-1 6-4 6z';
play.innerHTML = `<div class="desk">
  <div class="bar"><button id="pause" aria-label="Pause"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M8 2v22M18 2v22" stroke="currentColor" stroke-width="7"/></svg></button><p id="name"></p><button id="ask" aria-label="How to play" hidden>?</button><time id="time" role="timer" aria-label="Time"></time><div id="lives" role="img"></div><span id="score" role="img"></span></div>
  <div class="count"><div class="nook"><div id="watch" aria-hidden="true"></div><div class="talk"><b id="found"><b></b><span></span></b></div></div><div class="saybox"><div id="say"><p id="msg" role="status"></p></div></div><div id="track"><div class="lanes" role="img"></div><p id="word" role="status"></p></div></div>
  <div class="spot"><div id="board" role="grid"><svg id="art" aria-hidden="true"></svg><div id="cells" role="presentation"></div><svg id="lines" aria-hidden="true"></svg><div id="press" aria-hidden="true"></div><div id="pop" aria-hidden="true"></div><div id="lens" aria-hidden="true">${'<i class="c"></i>'.repeat(9)}</div><p id="stamp" aria-hidden="true" hidden></p></div></div>
  <div id="sure" role="alertdialog" aria-labelledby="sureT" hidden><b id="sureT">Is she here?</b><p>If she isn’t, your run is over.</p><div><button data-sure="yes">She’s here</button><button data-sure="no">Not yet</button></div></div>
  <div id="mode" role="group" aria-label="What a tap does"><button data-m="cross"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 4l20 20M24 4L4 24" stroke="currentColor" stroke-width="7"/></svg><span>Cross</span></button><button data-m="maybe"><svg viewBox="0 0 40 38" aria-hidden="true"><path fill="currentColor" d="${PAWS}"/></svg><span>Maybe</span></button><button data-m="pepper"><em aria-hidden="true"></em><span>Pepper</span></button></div>
  <div class="under"><div id="tools"><button id="undo"><span>Undo</span></button><button id="hint"><span>Hint <b class="cn"></b></span><small hidden></small></button><button id="find"><span>Find<i> Pepper</i> <b class="cn"></b></span><small hidden></small></button><button data-say="meow"><span>Meow</span></button><button data-say="hiss"><span>Hiss</span></button></div>
  <div id="hintbar" class="off"><button id="doit">Do it</button><button id="nohint">Close</button></div><div id="lead" class="off"><button id="lead1">Next</button></div></div></div>`;
const word = $('#word'),
  [board, box, press, pop, lens, msg, foundEl, watch, timeEl, livesEl, nameEl, stamp, artEl, linesEl] = [
    'board',
    'cells',
    'press',
    'pop',
    'lens',
    'msg',
    'found',
    'watch',
    'time',
    'lives',
    'name',
    'stamp',
    'art',
    'lines',
  ].map(id => $('#' + id));
const panes = [...lens.children],
  modes = [...play.querySelectorAll('#mode button')],
  answer = answers(board);

play.style.setProperty(
  '--paw',
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 0 42 38"><path fill="#0f0d0e" stroke="#fff" stroke-width="5" paint-order="stroke" d="${PAWS}"/></svg>`)}")`,
);

/* ---------- the state of the picture ---------- */
let laying = ''; // the kind of board that is being laid out before anybody opened it, see lay()
let G = null,
  n = 0,
  cells = [],
  shown = [],
  patch = []; // shown: the class each square has now, so an unchanged one is never touched
let mode = 'cross',
  cur = 0,
  lesson = 0,
  slipped = false,
  readyAt = 0,
  geo = { x: 0, y: 0, w: 1 },
  wearing = '';
const over = () => !G || G !== E.G || !!G.won || !!G.lost,
  rushing = () => !!E.R || laying === 'x',
  racing = () => G?.mode === 'v',
  brave = () => G?.mode === 'h',
  held = () => over() || E.stuck() > 0;
let sayT = 0;
const say = (t, loud, mark) => {
  clearTimeout(sayT);
  if (racing()) {
    if (word.textContent !== t) word.textContent = t;
    return;
  }
  if (msg.textContent !== t) msg.textContent = t;
  msg.className = `${loud ? 'loud' : ''}${t.length > 80 ? ' long lots' : t.length > 58 ? ' long' : t.length > 38 ? ' mid' : ''}`;
  const s = msg.parentNode;
  if (s.className !== (mark || '')) s.className = mark || '';
}; // mark: 'wrong' or 'good', in front of the words
/** The same two frames later. Setting type is the dearest thing a move does, and what the finger asked for goes first. The last words win, whichever way they came. */
const saySoon = (t, loud, mark) => {
  clearTimeout(sayT);
  sayT = wait(() => say(t, loud, mark), 16);
};
const row = i => (i / n) | 0,
  col = i => i % n;

const classOf = (i, st = G.st[i]) =>
  `c k${patch[i]}${st === CROSS ? (G.bad[i] ? ' x no' : ' x') : st === PEPPER ? ' p' : st === MAYBE ? ' m' : ''}`;
const nameOf = i =>
  `Row ${row(i) + 1}, column ${col(i) + 1}, color ${patch[i] + 1}${{ [CROSS]: G.bad[i] ? ', not here' : ', crossed off', [PEPPER]: ', Pepper', [MAYBE]: ', maybe' }[G.st[i]] || ', empty'}`;
/** Puts square i on the screen as the engine has it. */
function paint(i) {
  const c = classOf(i);
  if (shown[i] === c) return;
  shown[i] = cells[i].className = c;
  cells[i].setAttribute('aria-label', nameOf(i));
}
/** The mark that just landed: one spare square, always in place, grows and settles over the real one. The squares themselves never move, so nothing is laid out again. */
let popping = null;
function land(i) {
  if (calm.matches) return;
  const st = G.st[i],
    at = `translate(${col(i) * 100}%,${row(i) * 100}%)`,
    big = st === PEPPER,
    z = big ? [2.3, 1.05, 1.14, 1] : [2.1, 1.6, 1.2, 1];
  pop.className = classOf(i).replace(/^c /, '');
  popping?.cancel();
  if (ui.moves.on) {
    popping = ui.moves.land(i, big, pop, at);
    return;
  }
  popping = pop.animate(
    z.map(v => ({ transform: `${at} scale(${v})${big && v > 2 ? ' rotate(-8deg)' : ''}`, opacity: 1 })),
    { duration: big ? 240 : 130, easing: 'steps(3)' },
  );
}
/** The squares themselves, made only when the size of the board changes. */
function squares() {
  if (cells.length === n * n) return;
  board.style.setProperty(
    '--n',
    n,
  ); /* not on #app: every element of the game would be styled anew, 30 ms on a slow phone */
  box.innerHTML = (
    '<div class="r" role="row">' +
    '<div class="c" role="gridcell" tabindex="-1"></div>'.repeat(n) +
    '</div>'
  ).repeat(n);
  cells = [...box.querySelectorAll('.c')];
  shown = [];
}
/** The cross of a square, as a picture for its background. o: how strong it is. Patches of a sewn board share one, on the others it has the color of the patch. */
const THIN = '38 32 50 44 62 32 68 38 56 50 68 62 62 68 50 56 38 68 32 62 44 50 32 38',
  SHAPE = { a: THIN, b: THIN, d: '31 21 50 40 69 21 79 31 60 50 79 69 69 79 50 60 31 79 21 69 40 50 21 31' },
  STITCH =
    '28.43 36.64 26.73 32.53 28.43 28.43 32.53 26.73 36.64 28.43 50 41.8 63.36 28.43 67.47 26.73 71.57 28.43 73.27 32.53 71.57 36.64 58.2 50 71.57 63.36 73.27 67.47 71.57 71.57 67.47 73.27 63.36 71.57 50 58.2 36.64 71.57 32.53 73.27 28.43 71.57 26.73 67.47 28.43 63.36 41.8 50',
  UNDER =
    '25.11 39.96 22.03 32.53 25.11 25.11 32.53 22.03 39.96 25.11 50 35.15 60.04 25.11 67.47 22.03 74.89 25.11 77.97 32.53 74.89 39.96 64.85 50 74.89 60.04 77.97 67.47 74.89 74.89 67.47 77.97 60.04 74.89 50 64.85 39.96 74.89 32.53 77.97 25.11 74.89 22.03 67.47 25.11 60.04 35.15 50';
const crossOf = (k, m, o) =>
  k === 'c'
    ? `linear-gradient(${(m += o < 1 ? '4d' : '')},${m})`
    : `url("data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${(sewn(k)
          ? [
              [UNDER, night() ? '#0d0b10' : '#2a1524'],
              [STITCH, m],
            ]
          : [[SHAPE[k], m]]
        )
          .map(([d, c]) => `<path d="M${d}z" fill="${c}" fill-opacity="${o}"/>`)
          .join('')}</svg>`,
      )}")`;
/** Patches and lines: once per board, and again when the style changes. */
let papered = '';
function paper() {
  const k = look(),
    is = `${k}${prints()}${night()}${patch}`;
  if (papered === is) return;
  papered = is;
  const names = choosePrints(n, patch, k),
    pic = printed(n, patch, k, names, prints());
  play.dataset.b = k;
  play.classList.toggle('sewn', sewn(k));
  for (const [e, d] of [
    [artEl, pic.art],
    [linesEl, pic.lines],
  ]) {
    e.setAttribute('viewBox', pic.box);
    e.innerHTML = d;
  }
  const put = (v, t) => board.style.setProperty(v, t);
  /* on the board, not on the page around it: the words and buttons there would all be styled anew */ if (sewn(k)) {
    put('--Xs', crossOf(k, '#fff', 1));
    put('--Ys', crossOf(k, '#fff', 0.3));
  }
  names.forEach(([ink], p) => {
    const t = tints(k, ink);
    for (const v in t) put(`--${v}${p}`, t[v]);
    if (sewn(k)) {
      board.style.removeProperty(`--X${p}`);
      board.style.removeProperty(`--Y${p}`);
    } else {
      put(`--X${p}`, crossOf(k, t.mark, 1));
      put(`--Y${p}`, crossOf(k, t.mark, 0.3));
    }
  });
}
/* By night the same board is in darker cloth. */
dim(night());
onNight(on => {
  dim(on);
  if (G) paper();
  else {
    made = '';
    if (ui.cur.id === 'home') plan(50);
  }
});
/** Where the board is. Read when a board opens and when the window changes, never during a move. */
function measure() {
  let x = 0,
    y = 0,
    e = board;
  while (e && e !== app) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent;
  }
  const a = app.getBoundingClientRect();
  geo = {
    x: a.left + x + board.clientLeft,
    y: a.top + y + board.clientTop,
    w: board.clientWidth || 1,
    room: play.clientWidth,
    left: x,
    top: y,
  };
}

/* ---------- pictures that must be there before they are needed ---------- */
const kept = new Map(); // holding on to them keeps them decoded
const warm = src => {
  if (kept.has(src)) return;
  const i = new Image();
  i.decoding = 'async';
  i.src = src;
  kept.set(src, i);
  i.decode?.().catch(() => {
    kept.delete(src);
  });
};
const winner = () => (ui.worn() === 'none' ? ui.poseOf('party') : ui.fitOf());

/* ---------- opening a board ---------- */
const title = () =>
  rushing()
    ? `${E.R?.n || 0} done`
    : {
        j: () => `Level ${(G.id + 1).toLocaleString('en-US')}`,
        d: () => 'Daily',
        l: () => dayName(G.id),
        e: () => (n > 9 ? `${n} by ${n}` : `${n} by ${n}`),
        v: () => duel.title || `Round ${G.id}`,
        h: () => `Board ${kth() + 1}`,
      }[G.mode]?.() || 'PepperDoku';
/** On a narrow phone a long number stands alone: "9,000" instead of "Level 9,0…". */
let nameNow = '';
const named = () => {
  const t = title();
  if (t === nameNow) return;
  nameNow = t;
  const m = /^(\D+)([\d,]{5,})$/.exec(t);
  nameEl.innerHTML = m ? `<span>${m[1]}</span>${m[2]}` : t;
  nameEl.classList.toggle('far', !!m);
};
const kth = () => +G.id.split('.')[1]; // hardcore: how many boards of the run are cleared
const dayName = k => new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
const ground = () => (rushing() ? 'marigold' : { d: 'cobalt', l: 'cobalt', e: 'pink', h: 'k' }[G.mode] || ownInk());
/** The room around a level takes the color of the outfit. Without one, a sewn board lies on the teal it had in version 1. */
const ownInk = () => (sewn(look()) && ui.worn() === 'none' ? '#35a3b5' : cards.ink || 'tomato');
const TALL = new Set(['witch', 'pirate', 'cowgirl', 'frostqueen', 'raincoat', 'mermaid']); // wide hats: the words move over
/** The board may use the whole window; every other screen keeps its column. Changed before a screen is measured, never after. */
const wide = on => {
  if (app.classList.contains('field') !== on && (!on || innerWidth > 480)) app.classList.toggle('field', on);
};
ui.onShow(id => {
  if (id !== 'play' && app.classList.contains('field') && !ui.moves.opening?.()) {
    wide(false);
    ui.refit();
  }
}, true);
export function open(g = E.G) {
  if (!g) return;
  const again = ui.cur === play,
    ready = !again && !!made && made === keyNow(g),
    inkWas = play.style.getPropertyValue('--ink');
  stopEnd();
  letGo();
  G = g;
  n = g.n;
  unstick();
  unask();
  play.classList.toggle('hc', brave());
  newbie();
  play.classList.toggle('duel', racing());
  if (racing() !== $('#pause').leaves) {
    const b = $('#pause');
    b.dataset.was ??= b.innerHTML;
    b.leaves = racing();
    b.innerHTML = racing() ? ui.CLOSE : b.dataset.was;
    b.setAttribute('aria-label', racing() ? 'Leave the race' : 'Pause');
  }
  patch = patchesOf(g.r);
  slipped = false;
  lesson = 0;
  lit = false;
  forget();
  cur = 0;
  readyAt = rushing() && E.R.n ? now() + 160 : 0; // the next board of a rush comes by itself
  wide(true);
  ui.closeSheet();
  const ink = INK(ground());
  if (inkWas !== ink) play.style.setProperty('--ink', ink);
  /* everything on the board hears of it, even when it is the same */ squares();
  paper();
  for (let i = 0; i < n * n; i++) {
    paint(i);
    if (cells[i].tabIndex === 0) cells[i].tabIndex = -1;
  }
  cells[0].tabIndex = 0;
  dressed();
  warm(ui.headOf());
  wait(() => warm(winner()), 900);
  board.setAttribute('aria-label', `Board, ${n} by ${n}${tough() ? ', hard' : ''}`);
  foundEl.classList.toggle('hard', tough() || big());
  foundEl.classList.toggle('big', big());
  board.setAttribute('aria-rowcount', n);
  board.setAttribute('aria-colcount', n);
  named();
  timeEl.hidden = noClock();
  timeEl.classList.remove('hurry');
  hintbar(false);
  setMode(modes.some(b => b.dataset.m === G.tool) ? G.tool : 'cross');
  clearTimeout(asideT);
  spoken.textContent = '';
  lives();
  found();
  tools();
  time(true);
  ui.setBack('play', pause);
  if (again) {
    if (rushing()) ui.wipe(inkWas || INK('marigold'), () => {});
  } else ui.show('play');
  if (ready && !app.classList.contains('field'))
    ui.after(() => {
      if (G === g) measure();
    });
  else measure(); // laid out ahead of time: where it is was read then, and is only read again once the first picture is there
  if (E.teaching) {
    setMode('cross');
    G.found ? (G.found === 1 && G.st.filter(v => v === CROSS).length < 5 ? coach(2) : alone()) : coach(1);
  } else if (racing()) duel.word();
  else greet();
}
/** A new player's first levels show only what somebody needs by then: no clock, no Maybe, no Find Pepper, and a way to read the rules. */
const starting = () => G?.mode === 'j' && G.id === S().lvl,
  noClock = () => (S().set.clock === false && !rushing()) || (starting() && early(TOOLS.clock[0]));
function newbie() {
  const j = starting(),
    t = !!E.teaching && E.G === G;
  play.classList.toggle('taught', t);
  $('#ask').hidden = !j || t || !early(TOOLS.clock[0]);
  lead('');
  modes[1].hidden = j && early(TOOLS.maybe[0]);
  play.classList.toggle('nofind', j && early(TOOLS.find[0]));
}
/** The first words on a board. */
const greet = () => {
  if (mode === 'pepper')
    say(brave() ? 'Pepper is still on. A tap picks her square.' : 'Pepper is still on. A tap places her.');
  else if (E.R?.n || G.found) say(E.R?.n ? 'Next one. Go!' : left());
  else recite();
};
/** The rules, one after the other, until she is found or something else has to be said. The one about touching is easily missed, so every other level starts with it. */
const CROSSING = () =>
  brave()
    ? 'Tap or slide to cross. Double tap to place Pepper.'
    : only()
      ? 'Tap or slide to cross. Choose Pepper below to place her.'
      : 'Tap or slide to cross. Double tap to place Pepper.';
const BASICS = ['One Pepper in each row, column and color.', 'Two Peppers never touch, not even at a corner.'],
  ONCE = 5000;
let reciteT = 0;
function recite() {
  const g = G,
    l = G.mode === 'j' && G.id % 2 ? [BASICS[1], BASICS[0]] : [...BASICS];
  if ((S().lvl < 3 && !S().intro) || (brave() && !kth())) l.unshift(CROSSING());
  const tip =
      starting() && early(LEARN + 1)
        ? TIPS[G.id] ||
          Object.values(TOOLS)
            .filter(t => t[0] === G.id && t[1])
            .map(t => t[1])
        : null,
    slow = tip ? 8000 : ONCE;
  if (tip) l.splice(0, TIPS[G.id] ? 9 : 0, ...tip);
  if (tough() || big()) {
    const what = big() ? 'A big one' : 'A hard one';
    l.unshift(G.slot === 'j' ? `${what}. It pays ${big() ? BIG : HARD} treats.` : `${what}. Take your time.`);
  }
  if (G.slot === 'j' && people.on())
    l.splice(tough() || big() ? 1 : l.length, 0, `Without a slip it pays ${some(E.worth(G.id), 'point')}.`);
  {
    const t = RULES[G.mode].help && thanks();
    if (t) l.unshift(t);
  }
  const next = was => {
    if (G !== g || (was && (msg.textContent !== was || g.found || over()))) return;
    const t = l.shift();
    if (!t) return;
    say(t);
    clearTimeout(reciteT);
    reciteT = wait(() => next(t), slow);
  };
  next();
}
const tough = () => G.mode === 'j' && E.isHard(G.id),
  big = () => G.mode === 'j' && E.isBig(G.id);
/** The board the player is about to open, drawn and laid out while the home screen is quiet. The tap then only slides it in.
    (Asking a hidden screen where something is makes the browser lay it out, and it stays that way.) */
let poster = 0,
  made = '';
const keyNow = lv => [poster, lv.r, look(), prints(), night(), ui.worn(), innerWidth, innerHeight].join();
export function ahead() {
  if (G || E.G || ui.cur === play || !play.hidden || poster > 2) return;
  const lv = poster === 2 ? { n: 5, r: 'aabbcaabbcaddbcaddeeadeee' } : E.peek(poster ? 'd' : E.S.lvl);
  if (!lv) return poster ? undefined : E.near(() => plan(50));
  const key = keyNow(lv);
  if (made === key) return;
  const kind = 'jdx'[poster],
    id = poster ? E.dayKey() : E.S.lvl,
    c = E.S.cur[kind];
  lay(
    lv,
    key,
    [ownInk(), 'cobalt', 'marigold'][poster],
    () => !G && ui.cur.id === 'home',
    kind,
    id,
    c?.id === id ? c : null,
  );
}
/** Pepper and the number stand on the strip: where it grows they go up with it, the number smaller where the bar is in the way, and they are there whole or not at all. The browser says when it has another height, once that is laid out, so looking costs nothing. */
const strip = msg.parentNode,
  row3 = strip.closest('.count'),
  nook = watch.parentNode,
  digit = foundEl.firstChild,
  fits = () => {
    if (!strip.offsetHeight) return;
    nook.style.translate = foundEl.style.translate = digit.style.scale = '';
    const top = strip.getBoundingClientRect().top,
      roof = row3.getBoundingClientRect().top,
      a = nook.getBoundingClientRect(),
      b = digit.getBoundingClientRect(),
      up = Math.max(0, a.bottom - top),
      over = Math.max(0, b.bottom - top),
      small = over > 1 ? Math.min(1, (b.height - over + b.top - roof - 6) / b.height) : 1;
    const cat =
        !up || top - Math.min(a.width * 0.82, a.height * 1.9, 480) * 0.4 > roof /* her ears, by how wide she is: --w */,
      num = over < 1 || (small * b.height > 56 && foundEl.getBoundingClientRect().top - over >= roof - 1),
      go = cat ? up : 0;
    if (go) nook.style.translate = `0 ${-go}px`;
    const rise = num ? over : 0;
    if (rise !== go) foundEl.style.translate = `0 ${go - rise}px`;
    /* it goes along with her, or less far */ if (num && small < 1) digit.style.scale = small;
    row3.classList.toggle('nocat', !cat);
    row3.classList.toggle('nonum', !num);
  };
{
  const eye = new ResizeObserver(fits);
  eye.observe(strip);
  eye.observe(row3);
}
/** The words around the board too: setting them for the first time takes longer than all the squares. c: the board as it was left, when it was. */
function lay(lv, key, ink, still, mode, id, c) {
  made = '';
  play.classList.toggle('duel', mode === 'v');
  play.classList.toggle('hc', mode === 'h');
  n = lv.n;
  patch = patchesOf(lv.r);
  ink = INK(ink);
  if (play.style.getPropertyValue('--ink') !== ink) play.style.setProperty('--ink', ink);
  squares();
  paper();
  aheadT = wait(() => {
    if (still()) words(key, still, mode, id, c);
  }, 50); // the browser lays out the squares by themselves first: with the words it was one job of 30 ms on a slow phone, while somebody swiped
}
function words(key, still, mode, id, c) {
  const was = G;
  const st = c && !c.turn && c.st?.length === n * n ? [...c.st] : [];
  G = {
    mode,
    slot: mode === 'j' && id < S().lvl ? 'r' + id : mode,
    id,
    st: Uint8Array.from({ length: n * n }, (_, i) => (st[i] === '3' ? CROSS : +st[i] || 0)),
    bad: Uint8Array.from({ length: n * n }, (_, i) => st[i] === '3'),
    found: st.filter(v => +v === PEPPER).length,
    treats: c?.treats ?? (RULES[mode].lives || 3),
  };
  laying = mode;
  for (let i = 0; i < n * n; i++) paint(i);
  named();
  lives();
  if (!helpers[0].was || helpers[0].b.hidden !== rushing()) tools();
  /* what help costs is only known once it is open, and mostly the same as last time */ setMode(
    modes.some(b => b.dataset.m === c?.tool) ? c.tool : 'cross',
  );
  if (mode !== 'v') greet();
  count();
  foundEl.classList.toggle('hard', tough());
  newbie();
  timeEl.hidden = noClock();
  clockAt(clock(mode === 'x' ? RUSH : (c?.ms || 0) + (mode === 'd' && c ? E.added(c) : 0)));
  G = was;
  laying = '';
  dressed();
  aheadT = wait(() => {
    if (still()) {
      measure();
      made = key;
    }
  }, 30); // the dear part, in a task of its own
}
function dressed() {
  const w = ui.worn();
  if (wearing === w && watch.firstChild) return;
  wearing = w;
  ui.dress();
  watch.innerHTML = ui.pep();
  play.classList.toggle('wide', TALL.has(w));
}
let aheadT = 0;
const plan = ms => {
  clearTimeout(aheadT);
  aheadT = wait(() => {
    if (ui.cur.id !== 'home' || document.hidden) return;
    const go = () => {
      if (ui.cur.id === 'home') ahead();
    };
    window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go();
  }, ms);
};
E.on('poster', i => {
  poster = i;
  plan(i ? 1500 : 250);
});
/* somebody leafing through the posters doesn't lose the level that is ready */ ui.onShow(id => {
  if (id === 'home') plan(500);
  else {
    clearTimeout(aheadT);
    made = '';
  }
});
ui.pager.addEventListener(
  'pointerdown',
  () => {
    if (made.startsWith(`${poster},`)) return;
    clearTimeout(aheadT);
    aheadT = wait(ahead, 30);
  },
  { passive: true },
);
ui.pager.addEventListener(
  'pointercancel',
  () => {
    if (!made.startsWith(`${poster},`)) plan(800);
  },
  { passive: true },
); // somebody faster than that: while the finger is still down, unless it swipes
E.ready().then(() => plan(900));
// The same in the list of levels: which one it will be is known once the finger is down, and it lifts a tenth of a second later.
let listT = 0;
app.addEventListener(
  'pointerdown',
  e => {
    clearTimeout(listT);
    const b = e.target.closest('#levels [data-n]'),
      i = b ? +b.dataset.n : 1e9;
    if (i > E.S.lvl) return;
    listT = wait(() => {
      const lv = !G && !E.G && play.hidden && ui.cur.id === 'levels' && E.peek(i);
      if (!lv) return;
      const c = E.S.cur[i < E.S.lvl ? 'r' + i : 'j'];
      lay(lv, keyNow(lv), ownInk(), () => !G && ui.cur.id === 'levels', 'j', i, c?.id === i ? c : null);
    }, 25);
  },
  { passive: true },
);
app.addEventListener('pointercancel', () => clearTimeout(listT), { passive: true });
const left = () => {
  const k = n - G.found;
  return !k ? 'That’s all of them.' : k === 1 ? 'One more nap spot.' : `${k} still napping.`;
};

/* ---------- the lines around the board ---------- */
/** "6 of 7": the number is a poster's, the rest stands beside it. */
const count = () => {
  const [a, b] = foundEl.children,
    k = String(G.found),
    of = ` of ${n}`;
  if (a.textContent !== k) {
    a.textContent = k;
    foundEl.classList.toggle('two', k > 9);
  }
  if (b.textContent !== of) b.textContent = of;
};
const found = () => {
  count();
  foundEl.classList.toggle('clean', !rushing() && G.found > 0 && !E.slipped());
  audio.setParts?.(rushing() ? 1 : G.found / n);
};
let livesNow = '';
function lives(hit) {
  if (racing()) return;
  const all = RULES[G.mode].lives,
    k = Math.max(0, G.treats),
    key = `${all}${k}`;
  if (key === livesNow && !hit) return;
  livesNow = key;
  livesEl.innerHTML = Array.from({ length: all }, (_, i) =>
    ui.HEART.replace('<svg', `<svg class="${i < k ? '' : 'gone'}${hit && i === k ? ' hit' : ''}"`),
  ).join('');
  livesEl.setAttribute('aria-label', `${k} ${k === 1 ? 'life' : 'lives'} left`);
}
const setMode = m => {
  mode = m;
  for (const b of modes) {
    const on = String(b.dataset.m === m);
    if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
  }
};
/** The tool stays with the board, so it is still in hand after a visit to Home. */
const keepMode = () => {
  if (G && G === E.G) {
    G.tool = mode;
    E.save();
  }
};
const undoB = $('#undo'),
  helpers = [
    ['hints', $('#hint'), 'Hint'],
    ['finds', $('#find'), 'Find Pepper'],
  ].map(([k, b, t]) => ({ k, b, t, c: b.querySelector('b'), s: b.querySelector('small'), was: '' }));
function tools() {
  if (!G) return;
  undoB.setAttribute('aria-disabled', !E.canUndo);
  for (const h of helpers) {
    const gone = !RULES[G.mode].help,
      c = gone ? 0 : E.left(h.k),
      learn = E.learning && h.k === 'hints',
      p = c && !(starting() && early(LEARN)) ? E.price(h.k) : null,
      key = `${gone}${learn}${c}${p?.short}`;
    if (key === h.was) continue;
    h.was = key;
    h.b.hidden = gone;
    h.c.textContent = learn ? '' : c;
    h.s.textContent = p?.short || '';
    h.s.hidden = !p;
    h.b.setAttribute('aria-disabled', !c);
    h.b.setAttribute('aria-label', `${h.t}${learn ? '' : `, ${c} left`}${p ? `, ${p.long}` : ''}`);
  }
}
let timeNow = '';
const ticks = timeEl.appendChild(document.createTextNode('')),
  clockAt = t => {
    if (t.length !== timeNow.length) timeEl.style.setProperty('--long', t.length);
    timeNow = t;
    if (ticks.nodeValue !== t) ticks.nodeValue = t;
  };
function time(force) {
  if (!G) return;
  const s = rushing() ? Math.ceil(E.timeLeft() / 1000) : 0,
    t = clock(rushing() ? s * 1000 : E.elapsed() + (brave() ? risk.sum : E.added()));
  if (t === timeNow && !force) return;
  clockAt(t);
  if (!rushing() || over()) return;
  timeEl.classList.toggle('hurry', s <= 10);
  if (s <= 10 && s > 0) {
    audio.play('tap', { step: 20 - s });
    if (!calm.matches)
      timeEl.animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
}
/** Help and wrong guesses cost time here: on today's daily, the first time. */
const timed = () => G.mode === 'd' && people.api && !S().daily[G.id];
/** What they cost goes on the clock at once, where everybody can see it. */
const jump = () => {
  if (!timed() || clock(E.elapsed() + E.added()) === timeNow) return;
  time(true);
  if (!calm.matches)
    timeEl.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
};
const act = k => {
  const e = watch.firstChild;
  if (ui.moves.on || calm.matches || !e?.animate) return;
  const y = k === 'duck' ? ['0', '14%', '14%', '0'] : ['0', '-5%', '-6%', '0'];
  e.animate(
    y.map(v => ({ transform: `translateY(${v})` })),
    { duration: k === 'duck' ? 900 : 300, easing: k === 'duck' ? 'steps(6)' : 'steps(4)' },
  );
};

/* ---------- pointing things out: a hint, a wrong guess, the first lesson ---------- */
/** The next board of a race or a hardcore run, laid out while the page before it lies still, so that its first picture comes at once. In pieces, each laid out before the next one is begun. words: what stands around it. */
export function prelay(lv, mode, id, ink, still, words) {
  if (!play.hidden || ui.cur === play) return;
  clearTimeout(aheadT);
  const set = () => {
      n = lv.n;
      patch = patchesOf(lv.r);
    },
    l = [
      words,
      () => {
        set();
        squares();
      },
      () => {
        set();
        paper();
      },
    ];
  const next = () => {
    if (!play.hidden || !still()) return;
    const f = l.shift();
    if (!f) return lay(lv, keyNow(lv), ink(), still, mode, id, null);
    f();
    aheadT = wait(() => {
      play.offsetHeight;
      aheadT = wait(next, 30);
    }, 0);
  };
  next();
}
/** What duel.js does on this screen: the words under the two lanes, a meow or a hiss, leaving. */
export const duel = {
  title: '',
  word() {},
  say() {},
  leave() {},
  /** The board of a round, behind the countdown. */
  lay: (lv, id, still, words) => prelay(lv, 'v', id, ownInk, still, words),
};
/** What hardcore.js does on this screen. sum: how long the boards before this one took. */
export const risk = { sum: 0, safe() {}, fallen() {}, leave() {} };
/* Hardcore: a double tap, a hold and the Pepper tool only pick a square. Nothing counts before the answer to one question, so a slip of the finger never ends a run. */
let picked = -1,
  askedAt = 0;
const sureEl = $('#sure');
function ask(i, tapped) {
  if (tapped && G.hist.at(-1)?.every(e => e[0] === i)) E.undo(); // the first tap of the two had crossed it off
  picked = i;
  askedAt = now();
  light(k => (k === i ? ' tgt gp' : ''));
  sureEl.hidden = false;
  play.classList.add('asks');
  $('#sureT').textContent = 'Is she here?';
  ui.feel('light');
  audio.play('hint');
  say(`Row ${row(i) + 1}, column ${col(i) + 1}. Are you sure?`);
  if (now() - touchedAt > 900)
    wait(() => {
      if (picked === i) sureEl.querySelector('[data-sure=no]').focus({ preventScroll: true });
    }, 30);
}
function unask() {
  if (picked < 0) return -1;
  const i = picked,
    had = sureEl.contains(document.activeElement);
  picked = -1;
  sureEl.hidden = true;
  play.classList.remove('asks');
  plain();
  if (had && cells[i]) focus(i);
  return i;
}
sureEl.addEventListener('click', e => {
  const b = e.target.closest('[data-sure]');
  if (!b || now() - askedAt < 280) return;
  const i = unask();
  if (i < 0) return;
  if (b.dataset.sure === 'yes') E.guess(i, false, true);
  else {
    ui.feel('light', 1);
    say(left());
  }
}); // the first moment doesn't count: that tap was meant for what was there before
let stuckT = 0;
const unstick = () => {
  clearTimeout(stuckT);
  if (!play.classList.contains('stuck')) return;
  play.classList.remove('stuck');
  stamp.hidden = true;
  plain();
};
/** After a wrong guess in a race: how long she still sits in the yarn. */
function stick() {
  const s = Math.ceil(E.stuck() / 1000);
  if (!s || over()) {
    unstick();
    if (!over()) duel.word();
    return;
  }
  play.classList.add('stuck');
  stamp.textContent = `Stuck: ${s}`;
  stamp.hidden = false;
  stuckT = wait(stick, (E.stuck() % 1000) + 5);
}
let lit = false,
  badT = 0,
  told = -1,
  toldAt = 0; // told: the wrong square whose reason is on the board
const forget = () => {
  told = -1;
  answer.clear();
};
/** Back to plain squares. Costs nothing when nothing was lit. */
function plain() {
  clearTimeout(badT);
  if (!lit) return;
  lit = false;
  forget();
  for (let i = 0; i < n * n; i++) {
    const c = classOf(i);
    if (shown[i] !== c) shown[i] = cells[i].className = c;
  }
}
/** The reason of a wrong guess stays until the next touch, wherever that is. A tap too many on the wrong square itself isn't one. */
const read = () => {
    if (told < 0) return;
    plain();
    if (!over()) saySoon(left());
  },
  stray = i => i === told && now() - toldAt < 600;
play.addEventListener(
  'pointerdown',
  e => {
    if (told >= 0 && !racing() && !stray(at(e.clientX, e.clientY))) read();
  },
  true,
);
/** Lights some squares and fades the rest. kind(i) gives extra classes for a square. */
function light(kind) {
  clearTimeout(badT);
  lit = true;
  for (let i = 0; i < n * n; i++) {
    const c = classOf(i) + kind(i);
    if (shown[i] !== c) shown[i] = cells[i].className = c;
  }
}
const bars = [$('#hintbar'), $('#tools')],
  hintbar = (on, what) => {
    if (what) $('#doit').textContent = what;
    bars[0].classList.toggle('off', !on);
    bars[1].classList.toggle('off', on);
  };
const where = c =>
  c.length > 4 ? ` ${c.length} squares.` : c.map(i => ` Row ${row(i) + 1}, column ${col(i) + 1}.`).join('');
let hinting = false;
const spoken = msg.parentNode.appendChild(Object.assign(document.createElement('p'), { className: 'vh one' }));
spoken.setAttribute('role', 'status');
/** For ears only: what a glance at the board already tells. */
let asideT = 0;
const aside = t => {
  clearTimeout(asideT);
  asideT = wait(() => {
    spoken.textContent = t;
  }, 90);
}; // in a frame of its own: setting type is the dearest thing a move does
function onHint(h) {
  if (!G) return;
  if (!h) {
    if (!hinting) return;
    hinting = false;
    plain();
    const had = bars[0].contains(document.activeElement);
    hintbar(false);
    if (had)
      wait(() => {
        if (
          !hinting &&
          ui.cur === play &&
          !play.inert &&
          (document.activeElement === document.body || bars[0].contains(document.activeElement))
        )
          $('#hint').focus({ preventScroll: true });
      }, 60);
    /* not inside the tap: moving the focus makes the browser work out the whole board at once */ if (!over())
      saySoon(left());
    return;
  }
  if (told >= 0) forget();
  /* the hint is the next touch, whoever asked for it */ hinting = true;
  const t = new Set(h.cells),
    w = new Set(h.why);
  wait(() => {
    if (hinting && G.hint === h)
      light(i =>
        t.has(i) ? ` tgt${h.kind === 'place' ? ' gp' : h.kind === 'mark' ? ' gx' : ''}` : w.has(i) ? '' : ' dim',
      );
  }, 16); // the words first, the squares one frame later: both at once are too much for one
  jump();
  say(h.text, true);
  aside(where(h.cells));
  hintbar(
    true,
    h.kind === 'place'
      ? 'Place her'
      : h.kind === 'mark'
        ? h.cells.length > 1
          ? 'Cross them off'
          : 'Cross it off'
        : h.cells.length > 1
          ? 'Clear them'
          : 'Clear it',
  );
  wait(() => {
    if (hinting) $('#doit').focus({ preventScroll: true });
  }, 60);
  audio.play('hint');
  ui.feel('light');
}
function onSlip(i) {
  if (!G) return;
  slipped = true;
  letGo();
  let w = G.why || E.why(i);
  if (racing() && w.rule === 'full') w = { rule: 'none', at: -1, cells: [] }; // no help in a race
  const full = w.rule === 'full',
    on = new Set(w.cells),
    out = new Set(full ? w.out : []);
  light(k =>
    k === i ? ' bad' : k === w.at ? ' at' : !on.size || on.has(k) ? (out.has(k) && !G.st[k] ? ' out' : '') : ' dim',
  );
  told = i;
  toldAt = now();
  const g = G,
    left = g.treats;
  wait(() => {
    if (told !== i || G !== g) return;
    if (full) answer.frame(n, w.cells);
    answer.cost(
      n,
      i,
      tagOf(g.mode, left, stuckFor(E.slips(), g.t)),
      RULES[g.mode].lives > 1,
      w.at < 0 ? w.cells : [w.at],
      w.cells,
      geo.w,
    );
  }, 16);
  /* the squares and the words first, the tag one frame later: see onHint */ cells[i].setAttribute(
    'aria-label',
    nameOf(i),
  );
  if (racing()) {
    stick();
    act('duck');
    ui.feel('error');
    audio.play('wrong');
    return;
  }
  lives(true);
  tools();
  found();
  act('duck');
  say(G.said, true, 'wrong');
  jump();
  aside(RULES[G.mode].lives < 2 ? '' : `${G.treats} ${G.treats === 1 ? 'life' : 'lives'} left.`);
  ui.feel('error');
  audio.play('wrong');
  wait(() => audio.play('treat'), 160);
  if (G.treats <= 1) warm(ui.poseOf('yarn'));
}
const home = i => colOf(G.s, row(i)) === col(i);
/* The first board teaches itself, one rule at a time, each with its reason, and most of them by doing.
   1 the color with one square: she must be there   2 her row: the player crosses it off   3 her column   4 nobody touches her   5 the next color with one free square
   After that the player goes on alone, and Pepper only points when nothing happens for a while or a guess is wrong. A wrong guess costs nothing here. */
let aim = -1,
  next = null,
  idleHint = 0;
const leadEl = $('#lead'),
  leadB = $('#lead1');
const near = (i, k) => i !== k && Math.abs(row(k) - row(i)) < 2 && Math.abs(col(k) - col(i)) < 2,
  all = f => [...Array(n * n).keys()].filter(f),
  first = () => all(k => G.st[k] === PEPPER)[0];
/** The one button of the lesson, instead of the tools. Without words it is gone. soft: it is a way out, not the next step. */
function lead(t, fn, soft) {
  next = t ? fn : null;
  leadEl.classList.toggle('off', !t);
  if (t) {
    leadB.textContent = t;
    leadB.classList.toggle('soft', !!soft);
  }
}
leadB.addEventListener('click', e => {
  if (e.detail && now() - touchedAt < 250) return;
  const f = next;
  if (f) {
    ui.feel('light', 1);
    f();
  }
});
/** Lights these squares and fades the rest. mark: the one to press. */
const show1 = (on, mark = -1) => {
  const s = new Set(on);
  light(k => (k === mark ? ' want one' : s.has(k) ? '' : ' dim'));
};
const crossAll = list => {
  const l = list.filter(k => !G.st[k]);
  if (l.length) E.stroke(() => l.forEach(k => E.cross(k)));
};
const oneFree = () => {
  const l = E.lesson();
  return l?.kind === 'place' ? l : null;
};
function coach(k) {
  clearTimeout(idleHint);
  lesson = k;
  lead('');
  const p = first();
  if (k === 1) {
    const i = all(k => patch.filter(q => q === patch[k]).length === 1)[0];
    aim = i ?? all(home)[0];
    show1([aim], aim);
    say('Every color hides one Pepper. This color has one square: tap it twice.', true);
    lead(
      'I know how to play',
      () => {
        lesson = 0;
        aim = -1;
        lead('');
        plain();
        play.classList.remove('taught');
        say(left());
      },
      true,
    );
  } else if (k === 2) {
    aim = -1;
    const r = all(j => row(j) === row(p));
    if (!r.some(j => !G.st[j])) return coach(3);
    light(j => (row(j) !== row(p) ? ' dim' : G.st[j] ? '' : ' want'));
    say('Found her! Only one in each row. Slide across the others to cross them off.', true);
  } else if (k === 3) {
    crossAll(all(j => col(j) === col(p) && j !== p));
    show1(all(j => col(j) === col(p)));
    say('Only one in each column, too. So these are out.', true);
    lead('Next', () => coach(4));
  } else if (k === 4) {
    crossAll(all(j => near(p, j)));
    show1(all(j => j === p || near(p, j)));
    say('And two Peppers never touch, not even at a corner.', true);
    lead('Next', () => coach(5));
  } else if (k === 5) {
    const s = oneFree();
    if (!s) return alone();
    aim = s.cells[0];
    show1(all(j => patch[j] === patch[aim]));
    say('Look: this color has only one free square left. Tap it twice!', true);
  }
}
/** From here on the player looks for the next one. */
function alone(again) {
  lesson = 0;
  aim = -1;
  lead('');
  plain();
  if (G.found === 1) {
    const p = first();
    crossAll(all(j => j !== p && (row(j) === row(p) || col(j) === col(p) || patch[j] === patch[p] || near(p, j))));
  }
  const k = n - G.found;
  if (!k) return;
  if (again) say(k === 1 ? 'One more! Where is it?' : `${k} to go. Which color has one free square now?`, true);
  else say('Your turn! Which color has only one free square?', true);
  nudge(9000);
}
/** Points at the color, not at the square. */
function nudge(ms) {
  clearTimeout(idleHint);
  const g = G;
  idleHint = wait(() => {
    if (G !== g || over() || !E.teaching || lesson || ui.cur !== play) return;
    const s = oneFree();
    if (!s) return;
    const q = patch[s.cells[0]],
      free = all(j => patch[j] === q && !G.st[j]);
    show1(free.length > 1 ? s.why : all(j => patch[j] === q));
    say('Look here. Only one square is still free, so she’s in it. Tap it twice.', true);
  }, ms);
}
/** A tap that isn't what the lesson is about: the square to press jumps, so nobody thinks the game is stuck. */
function notThat() {
  ui.feel('light', 1);
  const t = aim >= 0 ? [aim] : all(j => cells[j].className.includes('want'));
  if (lesson > 2 && next)
    return void (
      calm.matches ||
      leadB.animate([{ transform: 'none' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 260 })
    );
  if (lesson === 1) say('Not that one. Tap the bright square, twice.', true);
  if (lesson === 2) say('Slide across the bright squares in her row.', true);
  if (lesson === 5) say('Not that one. Tap the free square in the bright color, twice.', true);
  if (!calm.matches)
    for (const j of t)
      cells[j].animate(
        [
          { transform: 'none' },
          { transform: 'scale(1.16) rotate(-4deg)' },
          { transform: 'scale(1.16) rotate(4deg)' },
          { transform: 'none' },
        ],
        { duration: 320 },
      );
}
/** A wrong guess on the first board: why not, and no life lost. */
function whyNot(i) {
  const c = E.clash(i);
  say(c.text || 'Not here. Look for a color with only one free square.', true);
  ui.feel('error');
  audio.play('untap');
  act('duck');
  if (c.at >= 0) light(k => (k === i ? ' bad' : k === c.at ? ' at' : ' dim'));
  clearTimeout(badT);
  badT = wait(plain, 2600);
  nudge(3200);
}

/* ---------- moves ---------- */
/** Crosses or pencils squares, or clears them. A drag is one step for Undo. */
function mark(list, v, what) {
  if (held()) return;
  if (lesson === 2) {
    list = list.filter(i => row(i) === row(first()) && !G.st[i]);
    if (!list.length) return hand?.drawn ? undefined : notThat();
    what = CROSS;
    v = true;
  } else if (lesson)
    return list[0] === aim ? say('Once more, a little faster. Or hold it until she shows up.', true) : notThat();
  for (const i of list) (what === MAYBE ? E.maybe : E.cross).call(E, i, v);
}
function place(i, tapped, meant) {
  if (held() || G.st[i] === PEPPER || G.bad[i]) return;
  if (lesson && i !== aim && !(lesson === 5 && home(i))) return notThat();
  /* another right one is fine too */ if (E.teaching && !home(i)) return whyNot(i);
  if (brave()) {
    unask();
    return ask(i, tapped);
  }
  plain();
  E.guess(i, tapped, meant);
}
const cleared = () =>
  say(
    mode === 'pepper'
      ? 'Cross cleared. Tap again to place her.'
      : only()
        ? 'Cross cleared. Choose Pepper below to place her.'
        : 'Cross cleared. Tap twice to place her.',
  );
/** A guess with the Pepper tool or a key. A square that is crossed off is cleared first, so nobody pays for a square they had already ruled out. The words are the same whether she is there or not. */
function guess(i, meant) {
  if (lesson || G.st[i] !== CROSS || G.bad[i]) return place(i, false, meant);
  if (held()) return;
  plain();
  mark([i], false, CROSS);
  cleared();
}
/** A tap where nothing can change: Pepper, or a mistake. Not right after the taps that put it there. */
let foundAt = -1e4,
  lastFound = -1;
function already(i) {
  if (stray(i) || (G.st[i] === PEPPER && i === lastFound && now() - foundAt < 700)) return;
  shiver(cells[i]);
  ui.feel('light', 1);
  audio.play('off');
  if (!racing()) say(G.st[i] === PEPPER ? 'Pepper is already here.' : 'She isn’t here. You tried this one.');
}
/** What a tap on square i means now: true to set, false to clear, null for nothing. */
const wish = (i, what) => {
  const st = G.st[i];
  return st === PEPPER || G.bad[i] ? null : st !== what;
};

/* ---------- fingers and the mouse ---------- */
const only = () => S().set.only && !lesson; // the switch: a double tap and a hold place nobody
const HOLD = 380,
  TWICE = 340;
let hand = null,
  touchedAt = -1e4,
  lastTap = { i: -1, t: 0, off: false }; // off: the square was crossed off before that tap
let owed = null,
  pinched = false;
const down = new Map(); // owed: the first of two fingers, still down. down: where each finger landed
const at = (x, y) => {
  const c = Math.floor(((x - geo.x) / geo.w) * n),
    r = Math.floor(((y - geo.y) / geo.w) * n);
  return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c;
};
function show(i, kind) {
  // where the finger is: a white square that follows it, and on big boards a magnifier above it
  if (i < 0 || !G || G.st[i] === PEPPER) {
    press.style.visibility = 'hidden';
    lens.style.visibility = 'hidden';
    return;
  }
  press.className = kind;
  press.style.transform = `translate(${col(i) * 100}%,${row(i) * 100}%)`;
  press.style.visibility = 'visible';
}
const lensOff = () => {
  if (lens.style.visibility !== 'hidden') lens.style.visibility = 'hidden';
};
function zoom(i, x, y, kind) {
  const r = row(i),
    c = col(i);
  for (let k = 0; k < 9; k++) {
    const yy = r + ((k / 3) | 0) - 1,
      xx = c + (k % 3) - 1,
      off = xx < 0 || yy < 0 || xx >= n || yy >= n,
      j = yy * n + xx,
      k2 = off ? 'c off' : classOf(j) + (k === 4 && kind && G.st[j] !== PEPPER ? ' ' + kind : '');
    if (panes[k].className !== k2) panes[k].className = k2;
  }
  const L = 138,
    px = x - geo.x,
    py = y - geo.y;
  let lx = px - L / 2,
    ly = py - L - 46;
  if (ly < -geo.top) {
    ly = Math.max(-geo.top, py - L / 2);
    lx = px > geo.w / 2 ? px - L - 56 : px + 56;
  } // no room above the finger: beside it
  lx = Math.max(4 - geo.left, Math.min(geo.room - geo.left - L - 4, lx));
  lens.style.transform = `translate(${lx | 0}px,${ly | 0}px)`;
  lens.style.visibility = 'visible';
}
function letGo(more) {
  if (!more) owed = null;
  if (!hand) return;
  clearTimeout(hand.timer);
  clearTimeout(hand.peek);
  hand = null;
  press.style.visibility = 'hidden';
  lensOff();
}
/** The finger lifts, or the next one lands before it does: what it was about to do happens now. */
function finish(h = hand) {
  if (h === hand) letGo(true);
  if (!h || h.at < 0 || over()) return;
  if (!h.drawn && !lesson && wish(h.at, CROSS) === null) return already(h.at);
  if (h.held || h.mode === 'pepper') guess(h.at, h.held);
  else if (!h.drawn && h.v !== null) {
    mark([h.at], h.v, h.what);
    if (h.slow && !h.v && G.st[h.at] === EMPTY && !lesson) say('To place Pepper, tap twice faster, or hold.');
  }
}
function draw(i) {
  // the finger drags across square i
  const st = G.st[i];
  if (st === PEPPER || G.bad[i]) return;
  if (hand.v ? (hand.what === CROSS ? st === CROSS : st !== EMPTY) : st !== hand.what) return;
  mark([i], hand.v, hand.what);
}
board.addEventListener('pointerdown', e => {
  if (held() || (e.button && e.button !== 2) || now() < readyAt) return;
  const i = at(e.clientX, e.clientY);
  if (i < 0) return;
  touchedAt = now();
  if (picked >= 0) {
    if (i === picked) return;
    unask();
    say(left());
  }
  if (e.button === 2) {
    if (!hand && !lesson) {
      const v = wish(i, MAYBE);
      if (hinting) E.closeHint();
      else plain();
      if (v !== null) mark([i], v, MAYBE);
    }
    return;
  } // the other button leaves a paw print, whatever tool is picked. It never guesses
  if (e.isPrimary) {
    down.clear();
    pinched = false;
  }
  down.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinched) return;
  if (hand?.drawn && now() - hand.t < 200) {
    pinched = true;
    const more = G.hist.length > hand.h;
    letGo();
    if (more) E.undo();
    return;
  } // the first finger of a pinch was quicker than the second
  if (hand) {
    if (hand.drawn || hand.held) return;
    owed = hand;
    letGo(true);
  } // two thumbs tapping fast: neither tap is lost. The first one counts when it lifts, for two fingers that move are a pinch
  const again = lastTap.i === i && now() - lastTap.t < TWICE,
    slow = !again && lastTap.i === i && !lastTap.off && now() - lastTap.t < 700,
    off = again ? lastTap.off : G.st[i] === CROSS;
  lastTap = { i: again ? -1 : i, t: now(), off };
  if (again && ((mode === 'cross' && !only()) || (mode === 'pepper' && off))) {
    try {
      board.setPointerCapture(e.pointerId);
    } catch {}
    return off ? cleared() : place(i, true, true);
  } // a double tap places her, and takes back what its first tap did. On a square that was crossed off, it only clears it
  if (hinting) E.closeHint();
  else if (lit && !lesson && !stray(i)) plain();
  try {
    board.setPointerCapture(e.pointerId);
  } catch {}
  const what = lesson ? CROSS : mode === 'maybe' ? MAYBE : CROSS,
    v = lesson ? true : wish(i, what);
  hand = {
    id: e.pointerId,
    at: i,
    first: i,
    x: e.clientX,
    y: e.clientY,
    x0: e.clientX,
    y0: e.clientY,
    mode,
    what,
    v,
    drawn: false,
    held: false,
    touch: e.pointerType !== 'mouse',
    timer: 0,
    t: now(),
    h: G.hist.length,
    slow: slow && mode === 'cross' && !only(),
  }; // slow: a double tap that took too long
  hand.kind = mode === 'pepper' ? 'gp' : v === null ? '' : v ? (what === MAYBE ? 'gm' : 'gx') : 'go';
  if (v !== null) show(i, hand.kind);
  if (mode === 'cross' && v && !only())
    hand.timer = wait(() => {
      const h = hand;
      if (!h || h.drawn || h.at !== h.first) return;
      h.held = true;
      lastTap.i = -1;
      show(h.at, 'gp');
      lensOff();
      ui.feel('light');
      say(brave() ? 'Lift to pick this square. Slide away to cancel.' : 'Lift to place her. Slide away to cancel.');
    }, HOLD);
  if (n > 8 && hand.touch)
    hand.peek = wait(() => {
      const h = hand;
      if (h && h.at === i && !h.held) zoom(i, h.x, h.y, h.kind);
    }, 110); // a quick tap needs no magnifier
  const lean = (col(i) / (n - 1) - 0.5) * 2;
  if (!calm.matches)
    watch.style.transform = `translateX(${(lean * 7).toFixed(1)}px) rotate(${(lean * 2.2).toFixed(2)}deg)`;
});
const slip = (h, x, y) => Math.hypot(x - h.x0, y - h.y0) < Math.min(10, (geo.w / n) * 0.35); // a finger that rolls over an edge is not dragging
board.addEventListener('pointermove', e => {
  if (down.size > 1 && !pinched && (owed || (hand && !hand.drawn && !hand.held))) {
    const [x, y] = down.get(e.pointerId) || [e.clientX, e.clientY];
    if (Math.hypot(e.clientX - x, e.clientY - y) > Math.max(10, (geo.w / n) * 0.35)) {
      pinched = true;
      letGo();
      lastTap.i = -1;
      plain();
      return;
    }
  } // two fingers that move want a closer look, not crosses
  const h = hand;
  if (!h || e.pointerId !== h.id) return;
  const all = e.getCoalescedEvents?.(),
    was = h.at;
  if (!h.held && !slip(h, e.clientX, e.clientY)) clearTimeout(h.timer); // on the way to a slide, not a guess
  const go = () => {
    for (const p of all?.length ? all : [e]) {
      if (!hand) return;
      const steps = Math.max(1, Math.ceil(Math.hypot(p.clientX - h.x, p.clientY - h.y) / (geo.w / n / 2.5))),
        ox = h.x,
        oy = h.y;
      h.x = p.clientX;
      h.y = p.clientY;
      if (at(h.x, h.y) === h.at) continue;
      for (let k = 1; k <= steps; k++) {
        // a fast finger skips squares: walk the line between
        const x = ox + ((h.x - ox) * k) / steps,
          y = oy + ((h.y - oy) * k) / steps,
          i = at(x, y);
        if (i === h.at || (!h.drawn && slip(h, x, y))) continue;
        if (h.held) {
          letGo();
          return say(lesson ? 'Tap the bright square twice.' : left());
        }
        if (lesson && lesson !== 2) {
          h.at = i;
          clearTimeout(h.timer);
          continue;
        }
        if (i < 0) {
          if (!h.drawn) {
            h.at = -1;
            clearTimeout(h.timer);
          }
          continue;
        }
        clearTimeout(h.timer);
        if (!h.drawn) {
          h.drawn = true;
          h.mode = 'cross';
          h.v ??= true;
          h.kind = h.v ? (h.what === MAYBE ? 'gm' : 'gx') : 'go';
          lastTap.i = -1;
          draw(h.first);
        }
        h.at = i;
        draw(i);
        if (!hand) return;
      }
    }
  };
  if (at(e.clientX, e.clientY) !== was || all?.length > 1) {
    if (h.held || lesson) go();
    else E.stroke(go, h.drawn);
  }
  if (!hand || h.at === was) return;
  show(h.at, h.kind);
  if (n > 8 && h.touch && h.at >= 0) zoom(h.at, e.clientX, e.clientY, h.drawn ? '' : h.kind);
  else lensOff();
});
const lifted = e => {
  down.delete(e.pointerId);
  if (!down.size) pinched = false;
};
board.addEventListener('pointerup', e => {
  lifted(e);
  if (owed?.id === e.pointerId) {
    const h = owed;
    owed = null;
    touchedAt = now();
    finish(h);
  } else if (hand?.id === e.pointerId) {
    touchedAt = now();
    finish();
  }
});
board.addEventListener('pointercancel', e => {
  lifted(e);
  if (owed?.id === e.pointerId) owed = null;
  else if (hand?.id === e.pointerId) letGo(true);
});
board.addEventListener('contextmenu', e => e.preventDefault());
board.addEventListener(
  'touchstart',
  e => {
    if (e.cancelable) e.preventDefault();
  },
  { passive: false },
); // no made-up mouse events and no focus after every tap: a third less work
board.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); // otherwise a fast drag can swallow the next tap
/** VoiceOver, Switch Control and the like press a square without touching it. */
box.addEventListener('click', e => {
  const i = cells.indexOf(e.target.closest('.c'));
  if (i < 0 || over() || now() - touchedAt < 900) return;
  if (hinting) E.closeHint();
  unask();
  press1(i);
});
const press1 = i => {
  if (!lesson && wish(i, CROSS) === null) return already(i);
  if (mode === 'pepper') return guess(i);
  if (lesson && i === aim) return place(i, false, true);
  const what = mode === 'maybe' && !lesson ? MAYBE : CROSS,
    v = wish(i, what);
  if (v !== null) mark([i], v, what);
};

/* ---------- keys ---------- */
const focus = i => {
  if (cells[cur]) cells[cur].tabIndex = -1;
  cur = i;
  cells[i].tabIndex = 0;
  cells[i].focus({ preventScroll: true });
};
box.addEventListener('focusin', e => {
  const i = cells.indexOf(e.target);
  if (i >= 0 && i !== cur) {
    cells[cur].tabIndex = -1;
    cur = i;
    cells[i].tabIndex = 0;
  }
});
addEventListener('keydown', e => {
  if (ui.cur !== play || !$('#sheet').hidden || !G || over() || e.metaKey || e.altKey || (e.ctrlKey && e.key !== 'z'))
    return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key,
    on = box.contains(document.activeElement),
    a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  const clampd = v => Math.max(0, Math.min(n - 1, v));
  if (a) {
    e.preventDefault();
    return focus(on ? clampd(row(cur) + a[1]) * n + clampd(col(cur) + a[0]) : cur);
  }
  if (on && (k === 'Home' || k === 'End')) {
    e.preventDefault();
    return focus(e.ctrlKey ? (k === 'Home' ? 0 : n * n - 1) : row(cur) * n + (k === 'Home' ? 0 : n - 1));
  }
  if (e.repeat || (picked >= 0 && !on)) return;
  if (picked >= 0) {
    unask();
    if (k !== 'Enter') say(left());
  }
  if (k === 'z') {
    e.preventDefault();
    return undo();
  }
  if (k === 'h') return hint();
  if (k === 'f') return find();
  if (k === 'c' || k === 'p') {
    setMode(k === 'c' || mode === 'maybe' ? 'cross' : 'maybe');
    return keepMode();
  }
  if (!on) return;
  if ((k === 'x' || k === ' ' || k === 'Enter') && !lesson && wish(cur, CROSS) === null) {
    e.preventDefault();
    if (hinting) E.closeHint();
    return already(cur);
  }
  if (k === 'x' || k === ' ') {
    e.preventDefault();
    if (hinting) E.closeHint();
    mode === 'pepper' && k === ' '
      ? guess(cur)
      : mark(
          [cur],
          wish(cur, mode === 'maybe' && !lesson ? MAYBE : CROSS),
          mode === 'maybe' && !lesson ? MAYBE : CROSS,
        );
  } else if (k === 'Enter') {
    e.preventDefault();
    if (hinting) E.closeHint();
    guess(cur);
  }
});

/* ---------- buttons: they answer when the finger lands, except the ones that cost something ---------- */
let tool = { t: -1e4, x: 0, y: 0 };
/* the last tap on a tool */ const held2 = e => {
  tool = { t: now(), x: e.clientX, y: e.clientY };
};
const tap = (b, fn) => {
  let last = -1e4;
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    last = now();
    held2(e);
    fn();
  });
  b.addEventListener('click', () => {
    if (now() - last > 900) fn();
  });
};
/** Help costs something, so it waits until the finger lifts, and sliding off the button calls it off. */
const lift = (b, fn) => {
  let id = null,
    last = -1e4;
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    id = e.pointerId;
    try {
      b.setPointerCapture(id);
    } catch {}
  });
  b.addEventListener('pointercancel', () => {
    id = null;
  });
  b.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    id = null;
    last = now();
    held2(e);
    const r = b.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) fn();
  });
  b.addEventListener('click', () => {
    if (now() - last > 900) fn();
  });
};
/** A button that can't do it now says so on the spot, and why above the board. */
const cannot = b => {
  shiver(b.firstElementChild);
  ui.feel('light', 1);
  audio.play('off');
};
const undo = () => {
  if (held()) return;
  plain();
  if (slipped) {
    slipped = false;
    cannot(undoB);
    return say('A wrong guess can’t be undone.');
  }
  if (!E.canUndo) {
    cannot(undoB);
    return say('Nothing to undo.');
  }
  const ev = G.hist.at(-1).filter(e => !G.bad[e[0]]),
    t = tookBack(ev, G.st);
  E.undo();
  ui.feel('light');
  audio.play('untap');
  if (!lesson) {
    answer.undone(
      n,
      ev.map(e => e[0]),
    );
    say(t);
  }
};
const hint = () => {
  if (over() || lesson || !RULES[G.mode].help) return;
  if (hinting) return doIt();
  plain();
  slipped = false;
  E.hint();
  if (!hinting) cannot($('#hint'));
};
const find = () => {
  if (over() || lesson || !RULES[G.mode].help) return;
  plain();
  slipped = false;
  if (E.find()) {
    audio.play('ball', { yes: true });
    act('hop');
  } else if (!E.left('finds')) cannot($('#find'));
};
const doIt = () => {
  if (!hinting) return;
  E.doHint();
};
modes.forEach(b =>
  tap(b, () => {
    if (mode === b.dataset.m) return;
    setMode(b.dataset.m);
    keepMode();
    ui.feel('selection', 1);
    if (over() || lesson || hinting) return;
    say(
      {
        cross: CROSSING(),
        maybe: 'Tap squares where she might be. Nothing is checked.',
        pepper: brave()
          ? 'Tap a square to pick it. I ask once more before it counts.'
          : `Tap a square to place her. A wrong one costs ${RULES[G.mode].cost(timed(), E.slips(), G.t)}.`,
      }[mode],
    );
  }),
);
play.querySelectorAll('[data-say]').forEach(b =>
  tap(b, () => {
    if (racing()) duel.say(b.dataset.say);
  }),
);
tap(undoB, undo);
lift($('#hint'), hint);
lift($('#find'), find);
// They come up where Hint was, so the second tap of a double tap there doesn't count. Any other tap does, however fast.
$('#doit').addEventListener('click', e => {
  if (e.detail && ui.twin(e, tool)) return;
  doIt();
});
$('#nohint').addEventListener('click', e => {
  if (e.detail && ui.twin(e, tool)) return;
  E.closeHint();
});

/* ---------- the pause sheet ---------- */
const { row: line, sheet, closeSheet } = ui,
  styleName = () => LOOKS.find(l => l[0] === look())[1];
export function pause() {
  if (over() || ui.cur !== play) return;
  if (!$('#sheet').hidden) return closeSheet();
  letGo();
  if (picked >= 0) {
    unask();
    return say(left());
  }
  if (racing()) return duel.leave();
  menu();
}
/** Where leaving this board leads, and what the button there says. */
const origin = () => ({ d: 1, l: 1, x: 2, e: 2, h: 2 })[G.mode] || 0,
  wayOut = () => ['Home', 'Back to Daily', 'Back to Modes'][origin()];
let tune = false; // the music was on when Sound was switched off here
function menu() {
  const btn = (a, t, note = '', c = '') =>
      `<button class="btn ${c}" data-a="${a}"><span>${t}</span>${note && `<small>${note}</small>`}</button>`,
    flip = (a, t, on) =>
      `<button class="row" role="switch" aria-checked="${on}" data-a="${a}"><span>${t}</span><span class="sw"></span></button>`,
    set = S().set,
    loud = () => set.sound || set.music;
  sheet(
    `<div class="pausing"><h2>${brave() ? 'The clock keeps running' : `${rushing() ? 'Rush' : title()} is paused`}</h2>${brave() ? '<p>It only stands still between two boards.</p>' : ''}${flip('sound', 'Sound', loud())}${flip('night', 'Night mode', night())}${line('look', 'Board style', styleName())}${line('how', 'How to play')}<div class="btns">${rushing() || brave() ? '' : btn('restart', 'Restart')}${btn('home', wayOut(), rushing() ? 'Ends this rush' : brave() ? 'The clock runs on' : 'Your board waits')}${btn('go', 'Keep going', '', 'go')}</div></div>`,
    {
      sound: b => {
        if (loud()) {
          tune = set.music;
          set.sound = set.music = false;
        } else {
          set.sound = true;
          set.music = tune;
        }
        E.save();
        E.emit('set', 'sound');
        b.setAttribute('aria-checked', loud());
      },
      look: () => styles(menu),
      night: b => {
        set.night = flipped();
        E.save();
        setNight(set.night);
        b.setAttribute('aria-checked', night());
      },
      how: () => how(menu),
      go: closeSheet,
      home: () => {
        if (brave()) {
          closeSheet();
          stopEnd();
          return risk.leave();
        }
        const i = origin();
        closeSheet();
        leave(i);
      },
      restart: () => {
        sheet(
          `<h2 class="ask2">Start this board again?</h2><p>Everything you marked goes. Lives, hints and the time stay as they are.</p><div class="btns">${btn('yes', 'Restart', '', 'erase')}${btn('go', 'Keep going', '', 'go')}</div>`,
          {
            yes: () => {
              closeSheet();
              E.restart();
            },
            go: closeSheet,
          },
        );
        $('#sheet .out').innerHTML = `<img src="${ui.poseOf('curl')}" alt="">`;
      },
    },
  );
  $('#sheet .out').innerHTML = `<img src="${ui.poseOf('curl')}" alt="">`;
}
$('#pause').onclick = pause;
const leave = i => {
  stopEnd();
  E.quit();
  G = null;
  wide(false);
  ui.home(i);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ui.cur === play && !over() && $('#sheet').hidden) {
    letGo();
    if (!racing() && !brave()) menu();
  }
});
/** Pick how the board looks. The board behind changes at once, and nothing about the game does. Also opened from Settings. */
export function styles(from = closeSheet) {
  const k = look(),
    redraw = () => {
      E.save();
      if (G) {
        play.style.setProperty('--ink', INK(ground()));
        paper();
      }
    };
  sheet(
    `<h2>Pick your board</h2><div class="looks" role="radiogroup" aria-labelledby="sheetT">${LOOKS.map(([id, t]) => `<button role="radio" aria-checked="${id === k}" tabindex="${id === k ? 0 : -1}" data-look="${id}">${sample(id, prints(), ui.headOf())}<span>${t}</span></button>`).join('')}</div><p class="about" role="status">${LOOKS.find(l => l[0] === k)[2]}</p>${ui.sw('prints', 'Patterns on the colors', prints())}${line('ok', 'Done', '', 'go')}`,
    {
      prints: () => {
        S().plain = prints();
        redraw();
        again('[data-a=prints]');
      },
      ok: from,
    },
  );
  const again = q => {
      styles(from);
      $('#panel ' + q)?.focus({ preventScroll: true });
    },
    all = [...$('#panel .looks').children];
  all.forEach((b, i) => {
    b.onclick = () => {
      S().set.look = b.dataset.look;
      S().set.own = true;
      all.forEach(q => {
        q.setAttribute('aria-checked', q === b);
        q.tabIndex = q === b ? 0 : -1;
      });
      $('#panel .about').textContent = LOOKS[i][2];
      b.focus({ preventScroll: true });
      redraw();
      ui.feel('selection', 1);
    };
    /* the six samples stay as they are: making them again took longer than the board */ b.onkeydown = e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) {
        e.preventDefault();
        all[(i + d + all.length) % all.length].click();
      }
    };
  });
}
const mini = (cs, m) =>
  `<div class="mini" aria-hidden="true">${cs
    .split('')
    .map(
      (c, i) =>
        `<i class="${{ x: 'x', p: 'p', b: 'b' }[m[i]] || ''}" style="background-color:${{ m: 'var(--marigold)', c: 'var(--cobalt)', p: 'var(--pink)', w: 'var(--paper)', l: 'var(--leaf)' }[c]}"></i>`,
    )
    .join('')}</div>`;
export const how = (from = closeSheet) => {
  const g = G && G === E.G ? RULES[G.mode] : null;
  return sheet(
    `<h2>${g?.name ? `How ${g.name} works` : 'How to play'}</h2><div class="rules"><figure>${mini('mmcmmcppc', 'xxp..x..x')}<figcaption>One Pepper in every row and column.</figcaption></figure><figure>${mini('mmmmmcccc', 'xpxxx....')}<figcaption>One Pepper in every color.</figcaption></figure><figure>${mini('wlwlllwlw', 'xxxxpxxxx')}<figcaption>Two never touch, even at a corner.</figcaption></figure></div><p><b>Where to start:</b> the color with the fewest free squares. If only one is left, she’s in it.</p><p>Tap squares where she can’t be, or slide across many. ${only() ? 'To place Pepper, switch to Pepper below.' : 'Tap a square twice to place Pepper, hold it, or switch to Pepper below.'} ${g ? g.how(timed()) : ANYWHERE} ${g && modes[1].hidden ? '' : 'Not sure yet? The Maybe button leaves a paw print. It is only a note for you.'}</p>${line('ok', 'Got it', '', 'go')}`,
    { ok: from },
  );
};

/* ---------- what the engine says ---------- */
let coached = false; // the first lesson has its own words, and the engine's come right after them
E.on('start', g => open(g || E.G));
E.on('cells', ({ list, why }) => {
  if (!G || G !== E.G) return;
  if (why === 'slip' || why === 'found') {
    if (why === 'found') plain();
    paint(list[0]);
    if (why === 'found') land(list[0]);
    return;
  }
  if (told >= 0) read();
  else if (lit && !lesson) plain();
  const one = list.length === 1 && why !== 'undo';
  for (const i of list) paint(i);
  if (one && G.st[list[0]]) land(list[0]);
  if (why === 'fill') return void wait(() => audio.play('ripple'), 60);
  if (why === 'undo') return found();
  slipped = false;
  ui.feel('selection');
  audio.play(list.length > 3 && !hand ? 'ripple' : why === 'clear' ? 'untap' : 'tap', {
    step: hand?.drawn ? (hand.k = Math.min(20, (hand.k || 0) + 1)) : 0,
  });
  if (lesson === 2 && !all(j => row(j) === row(first()) && !G.st[j]).length) {
    letGo();
    wait(() => {
      if (lesson === 2) coach(3);
    }, 450);
  } else if (lesson === 2) light(j => (row(j) !== row(first()) ? ' dim' : G.st[j] ? '' : ' want'));
});
E.on('found', i => {
  if (!G || G !== E.G) return;
  slipped = false;
  found();
  act('hop');
  ui.feel('success');
  audio.play('place', { step: G.found - 1, of: n });
  aside(`Row ${row(i) + 1}, column ${col(i) + 1}.`);
  foundAt = now();
  lastFound = i;
  if (E.teaching) {
    G.found === 1 && lesson ? coach(2) : alone(true);
    coached = true;
    queueMicrotask(() => {
      coached = false;
    });
  }
  if (n - G.found === 2) warm(winner());
});
E.on('slip', onSlip);
E.on('hint', onHint);
E.on('tools', () => {
  if (G && G === E.G) {
    if (hinting) wait(tools, 60);
    else tools();
    found();
    lives();
  }
}); // a hint covers the tools: their new numbers get a frame of their own
E.on('say', t => {
  if (G && !racing() && ui.cur === play && !coached)
    saySoon(t, true, told >= 0 && t === G.said ? 'wrong' : /^(Found her|That’s all)/.test(t) ? 'good' : '');
});
E.on('second', () => {
  if (ui.cur === play && !over()) time();
});
/** An open hint and the marks of a wrong guess end with their board, or the next board would think they are still there. */
$('#ask').onclick = () => {
  if (!over()) {
    letGo();
    how();
  }
};
const shut = () => {
  clearTimeout(idleHint);
  lesson = 0;
  letGo();
  unask();
  unstick();
  stopEnd();
  clearTimeout(badT);
  lit = false;
  forget();
  if (hinting) {
    hinting = false;
    hintbar(false);
  }
  G = null;
};
E.on('quit', shut);
E.on('adopt', shut);
E.on('rushclear', () => {
  letGo();
  named();
  time(true);
  hop();
  audio.play('star', { step: 2 });
});

/* ---------- the moment every Pepper is found ---------- */
let endT = 0,
  skip = null;
const stopEnd = () => {
  clearTimeout(endT);
  endT = 0;
  stamp.hidden = true;
  if (skip) {
    removeEventListener('pointerdown', skip, true);
    skip = null;
  }
};
function hop() {
  if (calm.matches) return;
  if (ui.moves.on) return ui.moves.hop(cells);
  let k = 0;
  for (let i = 0; i < n * n; i++)
    if (G.st[i] === PEPPER)
      cells[i].animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-34%) scale(1.12)' },
          { transform: 'scale(1.06,.94)' },
          { transform: 'none' },
        ],
        { duration: 340, delay: k++ * 45, easing: 'steps(5)' },
      );
}
/** Shows `fn` after a moment on the board, or at the first tap. */
function after(ms, fn) {
  stopEnd();
  const g = G,
    run = () => {
      stopEnd();
      if (G === g && E.G === g && ui.cur === play) fn();
    };
  endT = wait(run, calm.matches ? Math.min(ms, 500) : ms);
  wait(() => {
    if (endT && G === g)
      addEventListener(
        'pointerdown',
        (skip = e => {
          if (ui.cur === play) ui.meant(e);
          run();
        }),
        true,
      );
  }, 380);
}
/** When the poster comes: win-moment.js opens it out of her square, and with less motion there is nothing to wait for. */
const opensIn = ms => (calm.matches ? 0 : ui.moves.on ? ui.moves.win : ms);
E.on('win', d => {
  if (!G) return;
  letGo();
  plain();
  found();
  hop();
  time(true);
  say(d.perfect && (d.mode !== 'j' || d.id) ? 'Perfect paws! No mistakes, no hints.' : 'That’s all of them.', true);
  ui.feel('success');
  wait(() => (d.perfect ? audio.finish() : audio.play('win')), 140);
  after(opensIn(d.perfect ? 1250 : 850), () => won(d));
});
/** A round of a race is done. What comes next is up to both, so duel.js says it. */
E.on('raced', () => {
  if (!G) return;
  letGo();
  plain();
  found();
  hop();
  time(true);
  ui.feel('success');
  wait(() => audio.play('win'), 140);
});
/** Hardcore: the board is cleared, or the one life is gone. */
E.on('safe', () => {
  if (!G) return;
  letGo();
  plain();
  found();
  hop();
  time(true);
  say('That’s all of them.', true);
  ui.feel('success');
  wait(() => audio.play('win'), 140);
  after(opensIn(850), () => risk.safe());
});
E.on('fallen', () => {
  if (!G) return;
  letGo();
  after(500, () => risk.fallen());
});
E.on('lose', () => {
  if (!G) return;
  letGo();
  after(0, lost);
});
E.on('rushend', d => {
  letGo();
  if (G) {
    if (d.why === 'time') ticks.nodeValue = '0:00';
  }
  after(0, () => rushed(d));
});

/* ---------- posters ---------- */
const DAY = 60,
  { some, end, still, cheer, HIGH, go } = ui;
const naps = () => {
  const k = cards.dailies || 0;
  return k % 7 || (k && S().daily[E.dayKey()] ? 7 : 0);
};
/** The row of treats on the poster after a board, once the cards are there: see treat-row.js. */
export const earned = paid => (page('cards') ? treatRow({ paid }) : '');
/** A place gained among your friends with these points. Counted here, the server says the same a moment later. */
function gained(d) {
  const w = d.counts ? people.tally(d.points) : null;
  if (!w || w.held || !d.points) return '';
  const at = p => 1 + w.pals.filter(r => r.points > p).length,
    now = at(w.points);
  return now < at(w.points - d.points) ? `+${some(d.points, 'point')}. You’re ${nth(now)} this week` : '';
}
const canJoin = () => !!people.api && !people.on() && !people.young() && navigator.onLine !== false;
/** Somebody who is still learning isn't asked to sign up before level 8. */
const FIRST = () => (S().intro ? 8 : 3);
/** Pepper asks once, after level 3 or 8, and never on the day she already asked about a card. True when she does. */
function joins(next) {
  const j = S().join;
  if (!canJoin() || j.lvl || S().lvl < FIRST() || j.day === E.dayKey()) return false;
  j.lvl = true;
  E.save();
  go('guard', 'level', next);
  return true;
}
/** "1 mistake, 1 hint." */
const slips = d => {
  const l = [
    [d.misses, 'mistake'],
    [d.hints, 'hint'],
    [d.finds, 'find'],
  ]
    .filter(a => a[0] > 0)
    .map(a => some(...a));
  if (d.losses && l.length) l[0] += ' in all';
  /* the tries before this one count, too */ return l.length ? `${l.join(', ')}.` : '';
};
function won(d) {
  const mine = d.mode === 'j' && d.first,
    lvl = S().lvl,
    first = mine && (S().intro ? d.id === 2 && !!cards.can(0) : d.id === 0 && cards.free > 0),
    calmly = mine && early(6),
    came = mine && fresh(),
    day = d.mode === 'd',
    paid = d.treats || 0,
    ask = mine && canJoin() && !S().join.lvl && lvl >= FIRST() && S().join.day !== E.dayKey();
  const ink = ownInk() === 'marigold' ? 'cobalt' : 'marigold',
    hit = mine && lvl % 50 === 0 && d.id === lvl - 1;
  const lasted = () => (day && !d.again ? ran(d).time : (d.time ?? d.ms)),
    took = () => clock(lasted()); // the time that counts. The server may add to it a moment later
  /** How it came about, or which one counts when this wasn't the first. */
  const extra = () => {
    if (d.again && (day || (d.mode === 'l' && S().daily[d.id]))) return `Your first try counts: ${clock(ran(d).time)}.`;
    const add = d.added || 0,
      off = Math.floor(lasted() / 1000) - Math.floor((d.ms + add) / 1000),
      l = [`${clock(d.ms)} played`, add && `${clock(add)} added`, off > 0 && `${clock(off * 1000)} away`].filter(
        Boolean,
      );
    return l.length > 1 ? `${l.join(', ')}.` : '';
  };
  const up = gained(d),
    told = later();
  if (d.pic != null) told.pic = d.pic;
  if (d.best && d.mode === 'j') told.best = d.id;
  if (d.earn && !early(LEARN)) gave(d.earn);
  if (!ui.moves.on || !ui.wide.matches) wide(false);
  /* else the window stays wide until the next screen: win-moment.js */ if (first)
    return end({
      ink: 'marigold',
      art: cheer(),
      numb: HIGH,
      big: S().intro ? 'Yay' : clock(d.ms),
      word: 'You did it',
      note: 'She left you something.',
      main: 'See what',
      go: () => go('gift'),
      tabs: [],
      back: () => go('gift'),
    });
  const lead = innerWidth < 300 && app.classList.contains('large') ? 'Level' : 'Play level',
    next = {
      j: () => E.play(d.id + 1),
      d: () => E.play(lvl),
      l: () => {
        E.quit();
        go('month');
      },
      e: () => E.playEndless(true),
    }[d.mode],
    main = {
      j: `${lead} ${(d.id + 2).toLocaleString('en-US')}`,
      d: `${lead} ${(lvl + 1).toLocaleString('en-US')}`,
      l: 'Calendar',
      e: 'Another board',
    }[d.mode];
  const onward = () => {
      if (mine && joins(next)) return;
      next();
    },
    away = () => {
      const i = day || d.mode === 'l' ? 1 : d.mode === 'e' ? 2 : 0;
      if (mine && joins(() => leave(i))) return;
      leave(i);
    };
  const tight = ui.land.matches && innerHeight < 480 && app.classList.contains('large'); // large words beside the picture on a phone on its side: one short line
  const bits = () =>
    tight
      ? [extra() || (day && d.seventh ? 'Seven daily puzzles!' : paid ? `${some(paid, 'treat')}.` : '')].filter(Boolean)
      : [
          extra(),
          d.mended ? `Streak mended: ${some(d.mended, 'day')} in a row.` : '',
          day ? '' : d.perfect ? 'No mistakes, no hints.' : slips(d),
          day && k > 1 ? `${k} days in a row.` : '',
          day && d.seventh
            ? 'Seven daily puzzles! That brings 60 extra treats.'
            : day && paid
              ? `${some(7 - (naps() % 7), 'more daily puzzle')} for 60 extra treats.`
              : paid
                ? `${some(paid, 'treat')} for ${d.big ? 'a big one' : d.hard ? 'a hard one' : 'you'}.${mine && early(6) ? ' Treats open card packs.' : ''}`
                : (!mine && d.mode !== 'e') || !page('cards')
                  ? ''
                  : (cards.today || 0) >= DAY
                    ? 'No more treats from boards today.'
                    : 'No treats for this one.',
          d.away ? 'Offline, so no leaderboard points.' : '',
        ].filter(Boolean);
  const k = day ? E.streak() : 0,
    mend = day && E.mend(),
    past = day
      ? Object.entries(S().daily)
          .filter(([id, v]) => id !== d.id && v?.ms > 0)
          .sort()
          .slice(-30)
          .map(([id, v]) => dayTime(id, v))
          .sort((a, b) => a - b)
      : [],
    usual = past.length > 2 ? past[past.length >> 1] : 0,
    than = () => (lasted() < usual ? `Faster than your usual ${clock(usual)}` : `Your usual is ${clock(usual)}`);
  const friends = day && people.on() && people.me().pals > 0; // your place among them takes the server a moment
  const way = mine && !ask && !came && !calmly && !(canJoin() && lvl % 10 === 0) && meet(); // one more way to play, on a day with room for it
  const leaveTo = fn => () => {
      E.quit();
      G = null;
      fn();
    },
    music =
      mine && lvl > (S().intro ? 5 : 2) && lvl < (S().intro ? 10 : 7) && !S().set.music && !S().set.offered && !ask;
  const pic = E.PICS[told.pic],
    tale =
      calmly && !came
        ? null
        : news([
            // one thing at a time: a new page, a place gained, a new picture, a best time, another way to play. A picture and a best time wait for the next win
            came && [came[0], leaveTo(() => ui.home({ daily: 1, outfits: 4, friends: 5 }[came[1]]))],
            up && [up, leaveTo(() => go('table'))],
            mend && [`Mend your streak: ${mend.days} days`, leaveTo(() => go('month'))], // only today
            friends && ['Today’s ranking', leaveTo(() => go('table', 'day'))],
            pic && [`New picture: ${pic[1]}`, leaveTo(() => go('pictures', E.PICS.indexOf(pic))), 'pic'],
            d.mode === 'j' && d.best
              ? ['New best time', null, 'best']
              : told.best >= 0 && [`New best time on level ${(told.best + 1).toLocaleString('en-US')}`, null, 'best'],
            way && [way.hey, leaveTo(() => way.go()), 'way'],
            !ask &&
              canJoin() &&
              (day || (mine && (lvl === 3 || lvl % 10 === 0))) && [
                'Sign up to keep this',
                () => go('guard', 'level', () => leave(day ? 1 : 0)),
              ],
            day &&
              people.api && [
                people.on() ? 'Today’s ranking' : 'See today’s ranking',
                leaveTo(() => go('table', 'day')),
              ],
            music && [
              'Play with music',
              b => {
                S().set.music = true;
                E.save();
                audio.setMusic(true);
                b.textContent = 'Music is on';
                b.disabled = true;
              },
              'stay',
            ],
            usual && lasted() < usual && [than()],
          ]);
  if (tale?.[2] === 'pic') told.pic = -1;
  if (tale?.[2] === 'best') told.best = -1;
  if (tale?.[2] === 'stay') S().set.offered = true;
  E.save();
  const cheers = hit ? `${lvl.toLocaleString('en-US')} levels` : d.perfect ? 'Perfect paws' : 'Found them',
    note = () =>
      calmly && lvl < 3
        ? lvl === 1
          ? 'You know every rule now. Try the next one alone.'
          : 'One more level, and Pepper has a present for you.'
        : bits().join(' ') || 'Every Pepper is awake.';
  let card = null;
  const picture = () => (card ??= postcard(cardOf(d, ink, hit)));
  const s = end({
    ink,
    art: cheer(),
    numb: HIGH,
    big: calmly ? 'Yay' : took(),
    word: calmly ? 'You found them all' : cheers,
    note: note(),
    main,
    extra: earned(paid) + newsTag(tale),
    go: onward,
    back: away,
    tabs: calmly
      ? [['Home', away]]
      : [
          ['Share', () => picture().send(result(d, hit), linkOf(d))],
          ['Home', away],
        ],
  });
  if (!calmly) offer(s, picture);
  const poster = s.firstChild;
  retime = id => {
    // the server has added the time away: the poster and what is shared say it, too
    if (id !== d.id || !day || s.firstChild !== poster) return;
    card = null;
    if (d.again) return;
    const f = poster.querySelector('.fit');
    const was = f.textContent,
      b = s.querySelector('.poster'),
      l = [...s.querySelectorAll('.extras span')].find(e => /your usual/i.test(e.textContent)),
      i = s.querySelector('.slab i'),
      old = i.textContent;
    ui.fit(f, took());
    i.textContent = note();
    b.setAttribute('aria-label', b.getAttribute('aria-label').replace(was, took()).replace(old, i.textContent));
    if (l) l.textContent = than();
    ui.roomy(s);
  };
  if (tale?.[2] === 'way') heard(way); // not when something else was told
  if (friends)
    people.standings('day', true).then(
      ({ rows }) => {
        const l = rows.filter(r => r.rank),
          me = l.find(r => r.me),
          b = tale?.[0] === 'Today’s ranking' && s.querySelector('[data-news] span');
        if (me && l.length > 1 && b && ui.cur === s) b.textContent = `${nth(me.rank)} of ${l.length} friends today`;
      },
      () => {},
    );
  if (d.mode === 'j' || day) {
    const g = G,
      here = () => ui.cur === s && G === g;
    let done = false,
      coming = () => {
        const lv = !done && here() && play.hidden && E.peek(day ? lvl : d.id + 1);
        if (lv) {
          done = true;
          lay(lv, keyNow(lv), ownInk(), here, 'j', day ? lvl : d.id + 1);
        }
      };
    wait(coming, 1700);
    s.addEventListener('pointerdown', () => wait(coming, 30), { once: true, passive: true });
  } // the next level, laid out behind the poster like the first one behind the home screen: once the poster stands still, or while a faster finger is still down
  wireTreats(s, [main, onward]);
  wireNews(s, tale);
  d.perfect && s.classList.add('perfect');
  [...Array(Math.min(3, d.stars || 0))].forEach((_, i) => wait(() => audio.play('star', { step: i }), 170 + i * 140));
  if (tale?.[2] === 'pic') wait(() => audio.play('unlock'), 700);
  if (native.app && mine && d.perfect && !ask && lvl >= 15 && S().set.rated !== E.VERSION)
    wait(() => {
      if (ui.cur !== s || document.hidden) return;
      S().set.rated = E.VERSION;
      E.save();
      native.review();
    }, 1600); // once a version, when things went well. Apple decides whether it shows
}
/* ---------- what is shared: never where she was ---------- */
let retime = null;
E.on('timed', id => retime?.(id));
/** What counts of a finished board. A daily goes by its first try, however often it is played again. */
const ran = d => {
  const r = /^[dl]$/.test(d.mode) && S().daily[d.id];
  return r?.ms > 0
    ? dayRun(d.id, r)
    : { time: d.time ?? d.ms, perfect: d.perfect, misses: d.misses, hints: d.hints, finds: d.finds, again: d.again };
};
const dated = k => `${dayName(k)}${k.slice(0, 4) === E.dayKey().slice(0, 4) ? '' : `, ${k.slice(0, 4)}`}`,
  levelNo = d => (d.id + 1).toLocaleString('en-US');
/** What was played, for whoever hears of it. */
const sort = d =>
  d.mode === 'j' ? `level ${levelNo(d)}` : d.mode === 'e' ? `Endless, ${n} by ${n}` : `daily, ${dated(d.id)}`;
/** The line on a picture that is shared: with the nickname, when there is one. */
export const signed = t => {
  const name = people.on() && S().me.name;
  return name ? `${name}, ${t}` : t[0].toUpperCase() + t.slice(1);
};
/** The picture is drawn as soon as a finger is on Share, and never before. It is the last button but one. */
export const offer = (s, picture) =>
  s.querySelector('.acts button:nth-last-child(2)').addEventListener(
    'pointerdown',
    () => {
      picture().picture();
    },
    { passive: true },
  );
const inRow = d => (d.mode === 'd' && E.streak() > 1 ? `${some(E.streak(), 'day')} in a row` : ''),
  kindOf = d => (d.mode !== 'j' ? '' : E.isHard(d.id) ? 'a hard one' : E.isBig(d.id) ? 'a Big quilt' : '');
/** round: how many levels are done, when that is a round number. */
function cardOf(d, ink, round) {
  const r = ran(d),
    t = clock(r.time),
    well = r.perfect ? 'Perfect paws' : 'Found them all',
    kind = kindOf(d),
    row = inRow(d);
  if (round)
    return {
      ink,
      big: `${levelNo(d)}!`,
      title: `Levels done${r.perfect ? ', perfect paws' : ''}`,
      by: signed(`the last one${kind && `, ${kind},`} in ${t}`),
    };
  return {
    ink,
    big: t,
    title: d.best
      ? `New best time${r.perfect ? ', perfect paws' : ''}`
      : kind
        ? `${r.perfect ? well : 'Found her'} on ${kind}`
        : row
          ? r.perfect
            ? `${well}, ${row}`
            : row[0].toUpperCase() + row.slice(1)
          : well,
    by: signed(sort(d)),
  };
}
const linkOf = d => {
  const s = Math.floor(ran(d).time / 1000);
  return d.mode === 'j' ? `level#${d.id + 1}.${s}` : d.mode === 'e' ? 'endless' : `daily#${d.id}.${s}`;
};
function result(d, round) {
  const r = ran(d),
    t = `${clock(r.time)}${went(r)}`,
    kind = kindOf(d),
    row = inRow(d),
    ask = 'Can you beat it?';
  if (round) return `PepperDoku: ${levelNo(d)} levels done! The last one${kind && `, ${kind},`} took ${t}. ${ask}`;
  return `PepperDoku ${sort(d)}${r.again ? ', once more' : ''}: ${t}. ${d.best ? 'My new best time. ' : ''}${kind ? `${kind[0].toUpperCase()}${kind.slice(1)}! ` : ''}${row ? `${row}. ` : ''}${ask}`;
}
function lost() {
  const k = n - G.found,
    e = G.mode === 'e',
    i = { d: 1, l: 1, e: 2 }[G.mode] || 0,
    board = lastBoard(G, look(), prints());
  audio.play('lose');
  wide(false);
  const s = end({
    ink: 'paper',
    big: `${G.found} of ${n}`,
    art: still(ui.poseOf('yarn'), '1100/1086', 'var(--yarn)', 'auto', 'calc(var(--slab) - 2cqh)') + board,
    numb: 'calc(var(--slab) + var(--lost))',
    word: k > 2 ? 'No lives left' : 'So close',
    note: `You found ${G.found} of ${n}. ${e ? 'She moved to a new board.' : 'Try again: same board, turned around.'}`,
    main: e ? 'New board' : 'Try again',
    go: () => (e ? E.playEndless(true) : E.restart()),
    back: () => leave(i),
    tabs: [['Home', () => leave(i)]],
  });
  const b = s.querySelector('.poster');
  b.setAttribute(
    'aria-label',
    `${b.getAttribute('aria-label')}. ${b.querySelector('.lastb').getAttribute('aria-label')}`,
  ); // a button says only its own label
}
function rushed(d) {
  const best = d.n > d.was || d.best === true,
    was = d.was ?? 0,
    most = S().rush.best,
    t = d.why === 'time';
  audio.play(best ? 'win' : 'purr');
  const away = () => leave(2);
  wide(false);
  const run = `${some(d.n, 'board')}${d.n > 1 ? ' in a row' : ''}`,
    record = best && was > 0;
  let card = null;
  const picture = () =>
    (card ??= postcard({
      ink: 'marigold',
      big: String(d.n),
      title: record ? `New best! ${run}` : run,
      by: signed('Pepper Rush'),
    }));
  const s = end({
    ink: 'marigold',
    art: cheer(),
    numb: HIGH,
    big: d.n,
    word: best ? 'New best!' : t ? 'Time’s up' : d.n ? 'Good run' : 'One more go?',
    note: `${t ? '' : 'A wrong guess ends a rush. '}${some(d.n, 'board')} done.${best ? (was ? ` Your best before was ${was}.` : '') : most ? ` Your best is ${most}.` : ''}`,
    main: 'Rush again',
    extra: d.n ? earned(d.treats || 0) : '',
    go: () => E.rush(),
    back: away,
    tabs: [
      ...(d.n
        ? [
            [
              'Share',
              () =>
                picture().send(
                  `PepperDoku Rush: ${run}${record ? ', my new best' : ''}. Can you beat it?`,
                  `rush#${d.n}`,
                ),
            ],
          ]
        : []),
      ['Home', away],
    ],
  });
  wireTreats(s, ['Rush again', () => E.rush()]);
  if (d.n) offer(s, picture);
}

ui.onResize(() => {
  if (!G) return;
  letGo();
  measure();
});
if (E.G) open(E.G); // a board was started before this file arrived
