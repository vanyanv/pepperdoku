// Nothing gets lost for the sake of speed: moves saved when idle, quick second taps, the pressed look, and the quiet downloads.
// node quick.cjs [built site folder]. Without a folder the downloads are left out. Browser: Chrome.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  { serve, save, boot } = require('../lib/serve.cjs'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
let fails = 0;
const ok = (n, c, more = '') => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : more);
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(+process.env.PORT || 8146),
    b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const phone = async (o, setup) => {
    const c = await b.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(s => {
      localStorage.pepperdoku1 ||= s;
    }, save(o));
    if (setup) await p.addInitScript(setup);
    await p.goto(web.url);
    await wait(500);
    await p.evaluate(boot);
    await wait(900);
    return { c, p };
  };
  try {
    /* ---------- saving ---------- */
    const many = n => ({
      lvl: n,
      stars: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 3])),
      best: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 61234 + i])),
    });
    let { c, p } = await phone(many(14900));
    await p.evaluate(() => {
      window.disk = () => JSON.parse(localStorage.pepperdoku1);
      window.slot = () => disk().cur[E.G.slot];
      window.same = () => {
        const d = localStorage.pepperdoku1;
        return d === JSON.stringify(E.S) || JSON.stringify(JSON.parse(d)) === JSON.stringify(E.S);
      };
      window.free = k => {
        const n = E.G.n,
          s = E.G.s,
          l = [];
        for (let i = 0; i < n * n; i++) if (parseInt(s[(i / n) | 0], 36) !== i % n && !E.G.st[i]) l.push(i);
        return l[k];
      };
    });
    const on = await p.evaluate(async () => {
      E.play(9000);
      await new Promise(r => setTimeout(r, 900));
      E.cross(free(0));
      const at = performance.now(),
        before = slot()?.st;
      while (performance.now() - at < 3000) {
        await new Promise(r => setTimeout(r, 20));
        if (slot()?.st !== before) break;
      }
      return [Math.round(performance.now() - at), same()];
    });
    ok(`a move is on the disk ${on[0]} ms later, without being asked`, on[0] < 1500 && on[1], on);
    const flood = await p.evaluate(async () => {
      const at = performance.now();
      let first = 0,
        was = localStorage.pepperdoku1;
      for (let k = 0; k < 40; k++) {
        const i = free(k % 5);
        E.cross(i);
        E.undo();
        E.cross(i);
        E.undo();
        await new Promise(r => setTimeout(r, 80));
        if (!first && localStorage.pepperdoku1 !== was) first = performance.now() - at;
      }
      return first;
    });
    ok(
      `somebody who never stops tapping is saved too, after ${Math.round(flood)} ms`,
      flood > 0 && flood < 2800,
      flood,
    );
    for (const [name, how] of [
      ['the page goes away', () => dispatchEvent(new Event('pagehide'))],
      [
        'the page is hidden',
        () => {
          Object.defineProperty(document, 'hidden', { get: () => window.HID ?? true, configurable: true });
          window.HID = true;
          document.dispatchEvent(new Event('visibilitychange'));
          window.HID = false;
        },
      ],
    ])
      ok(
        `${name}: the last move is written at once`,
        await p.evaluate(async f => {
          const i = free(1);
          E.cross(i);
          const n = E.G.n;
          (0, eval)(`(${f})()`);
          return E.G.st[i] === 1 && same() && JSON.stringify(slot().st).includes('1');
        }, how.toString()),
      );
    await p.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      ui.closeSheet?.();
    });
    await wait(700);
    ok(
      'a slip is written at once',
      await p.evaluate(() => {
        const i = free(3),
          t = E.G.treats;
        E.guess(i, true);
        return E.G.treats === t - 1 && slot().treats === t - 1 && same();
      }),
    );
    const won = await p.evaluate(async () => {
      E.quit();
      const i = E.S.lvl;
      await E.play(i);
      await new Promise(r => setTimeout(r, 900));
      const n = E.G.n,
        s = E.G.s;
      for (let y = 0; y < n; y++) {
        E.guess(y * n + parseInt(s[y], 36), true);
        if (y < n - 1) await new Promise(r => setTimeout(r, 60));
      }
      const d = disk();
      return [d.lvl === i + 1, d.stars[i] === 3, d.best[i] > 0, same()];
    });
    ok('a win is written at once, the same as a full save', won.every(Boolean), won);
    const again = await p.evaluate(async () => {
      E.quit();
      await E.play(77);
      await new Promise(r => setTimeout(r, 900));
      const n = E.G.n,
        s = E.G.s;
      for (let y = 0; y < n; y++) {
        E.guess(y * n + parseInt(s[y], 36), true);
        await new Promise(r => setTimeout(r, 60));
      }
      return [disk().best[77] === E.S.best[77], E.S.best[77] < 61234, same()];
    });
    ok('an old level with a new best time too', again.every(Boolean), again);
    const cost = await p.evaluate(async () => {
      E.quit();
      await E.play(9001);
      await new Promise(r => setTimeout(r, 1500));
      const t = f => {
        const l = [];
        for (let k = 0; k < 9; k++) {
          E.cross(free(0));
          const a = performance.now();
          f();
          l.push(performance.now() - a);
        }
        return l.sort((a, b) => a - b)[4];
      };
      return [t(() => dispatchEvent(new Event('pagehide'))), t(() => E.saveNow())];
    });
    console.log(
      `     saving 15,000 levels takes ${cost[0].toFixed(1)} ms after a move, ${cost[1].toFixed(1)} ms in full`,
    );
    ok('and stays small', cost[0] < 8, cost);
    ok(`no errors ${p.errs}`, !p.errs.length);
    await c.close();

    /* ---------- taps ---------- */
    ({ c, p } = await phone({ lvl: 60 }));
    const at = q =>
        p.evaluate(q => {
          const e = [...document.querySelectorAll(q)].find(
            e => e.getBoundingClientRect().width && !e.closest('[hidden],[inert]'),
          );
          if (!e) return null;
          const r = e.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }, q),
      id = () => p.evaluate(() => ui.cur.id),
      tap = async a => p.touchscreen.tap(...a);
    const tab = n => at(`#index button:nth-child(${n})`),
      tabs = await p.evaluate(() => document.querySelectorAll('#index button').length);
    ok(`${tabs} tabs`, tabs > 1);
    {
      const cd = await c.newCDPSession(p),
        names = await p.evaluate(() =>
          [...document.querySelectorAll('button')]
            .filter(e => {
              const r = e.getBoundingClientRect();
              return (
                r.width &&
                r.top >= 0 &&
                r.bottom <= innerHeight &&
                r.left >= 0 &&
                r.right <= innerWidth &&
                !e.closest('[hidden],[inert]')
              );
            })
            .map(e => {
              const r = e.getBoundingClientRect();
              return [e.textContent.trim().slice(0, 20), r.x + r.width / 2, r.y + r.height / 2];
            }),
        ),
        bad = [];
      for (const [n, x, y] of names) {
        await cd.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await wait(70);
        if (!(await p.evaluate(() => !!document.querySelector('.down')))) bad.push(n);
        await cd.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await wait(30);
      }
      ok(`every button on the first screen looks pressed (${names.length})`, names.length && !bad.length, bad);
    }
    const go1 = async k => {
      await tap(await tab(5));
      await wait(900);
      await tap(await at('.poster.on'));
      await wait(k);
      const back = await p.evaluate(() => {
        const s = document.querySelector('.scr:not([hidden]):not(#home)'),
          e = s?.querySelector('.corner');
        if (!e) return null;
        const r = { x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2 };
        return [r.x, r.y];
      });
      const there = await id();
      if (back) await tap(back);
      await wait(900);
      return [there, await id(), !!back];
    };
    for (const k of [40, 120, 220]) {
      const r = await go1(k);
      ok(`back again ${k} ms after opening a screen works: ${r}`, r[2] && r[0] !== 'home' && r[1] === 'home', r);
    }
    {
      const x = await tab(1),
        y = await tab(3);
      await tap(x);
      await wait(900);
      await tap(y);
      await wait(60);
      await tap(x);
      await wait(1200);
      ok(
        'two tabs, one right after the other: the last one counts',
        await p.evaluate(
          () => document.querySelector('#index [aria-current="page"]') === document.querySelector('#index button'),
        ),
      );
    }
    {
      await tap(await at('#more'));
      await wait(60);
      const s = await at('#panel [data-a=levels]');
      await tap(s);
      await wait(1200);
      ok(
        'a tap in a sheet that is still sliding in is not lost',
        await p.evaluate(() => ui.cur.id !== 'home' || document.querySelector('#sheet').hidden),
      );
    }
    ok(`no errors ${p.errs}`, !p.errs.length);
    await c.close();

    /* ---------- downloads ---------- */
    const D = process.argv[2];
    if (D)
      for (const thrifty of [false, true]) {
        const TYPE = {
          html: 'text/html',
          js: 'text/javascript',
          css: 'text/css',
          json: 'application/json',
          webp: 'image/webp',
          woff2: 'font/woff2',
        };
        let log = [];
        const t0 = Date.now(),
          s = http.createServer((q, r) => {
            let f = decodeURIComponent(q.url.split('?')[0]);
            if (f.endsWith('/')) f += 'index.html';
            const file = path.join(D, path.normalize(f));
            if (!fs.existsSync(file)) {
              r.writeHead(404);
              return r.end();
            }
            const d = fs.readFileSync(file);
            log.push([Date.now() - t0, f, d.length]);
            r.writeHead(200, {
              'Content-Type': TYPE[file.split('.').pop()] || 'application/octet-stream',
              'Cache-Control': 'max-age=31536000',
            });
            r.end(d);
          });
        await new Promise(f => s.listen(0, '127.0.0.1', f));
        const kb = l => Math.round(l.reduce((n, x) => n + x[2], 0) / 1024);
        const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
          p = await c.newPage();
        await p.addInitScript(
          ([s, t]) => {
            localStorage.pepperdoku1 ||= s;
            if (t) Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } });
          },
          [save({ lvl: 60 }), thrifty],
        );
        await p.goto(`http://localhost:${s.address().port}/`);
        await wait(thrifty ? 20000 : 11000);
        if (thrifty) {
          ok(
            `somebody who saves data: nothing in the background (${kb(log)} KB in all)`,
            !(await p.evaluate(() => navigator.serviceWorker.getRegistrations().then(l => l.length))),
          );
        } else {
          const a = log.length;
          await p.locator('.poster.on').first().tap();
          await wait(600);
          const k = log.length;
          await wait(9000);
          const during = log.slice(k);
          ok(
            `nothing is fetched while a board is up (${a} files before)`,
            during.length <= 1,
            during.map(x => x[1]),
          );
          await p.reload();
          await wait(38000);
          ok(`everything after the first visit: ${kb(log)} KB`, kb(log) < 3600, kb(log));
        }
        await c.close();
        s.close();
      }
  } catch (e) {
    fails++;
    console.log('FAIL', e.message.split('\n')[0]);
  }
  await b.close();
  web.close();
  console.log(fails ? `quick FAILS ${fails}` : 'quick all passed');
  process.exit(fails ? 1 : 0);
})();
