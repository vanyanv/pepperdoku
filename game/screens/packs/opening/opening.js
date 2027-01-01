// Opening a pack: a page of its own, in a frame. pack-shop.js sends the cards and shows them again afterwards.
// It knows nothing about odds or treats. It hears { do: 'warm' | 'hold' | 'open' | 'stop' | 'free' } and says { pack: 'ready' | 'plain' |
// 'playing' | 'opened' }. Whatever goes wrong in here ends with 'opened', and then pack-shop.js shows the five cards itself.
//
// The rule for all of it: nothing plays by itself while a finger could do it, and everything follows the finger exactly.
//   pack    lean it, turn it round, pull along the top: the seam opens as far as the finger has gone, and stays there when it stops
//   deck    the cards are one real stack, face up. Push the top one away and see the next one under it
//   dark    the best card, if it is a good one, lies face down. Pepper's eyes say how good. The finger turns the card over
//   shown   it stays in the hand: lean it, and the light on it follows
import { stage } from './pack-model.js';
import { pacer } from '../../../graphics/draw-pace.js';
import { cinema } from '../../../motion/card-film.js';
import {
  S as SND,
  ahead as noises,
  chord,
  end as silence,
  getFilm,
  getTune,
  held,
  hush,
  play,
  playFilm,
  quiet as sound,
  rest as sleep,
  tone,
  wake,
} from '../../../sound/opening-sounds.js';
import { cardScene, cardSmall, nineLivesSheet, outfitScene, sinPackSheet, stageScene } from '../../../art.js';

/** From this page back to index.html, from where the addresses in art.js count */
const HOME = '../../../';
{
  const $ = i => document.getElementById(i),
    st = $('st'),
    root = document.documentElement.style;
  const GLOW = ['#dfe8ff', '#5b8bff', '#ff6a3c', '#3dff8f', '#ffd02e', '#a878ff', '#7df0ff', '#ff86c8', '#ffffff'],
    hue = c => GLOW[c.rung]; // by rung, see RUNGS in packs.js
  /* each pack brings its own weather and its own dark. bits: what flies, cols: in which colors, fall: what comes down all the time [shape, how many a second, speed, size, sway] */
  const PACKS = [
    [
      'Snowed In',
      'snow',
      '#4f7dff',
      '#0b1230',
      ['flake', 'dot', 'spark'],
      ['#ffffff', '#bfeaff'],
      ['flake', 9, 52, 15, 22],
    ],
    [
      'Christmas',
      'xmas',
      '#ff5a36',
      '#240a0c',
      ['spark', 'star', 'flake'],
      ['#ffd14d', '#ffffff', '#59cc73'],
      ['flake', 5, 46, 13, 18],
    ],
    [
      'The Day After',
      'after',
      '#ff8cbe',
      '#260a1e',
      ['solid', 'curl', 'spark'],
      ['#ff5a36', '#4f7dff', '#ffbe14', '#2fbf6b', '#ffffff'],
      ['solid', 5, 85, 9, 30],
    ],
    [
      'Classic',
      'classic',
      '#2fbf6b',
      '#07231a',
      ['paw', 'spark'],
      ['#ffffff', '#ffd973', '#b3ffd9'],
      ['dot', 5, -16, 12, 12],
    ],
    [
      'Deluxe',
      'deluxe',
      '#ffbe14',
      '#241604',
      ['spark', 'dot', 'star'],
      ['#ffd14d', '#fff2b3'],
      ['spark', 5, -14, 16, 8],
    ],
    [
      'World Tour',
      'tour',
      '#35c3d8',
      '#06202a',
      ['spark', 'heart', 'flake'],
      ['#ff8c73', '#59d9cc', '#ffe680'],
      ['dot', 5, -20, 13, 16],
    ],
    [
      'Make Believe',
      'dream',
      '#a06bff',
      '#150a30',
      ['spark', 'star', 'dot'],
      ['#ffe680', '#cc99ff', '#ffffff'],
      ['spark', 7, -10, 15, 10],
    ],
    [
      'Nine Lives',
      'nine',
      '#2e210c',
      '#070504',
      ['spark', 'dot', 'star'],
      ['#ffd14d', '#fff2b3', '#dcec3a'],
      ['dot', 4, -12, 9, 14],
    ],
    [
      'The Sin Pack',
      'sin',
      '#4d0c12',
      '#0c0304',
      ['coin', 'spark', 'heart'],
      ['#ffd14d', '#ff3b3b', '#ff9a6b'],
      ['coin', 4, 84, 34, 10],
    ],
  ].map(([name, img, ink, deep, bits, cols, fall], i) => ({
    i,
    name,
    img,
    ink,
    deep,
    bits,
    cols: cols.map(hex),
    fall,
  }));
  /** The picture behind a rare card: the room it was painted in. The cards of the two packs that were printed ahead keep theirs beside the card. */
  const room = c =>
    c.r === 7
      ? c.world
        ? HOME + outfitScene(c.id.slice(2))
        : /^f_(w9|sin)_/.test(c.id)
          ? HOME + stageScene(c.id.slice(2))
          : ''
      : /^l9_/.test(c.id)
        ? HOME + nineLivesSheet(c.id, 'bg')
        : /^sin_/.test(c.id)
          ? HOME + sinPackSheet(c.id, 'bg')
          : HOME + cardScene(c.id);
  function hex(h) {
    return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
    mix = (a, b, t) => a + (b - a) * t,
    io = t => {
      t = cl(t);
      return t * t * (3 - 2 * t);
    },
    out = t => 1 - (1 - cl(t)) ** 3,
    seg = (t, a, b) => cl((t - a) / (b - a)),
    mixc = (a, b, t) => a.map((v, i) => mix(v, b[i], t)),
    R = (a = 1, b = 0) => b + Math.random() * (a - b),
    nap = ms => new Promise(r => setTimeout(r, ms));
  const rank = c => (c.r === 7 ? [0, 1, 2, 4, 8, 9][c.o] : c.r); // how rare it is, also for an outfit
  const KIN = { lizzy: 'Pepper’s mom', jack: 'Pepper’s dad' };
  const best = c => c.r > 1; // good enough for the dark
  const spring = (o, k, to, st, da, dt) => {
    const v = 'v' + k;
    for (let n = Math.ceil(dt / 0.008), h = dt / n; n--;) {
      o[v] = (o[v] || 0) + ((to - o[k]) * st - (o[v] || 0) * da) * h;
      o[k] += o[v] * h;
    }
  };
  let calm = false;
  {
    const q = matchMedia('(prefers-reduced-motion:reduce)'),
      f = () => {
        let c = false;
        try {
          c = parent.document.documentElement.classList.contains('calm');
        } catch {}
        calm = q.matches || c;
        document.documentElement.classList.toggle('calm', calm);
      };
    f();
    q.addEventListener('change', f);
    addEventListener('message', f);
  }
  const tell = pack => {
    parent.postMessage({ pack }, location.origin);
  }; /* in braces: Safari takes a last call in place of its caller, and then the message seems to come from the page it goes to */
  let buzzes = true;
  const buzz = p => {
    if (buzzes)
      try {
        navigator.vibrate?.(p);
      } catch {}
  };

  /* ---------- work done ahead: in small steps, each in a quiet moment, so the screen behind never stops under a finger (pack-shop.js says 'hold') ---------- */
  let up = false,
    run = 0,
    moved = -1e3,
    till = 0,
    line = Promise.resolve();
  const quiets = async () => {
      if (performance.now() < till) return;
      for (;;) {
        if (up || innerWidth) await nap(8);
        else {
          await nap(50);
          await new Promise(r =>
            self.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 24),
          );
          if (performance.now() - moved < 300) {
            await nap(60);
            continue;
          }
        }
        till = performance.now() + 3;
        return;
      }
    },
    rest = () => (line = line.then(quiets));
  const late = (p, ms = 2500) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, Error('late')))]);
  const pic = async p => {
    const r = await fetch(p);
    if (!r.ok) throw Error(r.status);
    const b = await r.blob();
    if (self.createImageBitmap)
      try {
        return await createImageBitmap(b);
      } catch {}
    const i = new Image(),
      u = (i.src = URL.createObjectURL(b));
    try {
      await i.decode();
      return i;
    } finally {
      URL.revokeObjectURL(u);
    }
  };
  const pace = pacer('card', 'fx');
  let FX = null;
  const ROOM = 0.8,
    dots = () => pace.dots('card', 1.2);
  /* cards, printed by the page around this one: one chip and one set of pictures for both */
  /* a pack can hold the same card twice, so each place in the hand has a card of its own */
  const keyed = l => {
    const n = {};
    return l.map(c => ({ ...c, key: c.id + (n[c.id] = (n[c.id] || 0) + 1) }));
  };
  const cards = new Map(),
    dress = o => {
      const d = dots();
      if (o.w !== P.w || o.d !== d) {
        o.w = P.w;
        o.d = d;
        o.m.size(P.w / ROOM, (P.w * 1.4) / ROOM, d);
      }
    };
  const load = c => {
    let p = cards.get(c.key);
    if (p) return p;
    cards.set(
      c.key,
      (p = (async () => {
        const cv = document.createElement('canvas'),
          m = await parent.pdCard(cv, c.id.replace(/^f_/, ''), rest);
        if (!(await m.ready)) throw Error('no chip');
        await rest();
        const o = { c, cv, m };
        dress(o);
        m.render(performance.now());
        return o;
      })()),
    );
    p.catch(() => {
      if (cards.get(c.key) === p) cards.delete(c.key);
    });
    return p;
  };
  const forget = key => {
    const p = cards.get(key);
    cards.delete(key);
    p?.then(o => {
      o.v?.pause();
      if (o.u) URL.revokeObjectURL(o.u);
      o.m.dispose();
    }).catch(() => {});
  };
  const reel = o => {
    if (!o.c.film || calm || o.v) return;
    if (o.c.heard) o.snd = getFilm(o.c.heard);
    o.v = document.createElement('video');
    fetch(o.c.film)
      .then(r => {
        if (!r.ok) throw 0;
        return r.blob();
      })
      .then(b => {
        if (!cards.has(o.c.key)) return;
        Object.assign(o.v, { muted: true, loop: true, playsInline: true, src: (o.u = URL.createObjectURL(b)) });
        o.v.play().catch(() => {});
        o.film = 0;
      })
      .catch(() => {});
  };
  let worn = -1,
    ar = 0.59,
    wearing = null;
  const wear = p =>
    worn === p.i
      ? wearing
      : ((worn = p.i),
        (wearing = (async () => {
          const [f, b] = await Promise.all([pic(`a/w${p.img}.webp`), pic(`a/r${p.i}.webp`)]);
          await rest();
          ar = await FX.dress(f, b, () => (up ? 0 : rest()));
          f.close?.();
          b.close?.();
        })().catch(e => {
          worn = -1;
          throw e;
        })));

  /* ---------- where things are ---------- */
  const P = { w: 0 },
    S = {},
    INS = { st: 0, sb: 0, tx: 1 };
  function place(W = innerWidth, H = innerHeight) {
    if (!W) return;
    const side = H < 540 && W > H,
      top = INS.st + 34 + 30 * INS.tx,
      bot = INS.sb + 78 + 6 * INS.tx;
    P.W = W;
    P.H = H;
    P.side = side;
    P.cx = W / 2;
    P.w = Math.round(
      side
        ? Math.min(W * 0.34, (H - INS.st - INS.sb - 30) / 1.44)
        : Math.min(W * 0.8, (H - top - bot - 26) / 1.42, 460),
    );
    P.cy = side ? H / 2 : top + (H - top - bot) / 2;
    P.h = P.w * 1.4;
    for (const [k, v] of [
      ['--w', P.w],
      ['--cx', P.cx],
      ['--cy', P.cy],
    ])
      root.setProperty(k, v + 'px');
    $('face').style.setProperty('--s', side ? P.w * 5.4 + 'px' : '');
    /* on its side: one eye left of the card, one right */ FX?.size(W, H);
  }
  const sack = () => {
    const h = Math.min(P.side ? P.H * 0.82 : P.H * 0.62, (P.W * 0.74) / ar, 660);
    return { h, w: h * ar, x: P.cx, y: P.side ? P.H * 0.52 : P.H * 0.475 };
  };
  addEventListener('resize', () => {
    if (!up) return;
    place();
    for (const o of S.deck || [])
      if (!o.gone) {
        dress(o);
        o.still = 2;
      }
    S.b && Object.assign(S.b, sack());
  });

  /* ---------- Nine Lives: the other eight pairs of eyes. [across, down, size, tilt, how far open] ---------- */
  const EYES = [
    [0.15, 0.143, 0.32, -9, 1],
    [0.86, 0.134, 0.26, 8, 0.6],
    [0.064, 0.33, 0.2, 6, 1],
    [0.936, 0.3, 0.22, -6, 1],
    [0.064, 0.57, 0.23, 7, 0.65],
    [0.936, 0.52, 0.19, -8, 1],
    [0.2, 0.832, 0.34, -5, 1],
    [0.82, 0.815, 0.28, 9, 0.8],
  ];
  const nine = on => {
    const e = $('nine');
    if (on && S.p.img === 'nine' && !e.firstChild)
      e.replaceChildren(
        ...EYES.map(([x, y, s, a, open], i) => {
          const d = document.createElement('div');
          d.style.cssText = `left:${(P.side && i > 6 ? 0.64 : x) * 100}%;top:${y * 100}%;--s:calc(min(118vw,64vh,720px)*${s});--a:${a}deg;--open:${open};--far:${(s * 22).toFixed(1)};--in:${(0.25 + ((i * 5) % 8) * 0.13).toFixed(2)}s;--out:${((i * 3) % 8) * 25}ms;--every:${(3.1 + i * 0.77).toFixed(2)}s`;
          d.innerHTML = '<span><i class="eye"><b></b></i><i class="eye two"><b></b></i></span>';
          return d;
        }),
      );
    if (S.p.img !== 'nine') return e.replaceChildren();
    void e.offsetWidth;
    e.classList.toggle('on', on);
  };
  const stare = (x, y) => {
    if (S.p?.img !== 'nine') return;
    const e = $('nine').style;
    e.setProperty('--lx', ((x / P.W) * 2 - 1).toFixed(2));
    e.setProperty('--ly', ((y / P.H) * 2 - 1).toFixed(2));
  };

  /* ---------- words and buttons ---------- */
  const say = (a, b = '', c = '', cls = '') => {
    const t = $('t');
    t.children[0].textContent = a;
    t.children[0].style.color = cls ? hue(S.deck[S.i].c) : '';
    t.children[1].textContent = b;
    t.children[2].textContent = c;
    t.className = cls;
    if (cls)
      anim(
        t.children[0],
        [
          { transform: 'scale(.6)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 340, easing: 'cubic-bezier(.2,1.6,.4,1)' },
      );
  };
  const bar = (...b) => {
    const a = document.activeElement,
      mine = !a || a === document.body || $('bar').contains(a);
    $('bar').replaceChildren(
      ...b.map(([n, f, go]) => {
        const x = document.createElement('button');
        x.textContent = n;
        x.onclick = f;
        if (go) x.className = 'go';
        return x;
      }),
    );
    if (mine && up)
      setTimeout(() => {
        if (up) $('bar').firstChild?.focus({ preventScroll: true });
      });
  };
  /* set where they are used: on the root they styled everything in here anew, in the middle of a card */ const LIT = [
      'lamp',
      'rays',
      'flash',
    ].map($),
    color = c => LIT.forEach(e => e.style.setProperty('--c', c)),
    iris = c => {
      for (const k of ['night', 'nine']) $(k).style.setProperty('--iris', c);
    },
    anim = (e, k, o) => (calm ? null : e.animate(k, o)),
    flash = (a = 0.9, ms = 420) =>
      anim($('flash'), [{ opacity: a }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.2,.6,.4,1)' });
  const shake = v => {
    if (!calm) S.sh = Math.max(S.sh || 0, v);
  };
  const burst = (n, v, o = {}, x = P.cx, y = P.cy) => {
    const p = S.p;
    FX.burst(o.k || p.bits, x, y, n, v, {
      sz: 24,
      g: 300,
      life: 1.2,
      col: o.k ? undefined : p.cols,
      flip: p.bits[0] === 'solid' ? 9 : 0,
      q: p.bits[0] === 'solid' ? 0.6 : 1,
      ...o,
    });
  };

  /* ---------- one opening ---------- */
  async function begin(p, hand) {
    const me = ++run;
    up = true;
    left = false;
    wake();
    hush();
    $('kin')?.remove();
    S.paper?.stop();
    S.hum?.stop();
    S.purr?.stop();
    const was = S.deck;
    $('deck').replaceChildren();
    FX.bits.length = 0;
    place();
    for (const k of Object.keys(S)) delete S[k];
    if (was) for (const o of was) if (!hand.some(c => c.key === o.c.key)) forget(o.c.key);
    Object.assign(S, {
      p,
      hand,
      phase: '',
      t: 0,
      dim: 0.35,
      lamp: 0,
      rays: 0,
      sh: 0,
      idle: 0,
      pointer: null,
      glow: hex(hue(hand.at(-1))),
      paper: held('paper'),
      hum: held('hum'),
      purr: held('purr'),
    });
    $('night').className = p.img === 'sin' ? 'sin' : '';
    root.setProperty('--ink', p.ink);
    root.setProperty('--deep', p.deep);
    color('#fff');
    $('far').className = '';
    $('far').removeAttribute('src');
    for (const [e, a] of [
      [$('night'), { opacity: 0, visibility: 'hidden' }],
      [$('soot'), { opacity: '' }],
      [$('dim'), { opacity: 0.35 }],
      [$('lamp'), { opacity: 0 }],
      [$('rays'), { opacity: 0 }],
    ])
      Object.assign(e.style, a);
    say(p.name);
    bar();
    $('nine').classList.remove('on');
    iris('#ccff2e');
    await new Promise(r => requestAnimationFrame(r));
    if (me !== run) return;
    tell('playing');
    S.ready = Promise.all(hand.map(load));
    S.ready.catch(() => {});
    try {
      await late(wear(p), 7000);
    } catch {
      return me === run && leave();
    }
    if (me !== run) return;
    S.b = {
      ...sack(),
      rx: 0,
      ry: -0.5,
      rz: 0,
      front: 0,
      dir: 1,
      open: 0,
      hot: 0,
      ink: [1, 1, 1],
      tx: 0,
      ty: 0,
      want: 0,
      up: 1,
      turn: 0,
      face: 0,
      puff: 0.1,
    };
    S.phase = 'pack';
    S.t = 0;
    nine(true);
    tone(196, 0.5, 0.08, { to: 294, type: 'triangle' });
    say(p.name, calm ? '' : 'Pull along the top');
    bar(
      [
        calm ? 'Open it' : 'Tear it for me',
        () => {
          if (S.phase === 'pack') S.auto ||= 1;
        },
      ],
      ['Skip', leave],
    );
    go();
  }
  /* the seam gave way: what is inside comes out */
  async function torn() {
    if (S.phase !== 'pack') return;
    const me = run;
    S.phase = 'out';
    S.t = 0;
    S.pointer = null;
    nine(false);
    S.b.front = S.b.want = 1;
    S.paper.stop();
    S.hum.stop();
    buzz([25, 20, 60]);
    SND.rip();
    SND.open(rank(S.hand.at(-1)));
    say('');
    bar();
    shake(12);
    flash(0.75, 520);
    const b = S.b,
      y = b.y - b.h * 0.41;
    burst(calm ? 0 : 46, 640, { dir: -1.57, spread: 2.2, box: [b.w * 0.4, 8], g: 520, d: 1.1 }, b.x, y);
    burst(
      calm ? 0 : 22,
      420,
      { k: 'dot', dir: -1.57, spread: 2.6, add: 1, sz: 40, box: [b.w * 0.4, 8], col: mixc(S.glow, [1, 1, 1], 0.4) },
      b.x,
      y,
    );
    let l;
    try {
      l = await late(S.ready, 9000);
    } catch (e) {
      console.warn('opening: ' + (e?.message || e));
      return me === run && leave();
    }
    if (me !== run) return;
    S.deck = l.map((o, j) => {
      o.c = S.hand[j];
      const el = document.createElement('div');
      el.className = 'card';
      el.append(o.cv);
      el.style.zIndex = 20 - j;
      el.style.setProperty('--g', hue(o.c));
      $('deck').append(el);
      dress(o);
      Object.assign(o, {
        el,
        x: 0,
        y: 0,
        r: 0,
        s: 1,
        lit: 1,
        gone: 0,
        still: 2,
        vx: 0,
        vy: 0,
        vr: 0,
        down: j === l.length - 1 && best(o.c) && !calm,
      });
      if (o.down) o.m.set(0, 0, 1);
      else {
        o.m.set(0, 0, 0);
      }
      o.m.render(performance.now());
      o.m.draw();
      return o;
    });
    S.i = 0;
    S.from = S.t;
    if (calm) {
      S.b = null;
      turnTo(0);
    }
  }
  const NAME = c => c.kind,
    told = o => [`${o.c.fresh ? 'New' : 'You have this one'}`, `${S.deck.indexOf(o) + 1} of ${S.deck.length}`];
  /* the next card is on top */
  function turnTo(i) {
    if (!up) return;
    const o = S.deck[i],
      r = rank(o.c),
      last = i === S.deck.length - 1;
    S.i = i;
    S.phase = 'deck';
    S.t = 0;
    S.idle = 0;
    S.pointer = null;
    S.hum.set(0);
    o.x = o.y = o.r = o.vx = o.vy = o.vr = 0;
    if (o.down) return dark(o);
    if (calm) for (const q of S.deck) q.el.style.display = q === o ? '' : 'none';
    o.m.tilt(null);
    reel(o);
    color(hue(o.c));
    say(...told(o), `${o.c.name}, ${NAME(o.c)}`, r ? 'kind' : '');
    o.el.setAttribute('role', 'img');
    o.el.setAttribute('aria-label', o.c.name);
    if (S.deck[i + 1] && o.c.id !== 'trumpet' && S.deck[i + 1].c.id === 'trumpet') getTune('a/tune.mp3');
    if (o.c.id === 'trumpet') setTimeout(play, 300);
    if (r) {
      SND.rare(r);
      buzz(r > 1 ? [20, 30, 40] : 18);
      S.lamp = 0.55 + r * 0.05;
      S.rays = r > 1 ? 0.5 : 0;
      if (r > 1) flash(0.45);
      if (r === 3) {
        $('far').src = room(o.c);
        $('far').className = 'go';
      }
      burst(calm ? 0 : 16 + r * 7, 360 + r * 40, {});
      burst(calm ? 0 : 10 + r * 3, 300, { k: 'spark', add: 1, sz: 34, g: 0, d: 1.4, col: hex(hue(o.c)) });
    } else {
      SND.land(i);
      buzz(8);
      S.lamp = 0.16;
      S.rays = 0;
    }
    last ? bar(['See them all', leave, 1]) : bar(['Next card', () => toss(R() < 0.5 ? -1 : 1), 1], ['Show all', leave]);
    if (last) S.phase = 'shown';
  }
  /* the top card leaves, with the speed the hand gave it */
  function toss(dir, vx = 0, vy = 0) {
    const o = S.deck?.[S.i];
    if (S.phase !== 'deck' || !o) return;
    $('far').className = '';
    hush();
    SND.slide();
    buzz(10);
    S.hum.set(0);
    o.gone = 1;
    o.vx = Math.abs(vx) > 500 ? vx : dir * 1150;
    o.vy = vy || -140;
    o.vr = (o.vr || 0) + dir * 2.2;
    o.el.style.zIndex = 40;
    o.v?.pause();
    if (calm) o.el.style.display = 'none';
    turnTo(S.i + 1);
  }
  /* a film card: once it lies there, its film grows out of it, fills the screen, and settles back. While it does, the card under it needs no drawing */
  function whole(o) {
    o.shown = true;
    if (o.v.currentTime > 2.4) {
      o.v.currentTime = 0;
      if (o.song) playFilm(o.song, () => o.v.currentTime);
    }
    o.m.tilt(null);
    S.hint = null;
    buzz([14, 40, 24]);
    const c = cinema(o.v, {
      id: o.c.id,
      at: () => ({ x: P.cx, y: P.cy, w: P.w }),
      pic: HOME + cardSmall(o.c.id),
      inset: INS.sb,
      big: INS.tx,
      done: skipped => {
        setTimeout(() => {
          S.whole = null;
        }, 240);
        if (skipped) hush();
        buzz(12);
        if (S.phase === 'deck') S.t = 0;
      },
    });
    requestAnimationFrame(() => {
      if (!c.gone()) S.whole = c;
    });
    S.film = c;
  }
  /* the lights go out. Only her eyes, in the color of what she found. Then the card, face down */
  function dark(o) {
    const c = o.c,
      r = rank(c),
      me = run;
    S.phase = 'dark';
    S.t = 0;
    for (const b of FX.bits) b.life = Math.min(b.life, b.age + 0.35);
    S.o = o;
    S.q = 0;
    S.hot = 0;
    S.look = [0, 0];
    S.look2 = [0, 0];
    S.eye = 0;
    S.up = 0;
    S.blink = 0;
    S.rays = 0;
    S.lamp = 0;
    o.y = P.H;
    o.turn = 0;
    say('');
    bar();
    SND.dark();
    iris('#ccff2e');
    $('night').style.visibility = 'visible';
    nine(true);
    if (c.id === 'trumpet') getTune('a/tune.mp3');
    $('far').src = room(c);
    S.ink = hue(c);
    reel(o);
    S.beat = setInterval(() => {
      if (me !== run || S.phase !== 'dark' || S.done) return clearInterval(S.beat);
      SND.lub();
      buzz([12, 90, 10]);
      S.thump = 1;
    }, 950);
  }
  function reveal() {
    const o = S.o,
      c = o.c,
      r = rank(c),
      me = run,
      top = r > 7;
    S.done = 1;
    S.t2 = 0;
    $('night').classList.remove('lit');
    S.pointer = null;
    nine(false);
    if (o.film != null && o.v?.readyState) {
      o.v.currentTime = 0;
      o.v.play().catch(() => {});
    }
    /* the film begins with the turn */ S.lamp = 1;
    S.rays = top ? 1 : 0.8;
    clearInterval(S.beat);
    S.purr.stop();
    S.hum.stop();
    color(hue(c));
    buzz(top ? [40, 30, 60, 30, 140] : [30, 30, 80]);
    SND.best(r);
    if (c.r === 6) SND.mew(1.25);
    shake(top ? 24 : 16);
    flash(1, top ? 900 : 620);
    if ($('far').getAttribute('src')) $('far').className = 'go';
    const n = top ? 90 : 60;
    burst(n, 760, { g: 380, d: 0.9, life: 1.7, sz: 28 });
    burst(30, 620, { k: 'spark', add: 1, g: 0, d: 1.5, sz: 46, life: 1.3, col: hex(hue(c)) });
    for (let i = 0; i < (top ? 3 : 2); i++)
      FX.bit('ring', P.cx, P.cy, {
        s: P.w * 0.8,
        grow: 4,
        vr: 0,
        c: hex(hue(c)),
        life: 0.9,
        age: -i * 0.13,
        add: 1,
        a: 0.7,
      });
    if (r === 5 || r === 9)
      for (let i = 0; i < 90; i++)
        FX.bit('solid', R(P.W), R(-10, -P.H), {
          vy: R(230, 110),
          d: 0,
          s: R(14, 5),
          q: 0.7,
          flip: R(9, 4),
          life: 5,
          sw: 40,
          c: [
            [1, 0.8, 0.25],
            [1, 0.95, 0.65],
            [0.8, 0.55, 0.1],
          ][i % 3],
        });
    if (c.r === 6)
      for (let i = 0; i < 30; i++)
        FX.bit('heart', R(P.W), P.H + R(200), {
          vy: R(-150, -420),
          d: 0.1,
          s: R(38, 14),
          sw: 40,
          r: 0,
          vr: 0,
          life: 3,
          c: [
            [1, 0.55, 0.78],
            [1, 0.85, 0.92],
          ][i % 2],
        });
    /* how rare it is, is never written: the light, the rain, the sound and the waves of it say so. The rarest come in three waves */
    const wave = (ms, f) =>
      setTimeout(
        () => {
          if (me === run && up) f();
        },
        calm ? 0 : ms,
      );
    for (let i = 1; i < (top ? 4 : r > 4 ? 2 : 1); i++)
      wave(i * 380, () => {
        flash(0.5, 500);
        shake(14);
        buzz(40);
        burst(34, 700, { k: 'spark', add: 1, g: 0, d: 1.2, sz: 52, life: 1.5, col: hex(hue(c)) });
        FX.bit('ring', P.cx, P.cy, { s: P.w * 0.9, grow: 4.6, vr: 0, c: hex(hue(c)), life: 1, add: 1, a: 0.8 });
      });
    o.el.animate(calm ? [] : [{ scale: 1 }, { scale: top ? 1.16 : 1.1, offset: 0.22 }, { scale: 1 }], {
      duration: top ? 1100 : 700,
      easing: 'cubic-bezier(.2,.7,.3,1)',
    });
    say(...told(o), [c.name, NAME(c), KIN[c.id]].filter(Boolean).join(', '), 'kind');
    o.el.setAttribute('role', 'img');
    o.el.setAttribute('aria-label', c.name);
    if (c.id === 'trumpet') setTimeout(play, 700);
    setTimeout(
      () => {
        if (me === run && up) {
          S.phase = 'shown';
          S.i = S.deck.length - 1;
          o.m.tilt(null);
          $('night').style.visibility = 'hidden';
          if (KIN[c.id] && !P.side) {
            const k = document.createElement('p');
            k.id = 'kin';
            k.textContent = KIN[c.id];
            k.style.top = P.cy + P.h * 0.5 + 8 + 'px';
            $('deck').after(k);
          }
          bar(['See them all', leave, 1]);
        }
      },
      calm ? 0 : 1250,
    );
  }
  let left = true;
  /* the end of every opening, also of one that went wrong */
  function leave() {
    if (left) return;
    left = true;
    S.film?.shut(true);
    S.film = S.whole = null;
    up = false;
    const me = ++run;
    S.phase = '';
    clearInterval(S.beat);
    hush();
    for (const k of ['paper', 'hum', 'purr']) S[k]?.stop();
    tell('opened');
    setTimeout(() => {
      if (me !== run || up) return;
      $('deck').replaceChildren();
      FX.bits.length = 0;
      for (const o of S.deck || []) if (!ahead.has(o.c.key)) forget(o.c.key);
      for (const c of S.hand || []) if (!ahead.has(c.key)) forget(c.key);
      S.deck = null;
      sleep();
    }, 600);
  }

  /* ---------- one clock for all of it ---------- */
  let on = false,
    was = 0;
  const go = () => {
    if (!on) {
      on = true;
      was = performance.now();
      requestAnimationFrame(tick);
    }
  };
  function tick(now) {
    if (!up) {
      on = false;
      FX.begin();
      return;
    }
    requestAnimationFrame(tick);
    const real = (now - was) / 1000,
      dt = cl(real, 0.001, 0.2);
    was = now;
    S.t += dt;
    S.now = now;
    if (S.phase) SCENE[S.phase]?.(dt, now);
    const busy = S.b || FX.bits.length || S.hint;
    pace.frame(now, 'fx');
    if (busy || S.drawn) {
      FX.size(P.W, P.H);
      FX.begin();
      if (S.b) bag(now / 1000);
      FX.flat(() => {
        if (S.b) leak();
        FX.run(dt);
        if (S.hint) {
          const [x, y] = S.hint,
            z = 54,
            a = S.hintA ?? 1;
          FX.put('paw', x + 1, y + z * 0.3 + 3, z + 10, z + 10, -0.2, [0.05, 0.04, 0.06], 0.8 * a, 0);
          FX.put('paw', x, y + z * 0.3, z, z, -0.2, [1, 1, 1], a, 0);
        }
      });
      S.drawn = busy;
    }
    S.dimNow = mix(S.dimNow ?? S.dim, S.dim, 1 - Math.exp(-dt * 7));
    $('dim').style.opacity = S.dimNow.toFixed(3);
    S.lampNow = mix(S.lampNow ?? 0, S.lamp, 1 - Math.exp(-dt * 8));
    $('lamp').style.opacity = (S.lampNow * (0.9 + 0.1 * Math.sin(now / 420))).toFixed(3);
    S.raysNow = mix(S.raysNow ?? 0, S.rays, 1 - Math.exp(-dt * 5));
    $('rays').style.opacity = (S.raysNow * 0.55).toFixed(3);
    S.sh *= Math.exp(-dt * 7.5);
    if (S.sh > 0.4) {
      const q = S.sh;
      $('deck').style.translate = `${R(q, -q) * 0.4}px ${R(q, -q) * 0.4}px`;
      S.jolt = 1;
    } else if (S.jolt) {
      $('deck').style.translate = '';
      S.jolt = 0;
    }
    if (S.deck) cardsMove(dt, now);
    if (S.fall !== 0) weather(dt);
  }
  const weather = dt => {
    if (calm || S.phase === 'dark') return;
    const [k, n, v, s, w] = S.p.fall;
    if (Math.random() < dt * n * (S.phase === 'pack' ? 1 : 0.4))
      FX.bit(k, R(P.W), v > 0 ? -14 : R(P.H), {
        vy: v * R(1.4, 0.7),
        d: 0,
        s: s * R(1.3, 0.5),
        sw: w,
        life: v > 0 ? 14 : 3.4,
        a: v > 0 ? 0.8 : 0.7,
        vr: R(1, -1),
        flip: k === 'solid' ? 5 : 0,
        q: k === 'solid' ? 0.5 : 1,
        c: S.p.cols[(Math.random() * S.p.cols.length) | 0],
        add: +(k === 'dot' || k === 'spark'),
      });
  };
  const bag = t => {
    const b = S.b,
      d = b.up;
    FX.sack(
      {
        ...b,
        y: b.y + d * d * P.H * 0.9 + Math.sin(t * 1.5) * 4 * (b.front < 1 ? 1 : 0),
        rx: b.rx,
        ry: b.ry,
        rz: b.rz + Math.sin(t * 0.9) * 0.012,
        dir: b.dir * (Math.cos(b.ry) < 0 ? -1 : 1),
      },
      t,
    );
  };
  /* light comes out of the seam, exactly as wide as it is open */
  const leak = () => {
    const b = S.b,
      w = b.front * b.w * 0.9,
      a = b.hot * (1 - (b.fade || 0));
    if (w < 4 || a < 0.02) return;
    const x0 = b.x - b.dir * b.w * 0.46,
      xm = x0 + (b.dir * w) / 2,
      y = b.y - b.h * 0.408,
      c = b.ink;
    FX.put('dot', xm, y, w * 1.5 + 50, 46 + b.h * 0.24 * a, 0, c, 0.75 * a, 1);
    FX.put('dot', xm, y, w * 1.1 + 20, 26, 0, [1, 1, 1], 0.85 * a, 1);
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7;
      if (u > b.front) break;
      const X = b.x + b.dir * b.w * 0.9 * (u - 0.5),
        f = 0.5 + 0.5 * Math.sin(S.now / 260 + i * 2.1),
        h = b.h * (0.24 + 0.34 * f) * a;
      FX.put(
        'beam',
        X + (u - 0.5) * h * 0.5 * b.dir,
        y - h * 0.46,
        b.w * 0.2,
        h,
        (u - 0.5) * 0.9 * b.dir,
        c,
        0.42 * a * (0.5 + 0.5 * f),
        1,
      );
    }
  };
  const SCENE = {
    pack(dt) {
      const b = S.b,
        p = S.pointer;
      if (S.auto) {
        S.auto += dt;
        b.want = Math.max(b.want, io((S.auto - 1.05) / 0.62));
        if (calm) b.want = 1;
        b.face = Math.round(b.face / 2) * 2;
      }
      if (S.t < 0.02) b.up = 1;
      spring(b, 'up', 0, 95, 13.5, dt);
      /* it leans with the finger, and a flick sends it round */
      if (p?.kind === 'spin') {
        b.turn += (b.want2 - b.turn) * (1 - Math.exp(-dt * 26));
        b.vturn = 0;
      } else spring(b, 'turn', b.face * Math.PI, 62, 9.5, dt);
      b.ry = b.turn + b.tx * 0.5 + (p ? 0 : Math.sin(S.t * 0.8) * 0.16) - (b.up > 0.02 ? b.up * 0.8 : 0);
      spring(b, 'tx', p?.kind === 'tear' ? p.lx * 0.22 : 0, 120, 14, dt);
      spring(b, 'ty', p ? p.ly : 0, 120, 14, dt);
      b.rx = b.ty * 0.42 + (p ? 0 : Math.sin(S.t * 0.63 + 1) * 0.07);
      /* the seam runs after the finger, a tooth at a time */
      const f0 = b.front,
        gap = b.want - f0;
      if (gap > 0) {
        const tooth = calm ? 1 : 0.55 + 0.45 * (Math.sin(f0 * 120) > -0.2),
          v = Math.min(gap * 17, 5.4) * tooth;
        b.front = Math.min(b.want, f0 + v * dt + 0.0008);
        S.paper.set(cl(v / 2.2, 0.1, 1), 1700 + b.front * 2600);
        if (Math.floor(b.front * 26) > Math.floor(f0 * 26)) {
          SND.tooth(b.front);
          buzz(5);
          const x = b.x - b.dir * b.w * 0.5 + b.dir * b.w * b.front,
            y = b.y - b.h * 0.41;
          FX.burst('tri', x, y, 3, 210, { g: 700, sz: 11, flip: 8, col: [[0.9, 0.93, 1], S.glow] });
          FX.burst('spark', x, y, 2, 160, { g: 60, add: 1, sz: 20, life: 0.5, col: b.ink });
          b.vrz = (b.vrz || 0) + b.dir * 0.12;
        }
      } else S.paper.set(0);
      spring(b, 'rz', 0, 160, 12, dt);
      b.open = io(b.front * 1.2);
      b.hot = Math.min(1, b.front * 1.5);
      b.ink = mixc([1, 0.97, 0.9], S.glow, io(seg(b.front, 0.3, 0.8)));
      b.puff = 0.1 + 0.03 * b.front;
      S.dim = 0.35 + 0.6 * b.front;
      S.lamp = b.front * 0.4;
      if (b.front > 0.4 && !S.told) {
        S.told = 1;
        color(hue(S.hand.at(-1)));
      }
      if (b.front > 0) S.hum.set(b.front * 0.9, 90 + b.front * 130);
      if (b.front > 0.985) {
        S.hint = null;
        return torn();
      }
      S.idle = p || S.auto ? 0 : S.idle + dt;
      const z = S.idle - 1.1;
      S.hint = null;
      if (z > 0 && !calm) {
        const k = z % 1.7,
          u = io(k / 1.05);
        S.hintA = Math.min(1, k * 6, (1.35 - k) * 5);
        if (k < 1.35) S.hint = [b.x + b.dir * b.w * mix(Math.max(-0.46, b.front - 0.5), 0.5, u), b.y - b.h * 0.41];
      }
    },
    /* the cards rise out of the bag, and the bag drops away behind them */
    out(dt) {
      const b = S.b;
      if (!b) return;
      const T = 0.62;
      b.puff = mix(b.puff, 0.15, dt * 6);
      b.fly = [b.dir * -S.t * 260 - b.dir * S.t * S.t * 500, -S.t * 420 + S.t * S.t * 900, -b.dir * S.t * 5.5, 1];
      b.stripA = 1 - seg(S.t, 0.4, 0.7);
      for (const k of ['rx', 'rz']) b[k] = mix(b[k], 0, dt * 14);
      b.turn = mix(b.turn, Math.round(b.turn / Math.PI) * Math.PI, dt * 14);
      b.ry = b.turn;
      S.dim = 0.95;
      S.lamp = 0.7;
      if (S.from == null) {
        b.hot = 0.85 + 0.15 * Math.sin(S.now / 70);
        return;
      }
      const t = S.t - S.from;
      b.half = true;
      b.y += b.y > P.H * 1.8 ? 0 : (t > 0.3 ? (t - 0.3) * 3600 : t * 90) * dt;
      b.rz += t > 0.3 ? dt * 0.5 * b.dir : 0;
      b.fade = seg(t, 0.25, 0.6);
      S.come = t;
      if (t > 0.5 && !S.sunk) {
        S.sunk = 1;
        SND.thud();
        buzz(22);
        shake(6);
      }
      if (t > T) {
        S.b = null;
        S.come = null;
        S.lamp = 0.16;
        turnTo(0);
      }
    },
    deck(dt) {
      const o = S.deck[S.i],
        p = S.pointer;
      S.idle = p ? 0 : S.idle + dt;
      S.hint = null;
      if (S.i === 0 && S.idle > 1.6 && !calm) {
        const k = (S.idle - 1.6) % 1.9,
          u = io(k / 0.95);
        S.hintA = Math.min(1, k * 6, (1.2 - k) * 5);
        if (k < 1.2) S.hint = [P.cx + mix(-0.1, 0.55, u) * P.w, P.cy + P.h * 0.22 - Math.sin(u * 2) * 20];
      }
      if (!p) S.hum.set(0);
      void o;
    },
    dark(dt) {
      const o = S.o,
        r = rank(o.c),
        t = S.t,
        n = $('night'),
        f = $('face'),
        p = S.pointer,
        s = f.offsetWidth || 400,
        gone = S.done ? (S.t2 += dt) : 0;
      n.style.opacity = S.done ? 1 - seg(gone, 0, 0.5) : out(t / 0.3);
      S.dim = 0.95;
      S.thump = (S.thump || 0) * Math.exp(-dt * 6);
      /* open, blink, and then in its color */
      const open =
        t < 0.55
          ? 0
          : t < 0.8
            ? out(seg(t, 0.55, 0.8))
            : t < 1.15
              ? 1
              : t < 1.3
                ? Math.abs(seg(t, 1.15, 1.3) * 2 - 1)
                : ((S.next ??= R(5, 2.6)),
                  S.blink > S.next && ((S.blink = 0), (S.next = R(5, 2.4))),
                  (S.blink += dt),
                  S.blink < 0.16 ? Math.abs(S.blink / 0.08 - 1) : 1);
      if (t > 1.22 && !S.told2) {
        S.told2 = 1;
        iris(S.ink);
        $('night').classList.add('lit');
        color(S.ink);
        chord([r > 7 ? 262 : 330, r > 7 ? 392 : 495], 0.9, 0.1, 0.09);
        buzz(20);
      }
      if (t > 1.75 && !S.up) {
        S.up = 1;
        S.t3 = t;
        say('She found something', 'Turn it over');
        bar([
          'Turn it for me',
          () => {
            if (!S.done) S.auto2 ||= 0.001;
          },
        ]);
        SND.slide();
      }
      S.purr.set(S.done ? 0 : Math.min(1, t * 0.8));
      const k = S.up ? out((t - S.t3) / 0.6) : 0,
        eyeY = mix(P.H * 0.42, Math.max(INS.st + 66 + 18 * INS.tx, P.cy - P.h * 0.47 - s * 0.058), P.side ? 0 : k);
      for (const i of [0, 1]) S.look[i] = mix(S.look[i], S.look2[i], 1 - Math.exp(-dt * 9));
      f.style.transform = `translate(${(S.look[0] * 7).toFixed(2)}px,${(eyeY - s * 0.416 + S.look[1] * 5).toFixed(2)}px) scale(${(1 + S.q * 0.05 + S.thump * 0.012).toFixed(4)})`;
      const [fur, happy, a, b] = f.children;
      fur.style.opacity = 0.5 * seg(t, 0.8, 1.7) * +!S.done;
      happy.style.opacity = S.done ? 1 - seg(gone, 0.25, 0.5) : 0;
      for (const e of [a, b]) {
        e.style.transform = `scale(1.1,${(1.1 * open * (1 + S.q * 0.16)).toFixed(3)})`;
        e.style.opacity = +!S.done;
      }
      /* the card comes up from below, breathing, and turns after the finger. Past its edge there is no way back */
      if (S.up) {
        const rest_ = S.done ? 0 : Math.sin(t * 2.1) * 5;
        spring(o, 'y', rest_, S.done ? 120 : 70, S.done ? 12 : 11, dt);
        spring(o, 's', S.done ? 1 : 0.9 + S.thump * 0.012 + S.q * 0.06, 170, 13, dt);
      }
      if (S.auto2 && !S.done) {
        S.auto2 += dt;
        S.want = Math.PI * io(S.auto2 / 1.5) * 1;
      } else if (!S.done && !p) S.want = 0;
      if (S.up && !S.done) {
        o.m.turn(Math.PI + (S.want || 0));
        const q0 = S.q;
        S.q = cl(Math.abs(o.m.where - Math.PI) / (Math.PI / 2));
        if (Math.floor(S.q * 9) > Math.floor(q0 * 9)) {
          SND.edge(S.q);
          buzz(6);
        }
        S.lamp = S.q * 1.1;
        S.rays = S.q * S.q;
        S.hum.set(S.q, 100 + S.q * 220);
        $('soot').style.opacity = (1 - S.q * 0.42).toFixed(3);
        if (S.q > 0.97) {
          o.m.turn(Math.PI + Math.sign(S.want || 1) * Math.PI);
          $('soot').style.opacity = '';
          reveal();
        }
      }
      S.idle = p || S.auto2 || !S.up || S.done ? 0 : S.idle + dt;
      S.hint = null;
      if (S.idle > 1.1) {
        const z = (S.idle - 1.1) % 1.9,
          u = io(z / 1.05);
        S.hintA = Math.min(1, z * 6, (1.35 - z) * 5);
        if (z < 1.35) S.hint = [P.cx + mix(-0.42, 0.42, u) * P.w, P.cy + P.h * 0.2];
      }
    },
    shown() {
      S.hint = null;
      S.dim = 0.95;
      if (S.done && S.t > 0.1) {
        S.rays = Math.min(S.rays, 0.42);
        S.lamp = Math.min(S.lamp, 0.7);
      }
    },
  };
  function cardsMove(dt, now) {
    const top = S.deck[S.i],
      p = S.pointer,
      n = S.deck.length;
    let lift = 0;
    if (S.phase === 'deck' && !top.gone) {
      if (p?.kind === 'push') {
        const k = 1 - Math.exp(-dt * 34);
        top.x += (p.x - p.x0 - top.x) * k;
        top.y += (p.y - p.y0 - top.y) * k;
        const want = (top.x / P.w) * 0.42 * p.grip;
        top.r += (want - top.r) * k;
      } else {
        spring(top, 'x', 0, 210, 17, dt);
        spring(top, 'y', 0, 210, 17, dt);
        spring(top, 'r', 0, 210, 17, dt);
      }
      lift = cl(Math.hypot(top.x, top.y) / (P.w * 0.75));
      const nx = S.deck[S.i + 1],
        r = nx ? rank(nx.c) : 0;
      if (nx && lift > 0.04 && p && (r || nx.down)) {
        S.hum.set(lift, 100 + lift * 190);
        S.lamp = 0.16 + lift * 0.8;
        if (!S.warned) {
          S.warned = 1;
          color(hue(nx.c));
        }
      } else if (S.warned && !p) {
        S.warned = 0;
        color(hue(top.c));
        S.lamp = 0.16;
      }
    }
    if (S.phase === 'shown') {
      spring(top, 'x', p ? cl((p.x - p.x0) * 0.12, -24, 24) : 0, 180, 15, dt);
      spring(top, 'y', p ? cl((p.y - p.y0) * 0.12, -24, 24) : 0, 180, 15, dt);
      spring(top, 'r', 0, 180, 15, dt);
      spring(top, 's', p ? 1.035 : 1, 180, 14, dt);
    }
    S.deck.forEach((o, j) => {
      if (o.gone === 2) return;
      let { x, y, r, s } = o,
        lit = 1,
        live = j === S.i;
      if (o.gone) {
        o.vy += 700 * dt;
        x = o.x += o.vx * dt;
        y = o.y += o.vy * dt;
        r = o.r += o.vr * dt;
        if (Math.abs(x) > P.W * 0.5 + P.w || y > P.H) {
          o.gone = 2;
          o.el.remove();
          return;
        }
        live = false;
      } else if (S.come != null) {
        const t = S.come,
          b = S.b,
          e = io(seg(t, 0.02, 0.42)),
          g = io(seg(t, 0.3, 0.6)),
          f = (b.w * 0.84) / P.w,
          y0 = (b.y0 ??= b.y);
        s = mix(f, 1 - j * 0.024, g);
        const top_ = y0 - b.h * 0.41 - P.cy,
          inside = top_ + P.h * f * 0.52,
          risen = top_ - P.h * f * 0.3;
        y = mix(mix(inside, risen, e), 0, g) + j * P.h * 0.024 * g;
        r = (j - 2) * 0.012 * e * (1 - g);
        live = false;
        o.el.style.visibility = t < 0.01 ? 'hidden' : '';
      } else if (S.phase === 'out') {
        o.el.style.visibility = 'hidden';
        return;
      } else if (j > S.i) {
        const k = Math.max(0, j - S.i - lift);
        y = k * P.h * 0.024;
        s = 1 - k * 0.024;
        r = Math.sin(j * 2.3) * 0.008 * Math.min(1, k);
        lit = 1 - Math.min(0.5, k * 0.34);
        live = false;
      }
      if (S.phase === 'dark' && j !== S.i) {
        o.el.style.display = 'none';
        return;
      }
      o.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(4)}rad) scale(${s.toFixed(4)})`;
      if (Math.abs(o.lit - lit) > 0.004) {
        o.lit = lit;
        o.cv.style.filter = lit > 0.995 ? '' : `brightness(${lit.toFixed(3)})`;
      }
      const rim = j > S.i && !o.gone && (rank(o.c) || o.down) ? cl(lift * 1.2) * +(j === S.i + 1) : 0;
      if (o.rim !== rim) {
        o.rim = rim;
        o.el.style.setProperty('--rim', rim.toFixed(2));
      }
      if (live && !(j > S.i && o.down)) {
        if (o.film != null && o.v?.readyState > 1 && (S.phase !== 'dark' || S.done)) {
          if (o.snd) {
            o.song = o.snd;
            o.snd = null;
            playFilm(o.song, () => o.v.currentTime);
          }
          o.film = Math.min(1, o.film + dt * 1.5);
          o.m.film(o.v, o.film);
          if (!o.shown && o.film === 1 && !p && S.t > 0.8 && S.phase !== 'dark') whole(o);
        }
        if (S.whole) return;
        dress(o);
        o.m.render(now);
        pace.frame(now, 'card');
      }
    });
  }

  /* ---------- fingers ---------- */
  const xy = e => [e.clientX, e.clientY],
    lean = (o, x, y, d = true) => {
      const u = (x - P.cx) / P.w,
        v = (y - P.cy) / P.h;
      o.m.tilt(cl(u * 1.7, -1, 1), cl(v * 1.7, -1, 1));
      o.m.press(0.5 + u * ROOM, 0.5 + v * ROOM, d);
    };
  st.addEventListener('pointerdown', e => {
    if (!up || S.pointer || e.target.closest('button') || e.button > 0) return;
    const [x, y] = xy(e),
      p = { id: e.pointerId, x, y, x0: x, y0: y, t: e.timeStamp, far: 0, vx: 0, vy: 0, lx: 0, ly: 0 },
      b = S.b;
    S.idle = 0;
    if (S.phase === 'pack' && !S.auto) {
      p.kind = y < b.y - b.h * 0.5 + b.h * 0.3 && Math.abs(x - b.x) < b.w * 0.95 ? 'tear' : 'spin';
      p.turn = b.turn;
      b.want2 = b.turn;
      p.ly = cl(((y - b.y) / b.h) * 1.4, -1, 1);
      p.had = b.front;
    } else if (S.phase === 'deck') {
      p.kind = 'push';
      p.grip = y > P.cy + P.h * 0.1 ? -1 : 1;
      const o = S.deck[S.i];
      p.x0 -= o.x;
      p.y0 -= o.y;
      lean(o, x, y);
    } else if (S.phase === 'dark' && S.up && !S.done && !S.auto2) {
      p.kind = 'turn';
      lean(S.o, x, y, false);
      S.o.m.tilt(null);
    } else if (S.phase === 'shown') {
      p.kind = 'hold';
      lean(S.deck[S.i], x, y);
    } else return;
    S.pointer = p;
    try {
      st.setPointerCapture(e.pointerId);
    } catch {}
  });
  const slide = (e, last) => {
    const p = S.pointer;
    if (!p || e.pointerId !== p.id) return;
    const [x, y] = xy(e),
      dt = Math.max(1, e.timeStamp - p.t),
      b = S.b;
    if (!last || x !== p.x || y !== p.y) {
      const k = Math.min(1, dt / 40);
      p.vx = mix(p.vx, ((x - p.x) / dt) * 1000, k);
      p.vy = mix(p.vy, ((y - p.y) / dt) * 1000, k);
    } else if (dt > 70) p.vx = p.vy = 0;
    p.x = x;
    p.y = y;
    p.t = e.timeStamp;
    const X = x - p.x0,
      Y = y - p.y0;
    p.far = Math.max(p.far, Math.hypot(X, Y));
    if (S.phase === 'pack') {
      p.ly = cl(((y - b.y) / b.h) * 1.4, -1, 1);
      if (p.kind === 'tear') {
        if (!b.front && !b.want && Math.abs(X) > 8) b.dir = Math.sign(X);
        p.lx = cl(X / b.w, -1, 1);
        /* it opens to where the finger is, or as far as the finger has gone: whichever is more */ if (p.far > 8)
          b.want = Math.max(
            b.want,
            cl(Math.max((((x - b.x) * b.dir) / b.w + 0.5) * 1.04, p.had + (X * b.dir) / (b.w * 0.82))),
          );
      } else {
        b.want2 = p.turn + X / (b.w * 0.62);
      }
    } else if (S.phase === 'deck')
      lean(S.deck[S.i], P.cx + cl(p.vx / 2600, -0.5, 0.5) * P.w + (x - P.cx - X) * 0.6, y - Y);
    else if (S.phase === 'shown') lean(S.deck[S.i], x, y);
    else if (S.phase === 'dark' && !S.done) {
      S.want = cl(X / (P.w * 0.82), -1, 1) * Math.PI * 0.56;
      S.look2 = [cl(((x - P.cx) / P.w) * 2, -1, 1), cl((y - P.cy) / P.h, -1, 1)];
    }
  };
  st.addEventListener('pointermove', e => {
    slide(e);
    stare(e.clientX, e.clientY);
  });
  const let_go = e => {
    const p = S.pointer;
    if (!p || e.pointerId !== p.id) return;
    slide(e, true);
    S.pointer = null;
    const tap = p.far < 9 && e.type === 'pointerup',
      b = S.b;
    if (S.phase === 'pack') {
      if (p.kind === 'tear') {
        S.paper.set(0);
        if (b.want > 0.74) b.want = 1;
        else if (b.front < 0.06) ((b.want = 0), (b.front = 0));
      } else if (!tap) b.face = Math.round((b.turn + cl(p.vx / (b.w * 0.62), -9, 9) * 0.16) / Math.PI);
      if (tap && S.t > 0.3) S.auto ||= 0.7;
    } else if (S.phase === 'deck') {
      const o = S.deck[S.i],
        v = Math.hypot(p.vx, p.vy),
        X = o.x;
      if (tap) return toss(1);
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > P.w * 0.34 || (v > 520 && p.far > 24)) {
        const d = Math.sign(Math.abs(p.vx) > 120 ? p.vx : p.x - p.x0 || X || 1);
        toss(d, cl(p.vx, -3200, 3200), cl(p.vy, -2600, 1600));
      } else {
        o.m.tilt(null);
        o.m.press(0, 0, false);
      }
    } else if (S.phase === 'dark' && !S.done) {
      S.look2 = [0, 0];
      if (tap) S.auto2 ||= 0.001;
      else if ((Math.abs(p.vx) > 600 && p.far > 30) || S.q > 0.8) {
        S.auto2 = 1.5;
        S.want = Math.sign(p.x - p.x0) * Math.PI;
      }
    } else if (S.phase === 'shown') {
      const o = S.deck[S.i];
      o.m.tilt(null);
      o.m.press(0, 0, false);
      if (tap) {
        o.m.flip();
        SND.slide();
        buzz(8);
      }
    }
  };
  st.addEventListener('pointerup', let_go);
  st.addEventListener('pointercancel', let_go);
  $('x').onclick = leave;
  addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      leave();
    }
  });
  const byKeys = on => document.documentElement.classList.toggle('keys', on);
  for (const k of ['keydown', 'pointerdown']) addEventListener(k, () => byKeys(k === 'keydown'), true); // the ring around a button is for whoever uses the keyboard, also when the page puts the focus there
  const quiet = v => {
    sound(v);
    $('snd').setAttribute('aria-pressed', v);
    $('snd').setAttribute('aria-label', v ? 'Sound is on' : 'Sound is off');
  };
  $('snd').onclick = () => quiet($('snd').getAttribute('aria-pressed') !== 'true');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hush();
      for (const k of ['paper', 'hum', 'purr']) S[k]?.set(0);
      sleep();
    } else if (up) wake();
  });

  /* ---------- what pack-shop.js asks for ---------- */
  const ahead = new Set(),
    card = (p, c) => ({ ...c, p: PACKS[p] });
  let warming = 0;
  const inset = m => {
    Object.assign(INS, { st: m.st || 0, sb: m.sb || 0, tx: m.tx || INS.tx });
    root.setProperty('--sat', INS.st + 'px');
    root.setProperty('--sab', INS.sb + 'px');
    root.setProperty('--tx', INS.tx);
  };
  /* w, h: how large this page will be. It has no size of its own yet */
  async function warm(m) {
    const me = ++warming,
      l = keyed(m.cards),
      fits = () => me === warming && !up;
    ahead.clear();
    for (const c of l) ahead.add(c.key);
    try {
      for (const id of [...cards.keys()]) if (!ahead.has(id) && !up) forget(id);
      inset(m);
      if (m.w && m.h) place(m.w, m.h);
      await rest();
      if (!fits()) return;
      await wear(PACKS[m.p]);
      for (const c of [l[0], l.at(-1), ...l.slice(1, -1)]) if (fits()) await load(card(m.p, c));
      if (fits()) for (const f of ['night', 'night-shut', 'night-iris']) new Image().src = `a/${f}.webp`;
    } catch {}
  }
  const free = () => {
    up = false;
    warming++;
    run++;
    S.phase = '';
    for (const id of [...cards.keys()]) forget(id);
    FX?.free();
    silence();
  };
  const DO = {
    warm,
    size(m) {
      inset(m);
      if (!up) place(m.w, m.h);
    },
    open: m => {
      warming++;
      ahead.clear();
      inset(m);
      buzzes = m.buzz;
      quiet(!m.mute);
      byKeys(!!m.keys);
      document.documentElement.classList.toggle('night', !!m.night);
      begin(
        PACKS[m.p],
        keyed(m.cards).map(c => card(m.p, c)),
      ).catch(e => {
        console.warn('opening: ' + e);
        leave();
      });
    },
    fit: m => {
      inset(m);
      if (up) dispatchEvent(new Event('resize'));
    },
    stop: leave,
    free,
    hold() {
      moved = performance.now();
    },
  };
  addEventListener('message', e => {
    if (e.source === parent && e.origin === location.origin) DO[e.data?.do]?.(e.data);
  });
  /* a mistake in here, or a graphics chip that gives up, must not cost anybody their cards */
  addEventListener('error', () => {
    if (up) leave();
  });
  addEventListener('unhandledrejection', () => {
    if (up) leave();
  });
  $('fx').addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (up) leave();
    tell('plain');
  });
  if (parent === window) location.replace('../../../');
  else
    (async () => {
      await rest();
      FX = await stage($('fx'), pace, rest);
      await rest();
      tell(FX && parent.pdCard ? 'ready' : 'plain');
      await noises(rest);
    })().catch(e => {
      console.warn('opening: ' + e);
      tell('plain');
    });
}
