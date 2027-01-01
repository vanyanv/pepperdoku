// How fast the game is on a slow phone: a processor four times slower than this one, and Fast 3G. Fails above the budgets below.
// Usage: node tests/speed.cjs [built folder | http address]     Without either it builds ../game (GAME=dir for another) into a temporary folder.
//   ONLY=load,play,soak   only these parts        ROUNDS=40   boards and packs in the memory test, about ten minutes of play
//   RUNS=3   how often each move is measured; the best run counts, because other programs only ever make it slower
// Headless Chrome draws without a graphics card, so frames are judged by the work on the page's own thread, not by the drawing.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { execFileSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const BUDGET = {
  firstBytes: 450,
  firstUsable: 5000,
  again: 1500,
  offline: 1500,
  frame: 16,
  tap: 50,
  longTask: 50,
  leak: 25 /* KB a round */,
  nodes: 15 /* a round */,
  listeners: 4 /* a round */,
};
const SLOW = {
    offline: false,
    latency: 562.5,
    downloadThroughput: (1.6e6 * 0.9) / 8,
    uploadThroughput: (750e3 * 0.9) / 8,
  },
  CPU = +process.env.CPU || 4,
  RUNS = +process.env.RUNS || 3,
  ROUNDS = +process.env.ROUNDS || 40,
  ONLY = (process.env.ONLY || 'load,play,soak').split(',');
const wait = ms => new Promise(r => setTimeout(r, ms)),
  T = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-speed-')),
  ROOT = path.join(__dirname, '..');
let bad = 0;
const row = (name, value, unit, most, note = '') => {
  const over = most != null && !(value <= most);
  if (over) bad++;
  console.log(
    `${most == null ? '      ' : over ? ' SLOW ' : '  ok  '} ${name.padEnd(42)} ${String(typeof value === 'number' ? Math.round(value * 10) / 10 : value).padStart(7)} ${unit.padEnd(3)}${most == null ? '' : ` of ${most}`}${note ? `   ${note}` : ''}`,
  );
};
const miss = (name, why) => {
  bad++;
  console.log(` MISS  ${name}: ${why}`);
};

(async () => {
  const arg = process.argv[2];
  let s = null,
    url = arg,
    dir = arg;
  if (!/^https?:/.test(arg || '')) {
    if (!arg) {
      dir = path.join(T, 'v');
      console.log(
        execFileSync(process.execPath, [path.join(ROOT, 'site/build.mjs')], {
          env: { ...process.env, OUT: dir, SITE_URL: '', APP: '' },
        })
          .toString()
          .split('\n')
          .slice(0, 3)
          .join('\n'),
      );
    }
    const { serve } = await import('../site/serve.mjs'),
      conf = [dir + '.vercel.json', path.join(dir, '../vercel.json')].find(f => fs.existsSync(f));
    s = await serve({
      dir: path.resolve(dir),
      conf,
      api: (q, r, p) => {
        if (!p.startsWith('/api/')) return false;
        r.setHeader('Content-Type', 'application/json');
        r.end('{"ok":true,"rows":[],"me":null,"of":0}');
        return true;
      },
    });
    url = s.url;
  }
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--js-flags=--expose-gc', '--enable-precise-memory-info'],
  });
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
  const levels = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/levels.json'))).journey,
    version = /VERSION\s*=\s*'([\d.]+)'/.exec(
      fs.readFileSync(
        path.join(ROOT, 'game', fs.existsSync(path.join(ROOT, 'game/engine.js')) ? 'engine.js' : 'game.js'),
        'utf8',
      ),
    )?.[1];
  const context = async (lvl = 0) => {
    const c = await b.newContext(phone);
    await c.addInitScript(
      ([lvl, version]) => {
        try {
          localStorage.pepperdoku1 ??= JSON.stringify({ seen: version, lvl, age: { ok: true, under: 0 } });
        } catch {}
        window.M = { long: [], events: [] };
        try {
          new PerformanceObserver(l => l.getEntries().forEach(e => M.long.push([e.startTime, e.duration]))).observe({
            type: 'longtask',
            buffered: true,
          });
          new PerformanceObserver(l =>
            l
              .getEntries()
              .forEach(
                e =>
                  e.interactionId &&
                  M.events.push([
                    e.name,
                    e.duration,
                    e.processingStart - e.startTime,
                    e.processingEnd - e.processingStart,
                  ]),
              ),
          ).observe({ type: 'event', durationThreshold: 16, buffered: true });
        } catch {}
        // The first screen can be used when its poster has its words in the right letters, its picture is there, and a tap would do something.
        const look = () => {
          const p = document.querySelector('.poster.on') || document.querySelector('.poster'),
            i = p && p.querySelector('img');
          if (
            p &&
            p.innerText.trim() &&
            document.fonts.check('900 40px Anybody') &&
            [...document.fonts].some(f => f.status === 'loaded')
          ) {
            M.words ??= performance.now();
            if (!i || (i.complete && i.naturalWidth)) {
              M.usable ??= performance.now();
              return;
            }
          }
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      },
      [lvl, version],
    );
    return c;
  };
  const slow = async (c, p, net = SLOW) => {
    const d = await c.newCDPSession(p);
    await d.send('Network.enable');
    if (net) await d.send('Network.emulateNetworkConditions', net);
    await d.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    return d;
  };
  const usable = p =>
    p
      .waitForFunction(() => M.usable, null, { timeout: 30000, polling: 50 })
      .then(
        () =>
          p.evaluate(() => ({
            usable: M.usable,
            words: M.words,
            fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
            long: M.long.filter(l => l[0] < M.usable + 500),
          })),
        () => null,
      );
  try {
    if (ONLY.includes('load')) {
      console.log(`\nOpening the game (${CPU}x slower processor, Fast 3G)`);
      let c = await context(),
        p = await c.newPage(),
        d = await slow(c, p),
        got = 0;
      const files = new Map(),
        names = new Map();
      d.on('Network.requestWillBeSent', e => names.set(e.requestId, e.request.url));
      d.on('Network.dataReceived', e => {
        got += e.encodedDataLength;
        const u = names.get(e.requestId);
        files.set(u, (files.get(u) || 0) + e.encodedDataLength);
      });
      d.on('Network.responseReceived', e => {
        got += Math.max(0, e.response.encodedDataLength);
      });
      await p.goto(url, { waitUntil: 'commit', timeout: 60000 });
      let r = await usable(p);
      const then = got,
        big = [...files]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(
            ([u, n]) =>
              `${u
                .split('/')
                .pop()
                .replace(/-[\w]{8,10}\./, '.')} ${Math.round(n / 1024)}`,
          )
          .join(', ');
      if (!r) {
        miss('the first visit', 'never became usable in 30 s');
        await c.close();
        throw new Error('stop');
      }
      row('first visit, first paint', r.fcp, 'ms');
      row('first visit, words', r.words, 'ms');
      row('first visit, usable', r.usable, 'ms', BUDGET.firstUsable);
      row('first visit, downloaded until then', then / 1024, 'KB', BUDGET.firstBytes, big);
      row(
        'longest task while opening',
        Math.max(0, ...r.long.map(l => l[1])),
        'ms',
        null,
        `${r.long.length} over 50 ms`,
      );
      await wait(4000);
      row('downloaded after 4 more seconds', got / 1024, 'KB');
      if (s) {
        // with the offline worker
        await d.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 0,
          downloadThroughput: -1,
          uploadThroughput: -1,
        });
        await d.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        const ready = await p.evaluate(() =>
          Promise.race([
            navigator.serviceWorker.ready.then(async r => {
              for (let i = 0; i < 200 && r.active.state !== 'activated'; i++) await new Promise(f => setTimeout(f, 50));
              return true;
            }),
            new Promise(f => setTimeout(() => f(false), 40000)),
          ]),
        );
        if (!ready) miss('the offline worker', 'did not get ready');
        await wait(1500);
        await p.close();
        for (const [name, net, most] of [
          ['second visit', SLOW, BUDGET.again],
          ['second visit, offline', { ...SLOW, offline: true }, BUDGET.offline],
        ]) {
          let best = null;
          for (let i = 0; i < RUNS; i++) {
            p = await c.newPage();
            d = await slow(c, p, null);
            if (net.offline) await c.setOffline(true);
            else
              for (const w of c.serviceWorkers()) {
                const x = await c.newCDPSession(w).catch(() => null);
                if (x) {
                  await x.send('Network.enable').catch(() => {});
                  await x.send('Network.emulateNetworkConditions', net).catch(() => {});
                }
              }
            if (!net.offline) await d.send('Network.emulateNetworkConditions', net);
            await p.goto(url, { waitUntil: 'commit' }).catch(() => {});
            const q = await usable(p);
            if (q && (!best || q.usable < best.usable)) best = q;
            await c.setOffline(false);
            await p.close();
          }
          if (!best) miss(name, 'never became usable');
          else {
            row(name + ', first paint', best.fcp, 'ms');
            row(
              name + ', usable',
              best.usable,
              'ms',
              most,
              `longest task ${Math.round(Math.max(0, ...best.long.map(l => l[1])))} ms`,
            );
          }
        }
      }
      await c.close();
    }

    /* ---------- touching it ---------- */
    const finger = d => ({
      down: (x, y) => d.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
      move: (x, y) => d.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }),
      up: () => d.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    });
    const drag = async (f, [x0, y0], [x1, y1], n = 14) => {
      await f.down(x0, y0);
      for (let i = 1; i <= n; i++) {
        await f.move(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
        await wait(12);
      }
      await f.up();
    };
    const tapAt = async (f, x, y) => {
      await f.down(x, y);
      await wait(30);
      await f.up();
    };
    /** The work on the page's own thread while fn runs: every piece that ran without a break, in ms on the slow phone. */
    const watch = async (p, fn) => {
      await p.evaluate(() => {
        M.events.length = M.long.length = 0;
      });
      await b.startTracing(p, {
        categories: [
          'toplevel',
          'devtools.timeline',
          'disabled-by-default-devtools.timeline',
          'cc',
          'viz',
          '__metadata',
        ],
      });
      await fn();
      await wait(150);
      const t = JSON.parse((await b.stopTracing()).toString()).traceEvents,
        main = t.find(e => e.name === 'TracingStartedInBrowser' || e.name === 'TracingStartedInPage'),
        pid =
          main?.args?.data?.frames?.find(f => f.url && f.url.startsWith(url))?.processId ??
          t.find(e => e.name === 'thread_name' && e.args.name === 'CrRendererMain')?.pid,
        tid = t.find(e => e.name === 'thread_name' && e.args.name === 'CrRendererMain' && e.pid === pid)?.tid;
      const mine = t.filter(e => e.pid === pid && e.tid === tid && e.ph === 'X'),
        tasks = mine.filter(e => /RunTask$/.test(e.name)).sort((a, b) => b.dur - a.dur),
        top = tasks[0];
      let why = '';
      if (top) {
        const sum = {};
        for (const e of mine)
          if (
            e !== top &&
            e.ts >= top.ts &&
            e.ts + e.dur <= top.ts + top.dur &&
            /^(FunctionCall|EventDispatch|UpdateLayoutTree|Layout|Paint|PrePaint|Layerize|Commit|TimerFire|FireAnimationFrame|EvaluateScript|MajorGC|MinorGC|ParseHTML|HitTest|Decode Image|v8.compile)$/.test(
              e.name,
            )
          )
            sum[e.name] = (sum[e.name] || 0) + e.dur / 1000;
        why = Object.entries(sum)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, v]) => `${k} ${v.toFixed(0)}`)
          .join(', ');
      }
      const ev = await p.evaluate(() => M.events);
      // From the finger to the frame that shows what it did: the wait before the event, then its commit, the tiles it needs and the drawing. (The browser's own number
      // for this is wrong without a screen: when nothing moves afterwards it counts until the next frame anybody draws, up to two seconds later.)
      const after = (l, ts) => l.find(x => x >= ts),
        of = n =>
          t
            .filter(e => e.name === n && e.ph === 'X' && (e.pid === pid || /^Display/.test(n)))
            .map(e => e.ts)
            .sort((a, b) => a - b),
        commits = of('Commit'),
        active = of('LayerTreeHostImpl::ActivateSyncTree'),
        draws = of('Display::DrawAndSwap'),
        touched = t
          .filter(
            e =>
              e.pid === pid &&
              /^(ScheduleStyleRecalculation|InvalidateLayout|StyleRecalcInvalidationTracking|LayoutInvalidationTracking|ScheduleStyleInvalidationTracking)$/.test(
                e.name,
              ),
          )
          .map(e => e.ts),
        seen = [];
      for (const e of mine) {
        const type = e.name === 'EventDispatch' && e.args?.data?.type;
        if (type !== 'pointerdown' && type !== 'click') continue;
        const c = after(commits, e.ts),
          end = e.ts + e.dur;
        if (
          !c ||
          c - end - tasks.reduce((s, x) => s + Math.max(0, Math.min(c, x.ts + x.dur) - Math.max(end, x.ts)), 0) > 45e3
        )
          continue;
        /* the page rested in between: that frame was about something else */ if (
          type === 'click' &&
          !touched.some(x => x >= e.ts && x <= Math.max(end, c))
        )
          continue;
        /* done when the finger landed: this click changed nothing, and the next frame is not its answer */ const d =
          after(draws, after(active, c) ?? Infinity);
        if (d) seen.push((d - e.ts) / 1000 + Math.max(0, ...ev.filter(x => x[0] === type).map(x => x[2])));
      }
      return {
        worst: top ? top.dur / 1000 : 0,
        late: tasks.filter(e => e.dur > 16000).length,
        why,
        tap: seen.length ? Math.max(...seen) : NaN,
        /* no frame found: that fails, it isn't fast */ hand: Math.max(0, ...ev.map(e => e[3])),
      };
    };
    const best = async (name, p, fn, { tap = true, frame = BUDGET.frame, before } = {}) => {
      let w = null,
        t = null;
      for (let i = 0; i < RUNS; i++) {
        await before?.(i);
        const r = await watch(p, () => fn(i));
        if (!w || r.worst < w.worst) w = r;
        if (!t || !(t.tap <= r.tap)) t = r;
      }
      row(
        name + ', most work in a frame',
        w.worst,
        'ms',
        frame,
        `${w.late} over 16 ms${w.worst > (frame ?? 16) ? `: ${w.why}` : ''}`,
      );
      if (tap) row(name + ', from finger to picture', t.tap, 'ms', BUDGET.tap);
    };
    const board = p =>
        p.evaluate(() => {
          const c = document.querySelector('#cells'),
            r = c.getBoundingClientRect();
          return {
            x: r.x,
            y: r.y,
            w: r.width,
            n: Math.round(Math.sqrt(c.querySelectorAll('[data-i],.c').length)),
            name: document.querySelector('#name')?.textContent || '',
          };
        }),
      spot = (g, i) => [g.x + (((i % g.n) + 0.5) * g.w) / g.n, g.y + ((((i / g.n) | 0) + 0.5) * g.w) / g.n];
    const playing = p =>
      p
        .waitForFunction(
          () => {
            const e = document.querySelector('#play');
            return e && !e.hidden && !e.inert && document.querySelectorAll('#cells [data-i],#cells .c').length > 8;
          },
          null,
          { timeout: 12000 },
        )
        .then(() => wait(700))
        .then(
          () => true,
          () => false,
        );
    const center = (p, q) =>
      p.evaluate(q => {
        const e = [...document.querySelectorAll(q)].find(
          e => e.getBoundingClientRect().width && !e.closest('[hidden],[inert]'),
        );
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + Math.min(r.height / 2, 300)];
      }, q);
    const press = async (p, f, q) => {
      const at = await center(p, q);
      if (!at) return false;
      await tapAt(f, ...at);
      return true;
    };
    const homeAt = (p, k) =>
      p
        .evaluate(k => {
          const g = document.querySelector('#pager'),
            e = g.querySelectorAll('.poster')[k];
          g.scrollTo({
            left: g.scrollWidth > g.clientWidth + 5 ? e.offsetLeft : 0,
            top: g.scrollWidth > g.clientWidth + 5 ? 0 : e.offsetTop,
            behavior: 'instant',
          });
        }, k)
        .then(() => wait(500));

    if (ONLY.includes('play')) {
      console.log(`\nMoving around (${CPU}x slower processor, best of ${RUNS})`);
      const c = await context(150),
        p = await c.newPage(),
        errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.goto(url);
      if (!(await usable(p))) throw new Error('the home screen never came');
      await wait(5000); // the other modules are fetched when idle
      const d = await slow(c, p, null),
        f = finger(d),
        sideways = await p.evaluate(() => {
          const g = document.querySelector('#pager');
          return g.scrollWidth > g.clientWidth + 5;
        });
      await best(
        'swiping the posters',
        p,
        async i => {
          for (let k = 0; k < 3; k++) {
            const back = k > 1;
            await (sideways
              ? drag(f, back ? [60, 400] : [330, 400], back ? [330, 400] : [60, 400])
              : drag(f, back ? [195, 250] : [195, 620], back ? [195, 620] : [195, 250]));
            await wait(450);
          }
        },
        { tap: false, before: () => homeAt(p, 0) },
      );
      await best(
        'a tab at the bottom',
        p,
        async i => {
          await press(p, f, `#index button:nth-child(${i % 2 ? 2 : 4})`);
          await wait(500);
        },
        { frame: 32 },
      );
      await homeAt(p, 0);
      const w = await watch(p, async () => {
        await press(p, f, '.poster.on, .poster');
        await playing(p);
      });
      row('opening a level, most work at once', w.worst, 'ms', BUDGET.longTask, w.why);
      if (!(await playing(p))) miss('a level', 'did not open from the first poster');
      else {
        const g = await board(p),
          lv = levels.find(l => l.n === g.n && `${levels.indexOf(l) + 1}` === g.name.replace(/\D/g, '')) || null;
        row('its size', `${g.n}x${g.n}`, '');
        await best('crossing off, one tap', p, async i => {
          await tapAt(f, ...spot(g, g.n * (g.n - 1) + i));
          await wait(450);
        });
        await best('crossing off, a line', p, async i => {
          await drag(f, spot(g, i * g.n), spot(g, i * g.n + g.n - 1), 24);
          await wait(300);
        });
        if (await center(p, '#undo'))
          await best('undo', p, async () => {
            await press(p, f, '#undo');
            await wait(350);
          });
        if (lv && (await press(p, f, '#mode [data-m="pepper"]'))) {
          await wait(500);
          await best('placing Pepper', p, async i => {
            await tapAt(f, ...spot(g, i * g.n + +lv.s[i]));
            await wait(700);
          });
        } else miss('placing Pepper', lv ? 'no Pepper button' : `can't tell which level “${g.name}” is`);
        if (await center(p, '#hint')) {
          const h = await watch(p, async () => {
            await press(p, f, '#hint');
            await wait(900);
          });
          row('a hint, most work at once', h.worst, 'ms', BUDGET.longTask, h.why);
        }
      }
      for (const e of new Set(errs)) miss('no errors', e);
      await c.close();
    }

    /* ---------- ten minutes of it ---------- */
    if (ONLY.includes('soak')) {
      console.log(`\nMemory over ${ROUNDS} rounds of a board, and a pack every other round`);
      const c = await context(0),
        p = await c.newPage(),
        errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await c.addInitScript(() => {
        try {
          const s = JSON.parse(localStorage.pepperdoku1);
          if (!s.soak) {
            s.soak = 1;
            s.jar = { on: true, was: 9000, days: {}, ...(s.jar?.on ? s.jar : {}) };
            s.jar.was = 9000;
            s.packs = { log: '', keys: '', ...s.packs, seed: '0123456789abcdef', free: 0 };
            localStorage.pepperdoku1 = JSON.stringify(s);
          }
        } catch {}
      });
      await p.goto(url);
      await usable(p);
      await wait(3000);
      const d = await c.newCDPSession(p),
        f = finger(d);
      await d.send('Performance.enable');
      await d.send('HeapProfiler.enable');
      const size = async () => {
        await d.send('HeapProfiler.collectGarbage');
        await wait(200);
        await d.send('HeapProfiler.collectGarbage');
        const m = Object.fromEntries((await d.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
        return { heap: m.JSHeapUsedSize / 1024, nodes: m.Nodes, listeners: m.JSEventListeners, frames: m.Frames };
      };
      const goHome = async () => {
        for (let i = 0; i < 6; i++) {
          if (
            await p.evaluate(() => {
              const h = document.querySelector('#home');
              return !h.hidden && !h.inert && document.querySelector('#sheet').hidden;
            })
          )
            break;
          const done = await p.evaluate(() => {
            const v = e => e && e.getBoundingClientRect().width && !e.closest('[hidden],[inert]'),
              s = document.querySelector('#sheet');
            if (!s.hidden) {
              const l = [...s.querySelectorAll('#panel button')];
              (l.find(x => /^home/i.test(x.textContent.trim())) || s.querySelector('.out')).click();
              return 1;
            }
            const b =
              [...document.querySelectorAll('.scr:not([hidden]):not([inert]) .corner')].find(v) ||
              (v(document.querySelector('#pause')) ? document.querySelector('#pause') : null) ||
              [...document.querySelectorAll('.scr:not([hidden]):not([inert]) .acts button')].find(x =>
                /home|not now/i.test(x.textContent),
              );
            b?.click();
            return !!b;
          });
          if (!done) break;
          await wait(420);
        }
        await homeAt(p, 0);
      };
      let packs = 0,
        boards = 0,
        base = null,
        noPack = '';
      for (let r = 0; r < ROUNDS; r++) {
        await goHome();
        await press(p, f, '.poster.on, .poster');
        if (!(await playing(p))) {
          miss('a board', `did not open in round ${r + 1}`);
          if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
          break;
        }
        const g = await board(p),
          n = +g.name.replace(/\D/g, ''),
          lv = levels[n - 1];
        for (let k = 0; k < 6; k++) await tapAt(f, ...spot(g, k));
        await drag(f, spot(g, g.n * (g.n - 1)), spot(g, g.n * g.n - 1), 8);
        if (lv && lv.n === g.n) {
          await press(p, f, '#undo');
          await press(p, f, '#mode [data-m="pepper"]');
          await wait(350);
          for (let y = 0; y < g.n; y++) {
            await tapAt(f, ...spot(g, y * g.n + +lv.s[y]));
            await wait(130);
          }
          await p
            .waitForFunction(
              () => {
                const e = document.querySelector('#end');
                return e && !e.hidden && !e.inert;
              },
              null,
              { timeout: 7000 },
            )
            .then(
              () => boards++,
              () => {},
            );
        }
        await wait(500);
        if (r % 2 && !noPack) {
          await goHome();
          await homeAt(p, 3);
          await press(p, f, '.poster.on');
          await p
            .waitForFunction(
              () => {
                const e = document.querySelector('#packs');
                return e && !e.hidden && !e.inert;
              },
              null,
              { timeout: 5000 },
            )
            .catch(() => {
              noPack = 'the shop did not open';
            });
          await wait(400);
          if (!noPack) {
            await p.evaluate(() => document.querySelector('.pick [data-p]')?.click());
            await wait(400);
            await p.evaluate(() =>
              [...document.querySelectorAll('#packs .acts button')]
                .find(x => !x.hasAttribute('aria-disabled'))
                ?.click(),
            );
            await wait(1500);
            const h = p.frames().find(x => x !== p.mainFrame());
            if (!h) noPack = 'no pack to open';
            else {
              await h
                .evaluate(() => {
                  parent.postMessage({ pack: 'opened' }, location.origin);
                })
                .catch(() => {});
              await wait(900);
              packs++;
            }
          }
        }
        if (r === Math.floor(ROUNDS / 4)) {
          await goHome();
          await wait(1500);
          base = { r, ...(await size()) };
        }
      }
      await goHome();
      await wait(1500);
      const end = await size(),
        n = ROUNDS - 1 - (base?.r ?? 0);
      row('boards solved', boards, '');
      row('packs opened', packs, '');
      if (noPack) miss('packs', noPack);
      if (base) {
        row('memory at the end', end.heap / 1024, 'MB');
        row('memory that stays, each round', Math.max(0, (end.heap - base.heap) / n), 'KB', BUDGET.leak);
        row('elements that stay, each round', Math.max(0, (end.nodes - base.nodes) / n), '', BUDGET.nodes);
        row('listeners that stay, each round', Math.max(0, (end.listeners - base.listeners) / n), '', BUDGET.listeners);
        if (end.frames > base.frames) miss('openings', `${end.frames - base.frames} frames were left behind`);
      }
      for (const e of new Set(errs)) miss('no errors', e);
      await c.close();
    }
  } catch (e) {
    if (e.message !== 'stop') miss('the test itself', e.stack);
  }
  await b.close();
  await s?.stop();
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\n${bad ? `${bad} over budget or missing` : 'Fast enough everywhere'}`);
  process.exit(bad ? 1 : 0);
})();
