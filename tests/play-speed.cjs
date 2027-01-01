// How fast the board answers, on an 11 by 11 board with the processor slowed down four times.
// Other programs on the machine only ever add time, so each part counts by the best of ROUNDS runs. Every run is printed.
// node play-speed.cjs   (SLOW=4 the slow-down, ROUNDS=3, LOOKS=q,d,c,b, TRACE=1 names the longest tasks)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  { serve, save, boot, sized } = require('./play-serve.cjs');
const SLOW = +process.env.SLOW || 4,
  TAP = 50,
  FRAME = 16;
let fails = 0;
const ok = (n, c) => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n);
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(+process.env.PORT || 8143),
    b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  try {
    for (const [look, plain] of (process.env.LOOKS || 'q,d,c,b').split(',').map(l => [l, l === 'b'])) {
      const best = {};
      for (let round = 0; round < (+process.env.ROUNDS || 3); round++) {
        if (round && Object.values(best).every(v => v.most < TAP && v.down < TAP * 2 && !v.slow)) break;
        const c = await b.newContext({
            viewport: { width: 402, height: 874 },
            hasTouch: true,
            isMobile: true,
            deviceScaleFactor: 2,
          }),
          p = await c.newPage(),
          errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(
          s => {
            localStorage.pepperdoku1 ||= s;
          },
          save({
            lvl: 1500,
            stars: Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [i, 3])),
            best: Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [i, 61234 + i])),
            plain,
            set: { look, own: true, fill: true, sound: false, buzz: false },
          }),
        );
        await p.goto(web.url);
        await wait(600);
        await p.evaluate(boot);
        const lv = await p.evaluate(sized, [11, 0]);
        if (lv < 0) throw new Error('no 11 by 11 level');
        await p.evaluate(i => E.play(i), lv);
        await wait(1500);
        const cdp = await c.newCDPSession(p),
          g = await p.evaluate(() => {
            const r = document.querySelector('#board').getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, n: E.G.n, s: E.G.s };
          });
        const at = i => ({ x: g.x + (((i % g.n) + 0.5) * g.w) / g.n, y: g.y + ((((i / g.n) | 0) + 0.5) * g.w) / g.n }),
          touch = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [q] : [] }),
          homes = [...g.s].map((v, y) => y * g.n + parseInt(v, 36));
        // From the touch until the frame that shows it has been handed over: how long the event waited, from the page, and from there to the end of the next frame's work,
        // from the trace. (A message sent from that frame says it too late: the finger's next event goes first, and then the frame after it.)
        await p.evaluate(() => {
          window.lag = [];
          for (const t of ['pointerdown', 'pointerup', 'pointermove'])
            addEventListener(
              t,
              e => {
                lag.push([t, performance.now() - e.timeStamp]);
                requestAnimationFrame(() => {});
              },
              { capture: true, passive: true },
            );
        });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
        const measure = async (name, fn, settle = 300, limit = FRAME) => {
          await wait(250);
          await p.evaluate(() => {
            lag.length = 0;
          });
          await b.startTracing(p, {
            categories: [
              'toplevel',
              'devtools.timeline',
              ...(process.env.TRACE ? ['disabled-by-default-devtools.timeline'] : []),
            ],
          });
          await fn();
          await wait(settle);
          const buf = await b.stopTracing(),
            ev = JSON.parse(buf).traceEvents,
            lag = await p.evaluate(() => lag);
          const main =
              ev.find(
                e =>
                  e.name === 'thread_name' &&
                  e.args.name === 'CrRendererMain' &&
                  ev.some(x => x.tid === e.tid && x.pid === e.pid && x.name === 'EventDispatch'),
              ) || {},
            own = ev.filter(e => e.pid === main.pid && e.tid === main.tid && e.ph === 'X' && e.dur),
            tasks = own
              .filter(e => e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')
              .map(e => [(e.tdur || e.dur) / 1000, e])
              .sort((a, b) => b[0] - a[0]);
          const seen = ev
              .filter(
                e =>
                  e.pid === main.pid &&
                  e.tid === main.tid &&
                  e.name === 'EventDispatch' &&
                  /^pointer(down|up|move)$/.test(e.args?.data?.type),
              )
              .sort((x, y) => x.ts - y.ts),
            frames = ev
              .filter(e => e.pid === main.pid && e.tid === main.tid && e.name === 'FireAnimationFrame')
              .map(e => {
                const t = tasks
                  .map(t => t[1])
                  .filter(t => t.ts <= e.ts && t.ts + t.dur >= e.ts)
                  .sort((x, y) => y.dur - x.dur)[0];
                return { ts: e.ts, end: t ? t.ts + t.dur : NaN };
              })
              .sort((x, y) => x.ts - y.ts);
          if (seen.length !== lag.length) ok(`${look} ${name}: every touch is in the trace`, false);
          lag.forEach((l, i) => {
            const f = seen[i] && frames.find(f => f.ts >= seen[i].ts);
            l[1] = f ? l[1] + (f.end - seen[i].ts) / 1000 : NaN;
          });
          if (lag.some(l => !(l[1] >= 0))) ok(`${look} ${name}: every touch gets a frame`, false);
          const busy = tasks.filter(t => t[0] > 1),
            worst = tasks[0]?.[0] || 0,
            slow = tasks.filter(t => t[0] > limit).length,
            down = Math.max(0, ...lag.map(l => l[1])),
            most = lag.map(l => l[1]).sort((a, b) => a - b)[Math.floor(lag.length * 0.95)] || 0,
            mid = lag.map(l => l[1]).sort((a, b) => a - b)[lag.length >> 1] || 0;
          console.log(
            `     ${look} ${name}: touch to paint median ${mid.toFixed(0)} ms, nineteen in twenty under ${Math.ceil(most)} ms, worst ${down.toFixed(0)} ms; ${busy.length} frames and jobs, typical ${(busy[busy.length >> 1]?.[0] || 0).toFixed(1)} ms, one in twenty over ${(busy[Math.floor(busy.length * 0.05)]?.[0] || 0).toFixed(1)} ms, longest ${worst.toFixed(1)} ms, ${slow} over ${limit}`,
          );
          if (process.env.TRACE && worst > limit * 0.7) {
            for (const [, e] of tasks.slice(0, 3)) {
              console.log('       -');
              own
                .filter(x => x.ts >= e.ts && x.ts + x.dur <= e.ts + e.dur && x !== e && (x.tdur || x.dur) > 700)
                .sort((a, b) => a.ts - b.ts)
                .slice(0, 14)
                .forEach(x =>
                  console.log(
                    '        ',
                    ((x.tdur || x.dur) / 1000).toFixed(1),
                    x.name,
                    x.args?.data?.type ||
                      x.args?.data?.functionName ||
                      x.args?.elementCount ||
                      JSON.stringify(x.args?.beginData || '').slice(0, 90),
                  ),
                );
            }
          }
          const o = (best[name] ||= { down: 1e9, most: 1e9, slow: 1e9, limit });
          o.most = Math.min(o.most, most);
          o.down = Math.min(o.down, down);
          o.slow = Math.min(o.slow, slow);
        };
        const blank = [];
        for (let i = 0; i < 121; i++) if (!homes.includes(i)) blank.push(i);
        await measure('tapping fast', async () => {
          for (let k = 0; k < 40; k++) {
            const q = at(blank[(k * 7) % blank.length]);
            await touch('touchStart', q);
            await touch('touchEnd');
            await wait(35);
          }
        });
        await p.evaluate(() => {
          while (E.undo());
        });
        await measure('dragging', async () => {
          for (let r = 0; r < 4; r++) {
            const a = at(r * 2 * 11),
              z = at(r * 2 * 11 + 10);
            await touch('touchStart', a);
            for (let k = 1; k <= 30; k++) {
              await touch('touchMove', { x: a.x + ((z.x - a.x) * k) / 30, y: a.y });
              await wait(6);
            }
            await touch('touchEnd');
            await wait(60);
          }
        });
        await p.evaluate(() => {
          while (E.undo());
        });
        await p.click('[data-m=pepper]');
        await wait(400);
        await measure('placing, with "cross off for me"', async () => {
          for (const i of homes.slice(0, 9)) {
            await touch('touchStart', at(i));
            await touch('touchEnd');
            await wait(330);
          }
        });
        await measure('a hint', async () => {
          await p.evaluate(() => E.hint());
          await wait(300);
          await p.evaluate(() => E.closeHint());
        });
        await measure('winning', async () => {
          for (const i of homes.slice(9, -1)) {
            await touch('touchStart', at(i));
            await touch('touchEnd');
            await wait(300);
          }
        });
        await measure(
          'the last Pepper and the poster',
          async () => {
            await touch('touchStart', at(homes.at(-1)));
            await touch('touchEnd');
            await wait(1900);
          },
          0,
          33,
        ); // the poster is built once, in two frames at most, before anything on it moves
        ok(`${look} no errors`, !errs.length);
        if (errs.length) console.log(errs);
        await c.close();
      }
      for (const [name, v] of Object.entries(best)) {
        ok(
          `${look} ${name}: nineteen in twenty answered in ${TAP} ms, all in ${TAP * 2}`,
          v.most < TAP && v.down < TAP * 2,
        );
        ok(`${look} ${name}: no work over ${v.limit} ms`, !v.slow);
      }
    }
  } catch (e) {
    fails++;
    console.log('FAIL', e.message.split('\n')[0]);
  }
  await b.close();
  web.close();
  console.log(fails ? `play-speed FAILS ${fails}` : 'play-speed all passed');
  process.exit(fails ? 1 : 0);
})();
