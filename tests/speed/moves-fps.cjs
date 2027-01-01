// Does the board stay at 120 pictures a second while somebody plays on it? Every kind of move, on 5x5, 8x8 and 11x11, with a real finger (a mouse on desk). The meter is the one of fps.cjs: its header says how it counts.
// HZ=120 node tests/speed/moves-fps.cjs      SIZE=5,8,11   MOVE='slide|slip'   VIEW=phone,desk   RUNS=3   WHY=1   GAME=folder   LOCK=folder   DUMP=1 prints which animations the page has to run itself
// About four minutes for everything. ONE=1 measures each run once and prints all of them, to compare two copies.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { measure, lock, unlock, server, nap, VIEWS, BUDGET, SAVE, RUNS, HZ } = require('./fps.cjs');
const SIZES = (process.env.SIZE || '5,8,11').split(',').map(Number),
  MOVE = process.env.MOVE && new RegExp(process.env.MOVE),
  ALL = !!process.env.ONE;

/* What a finger does. t: the hand, h: where the Peppers are, x: where they aren't. js: runs in the page. fill: "cross off for me". */
const MOVES = {
  taps: async t => {
    for (let k = 0; k < 8; k++) {
      await t.tap(t.x[(k * 5) % t.x.length]);
      await nap(110);
    }
    await nap(300);
  },
  'taps, fast': async t => {
    for (let k = 0; k < 20; k++) {
      await t.tap(t.x[k]);
      await nap(35);
    }
    await nap(400);
  },
  slide: async t => {
    for (let r = 0; r < 3; r++) {
      await t.slide(r * 2 * t.n, r * 2 * t.n + t.n - 1, 30);
      await nap(80);
    }
    await nap(300);
  },
  'slide, then clear': async t => {
    for (let r = 0; r < 2; r++) {
      await t.slide(t.n, t.n * 2 - 1, 30);
      await nap(80);
    }
    await nap(300);
  },
  'look closer': async t => {
    const i = t.x[t.n * 2];
    await t.down(i);
    await nap(180);
    for (let k = 0; k < 40; k++) {
      await t.to(i + Math.sin(k / 6) * 1.4);
      await nap(12);
    }
    await t.up();
    await nap(300);
  },
  maybe: async t => {
    await t.press('[data-m=maybe]');
    await nap(250);
    for (let k = 0; k < 6; k++) {
      await t.tap(t.x[(k * 5) % t.x.length]);
      await nap(120);
    }
    await nap(300);
  },
  Pepper: async t => {
    await t.tap(t.h[1]);
    await t.tap(t.h[1]);
    await nap(1000);
  },
  'Pepper, crossed off for me': [
    async t => {
      await t.tap(t.h[1]);
      await t.tap(t.h[1]);
      await nap(1000);
    },
    { fill: true },
  ],
  'Peppers, fast': [
    async t => {
      for (const i of t.h.slice(0, Math.min(6, t.n - 1))) {
        await t.tap(i);
        await nap(150);
      }
      await nap(800);
    },
    { fill: true, tool: 'pepper' },
  ],
  slip: [
    async t => {
      await t.tap(t.x[t.n]);
      await nap(1100);
      await t.tap(t.x[2]);
      await nap(300);
    },
    { tool: 'pepper' },
  ],
  hint: async t => {
    await t.press('#hint');
    await nap(700);
    await t.press('#doit');
    await nap(900);
  },
  'hint, closed': async t => {
    await t.press('#hint');
    await nap(600);
    await t.press('#nohint');
    await nap(500);
  },
  undo: [
    async t => {
      for (let k = 0; k < 4; k++) {
        await t.press('#undo');
        await nap(130);
      }
      await nap(300);
    },
    { js: `for(const i of X.slice(0,6))E.cross(i);E.stroke(()=>X.slice(8,14).forEach(i=>E.cross(i)))` },
  ],
  'the clock': async () => {
    await nap(2100);
  },
  'pause and back': async t => {
    await t.press('#pause');
    await nap(700);
    await t.press('#panel [data-a=go]');
    await nap(600);
  },
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({
      args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
      ...(process.env.CHROME && { executablePath: process.env.CHROME }),
    }),
    bad = [];
  for (const view of (process.env.VIEW || 'phone,desk').split(',')) {
    const V = VIEWS[view],
      [width, height] = V.size,
      c = await b.newContext({
        viewport: { width, height },
        deviceScaleFactor: V.dots,
        isMobile: V.touch,
        hasTouch: V.touch,
      }),
      p = await c.newPage(),
      d = await c.newCDPSession(p),
      errs = new Set();
    p.on('pageerror', e => errs.add(e.message));
    await c.addInitScript(s => {
      localStorage.pepperdoku1 ||= s;
    }, JSON.stringify(SAVE));
    await p.goto(`http://localhost:${server.address().port}/`);
    await nap(1000);
    await p.evaluate(async () => {
      const [ui, { E }] = await Promise.all([import('/ui/screens.js'), import('/state/game.js')]);
      for (const m of ['menus', 'play']) await ui.lazy(m);
      await E.ready();
      Object.assign(window, { ui, E });
    });
    await nap(2500);
    const send = (type, q) =>
      V.touch
        ? d.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints: q ? [q] : [] })
        : d
            .send('Input.dispatchMouseEvent', {
              type: { Start: 'mousePressed', Move: 'mouseMoved', End: 'mouseReleased' }[type],
              ...(q || send.at),
              button: 'left',
              buttons: type === 'End' ? 0 : 1,
              clickCount: 1,
            })
            .then(() => {
              send.at = q || send.at;
            });
    for (const n of SIZES)
      for (const name in MOVES) {
        if ((MOVE && !MOVE.test(name)) || (name === 'look closer' && (n < 9 || !V.touch))) continue;
        const [fn, o = {}] = [MOVES[name]].flat(),
          [least, most] = BUDGET[view],
          runs = [];
        let best;
        await lock();
        try {
          for (let r = 0; r < RUNS; r++) {
            const g = await p.evaluate(
              async ([n, o]) => {
                ui.closeSheet();
                if (E.G) E.quit();
                ui.home(0);
                await new Promise(r => setTimeout(r, 500));
                const i = [...Array(200).keys()].findLast(i => E.levelInfo(i).n === n);
                E.S.cur = {};
                E.S.hints = E.S.finds = 5;
                E.S.set.fill = !!o.fill;
                await E.play(i);
                E.G.tool = '';
                const h = [...E.G.s].map((v, y) => y * n + parseInt(v, 36)),
                  X = [...E.G.st.keys()].filter(i => !h.includes(i));
                if (o.tool) document.querySelector(`[data-m=${o.tool}]`).click();
                if (o.js) Function('X', 'E', o.js)(X, E);
                await new Promise(r => setTimeout(r, 1100));
                const q = document.querySelector('#board').getBoundingClientRect();
                return { h, X, x: q.x, y: q.y, w: q.width / n };
              },
              [n, o],
            );
            const at = i => ({ x: g.x + ((i % n) + 0.5) * g.w, y: g.y + (((i / n) | 0) + 0.5) * g.w }),
              t = {
                n,
                h: g.h,
                x: g.X,
                down: i => send('Start', at(i)),
                to: i => send('Move', at(i)),
                up: () => send('End'),
                tap: async i => {
                  await send('Start', at(i));
                  await send('End');
                },
                slide: async (a, z, steps) => {
                  await send('Start', at(a));
                  for (let k = 1; k <= steps; k++) {
                    await send('Move', at(a + ((z - a) * k) / steps));
                    await nap(8);
                  }
                  await send('End');
                },
                press: async s => {
                  const q = t.b[s];
                  if (q) {
                    await send('Start', q);
                    await send('End');
                  } else await p.evaluate(s => document.querySelector(s).click(), s);
                },
              };
            t.b = await p.evaluate(() =>
              Object.fromEntries(
                ['#pause', '#hint', '#undo', '#doit', '#nohint', '[data-m=maybe]'].map(s => {
                  const r = document.querySelector(s).getBoundingClientRect();
                  return [s, { x: r.x + r.width / 2, y: r.y + r.height / 2 }];
                }),
              ),
            );
            await d.send('Emulation.setCPUThrottlingRate', { rate: V.slow });
            await nap(150);
            const m = await measure(b, p, () => fn(t));
            runs.push(`${m.fps}/${Math.round(m.longest)}`);
            if (!best || m.fps - m.longest / 10 > best.fps - best.longest / 10) best = m;
            await d.send('Emulation.setCPUThrottlingRate', { rate: 1 });
            if (!ALL && best.fps >= least && best.longest <= most) break;
          }
        } finally {
          unlock();
        }
        const ok = best.fps >= least && best.longest <= most;
        if (!ok) bad.push(`${view} ${n} ${name}`);
        console.log(
          `${ok ? 'ok  ' : 'FAIL'} ${view.padEnd(5)} ${`${n}x${n}`.padEnd(6)}${name.padEnd(28)} ${String(best.fps).padStart(3)} in the worst second, longest job ${String(best.longest).padStart(5)} ms   (${runs.join(' ')})`,
        );
        if (process.env.WHY) best.why.forEach(w => console.log('       ' + w));
        if (process.env.DUMP && best.page.length) console.log('       run by the page: ' + best.page.join(', '));
      }
    for (const e of errs) {
      console.log('FAIL', view, 'error on the page:', e);
      bad.push(`${view} error`);
    }
    await c.close();
  }
  await b.close();
  server.close();
  console.log(bad.length ? `moves-fps FAILS ${bad.length} at ${HZ}: ${bad.join(', ')}` : 'moves-fps: all passed');
  process.exit(bad.length ? 1 : 0);
})().catch(e => {
  unlock();
  console.log(e);
  process.exit(1);
});
