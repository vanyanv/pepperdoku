// A script that is missing or stuck, as in the minute after a release: the game has to start by itself, load itself again at most once, and lose nothing.
// Usage: node tests/browser/start.cjs [folder of the built site]   Without a folder it builds the game as it is now (GAME=dir for another).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { execFileSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const ROOT = path.join(__dirname, '../..'),
  T = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-start-')),
  wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (pass, name, extra = '') => {
  if (!pass) bad++;
  console.log(`${pass ? '  ok  ' : ' FAIL '} ${name}${extra ? `  (${extra})` : ''}`);
};
const build = (out, env = {}) => {
  execFileSync(process.execPath, [path.join(ROOT, 'site/build.mjs')], {
    env: { ...process.env, SITE_URL: '', APP: '', SUPPORT_EMAIL: '', ...env, OUT: out },
    stdio: ['ignore', 'ignore', 'ignore'],
  });
  return out;
};
const SAVE = '{"lvl":4321,"seen":"99.0.0","age":{"ok":true,"under":0},"hints":4}',
  YEAR = 'public, max-age=31536000, immutable';
(async () => {
  const { serve } = await import('../../site/serve.mjs'),
    one = process.argv[2] || build(path.join(T, 'one')),
    two = build(path.join(T, 'two'), { RELEASE: 'next' }),
    conf = d => d + '.vercel.json';
  // rule(path, how often it was asked for, request): '404', 'kept' (a 404 the browser may remember for a year), 'stall', 'never', or nothing
  let rule = () => {},
    seen = {},
    pages = 0;
  const s = await serve({
    dir: one,
    conf: conf(one),
    api: async (q, r, p) => {
      if (p.startsWith('/api/')) {
        r.setHeader('Content-Type', 'application/json');
        r.end('{"ok":true,"rows":[],"me":null,"of":0}');
        return true;
      }
      if (p === '/' && q.headers['sec-fetch-dest'] === 'document') pages++;
      const n = (seen[p] = (seen[p] || 0) + 1),
        w = rule(p, n, q);
      if (!w) return false;
      if (w === 'never') {
        if (q.headers['sec-fetch-dest'] !== 'script') {
          r.setHeader('Cache-Control', 'no-store');
          return false;
        }
      } // as if the browser refused it: only a script asked for as a script fails
      if (w === 'stall') {
        await new Promise(f => q.on('close', f));
        return true;
      }
      if (w === 'kept') r.setHeader('Cache-Control', YEAR);
      else r.removeHeader('Cache-Control');
      r.writeHead(404);
      r.end('Not found');
      return true;
    },
  });
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });
  const open = async alone => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: alone ? 'block' : 'allow' }),
      p = await c.newPage();
    await c.addInitScript(v => {
      localStorage.pepperdoku1 ??= v;
    }, SAVE);
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => {
      if (/Content Security/.test(m.text())) p.errs.push(m.text());
    });
    return p;
  };
  const until = async (fn, ms) => {
      for (const t = Date.now(); Date.now() - t < ms; await wait(50))
        if (await fn().catch(() => false)) return Date.now() - t;
      return 0;
    },
    ready = p => () =>
      p.evaluate(() => document.querySelector('#app.ready') && /4,322/.test(document.querySelector('#home').innerText));
  const names = fs.readdirSync(path.join(one, 'a')),
    file = n => '/a/' + names.find(f => f.startsWith(n + '-') && f.endsWith('.js')),
    page = fs.readFileSync(path.join(one, 'index.html'), 'utf8'),
    deep = /a\/chunk-\w+\.js/.exec(page)[0].replace(/^/, '/');
  const start = async (name, r, { ms = 9000, reloads = 0, alone } = {}) => {
    rule = r;
    seen = {};
    pages = 0;
    const p = await open(alone),
      t = Date.now();
    await p.goto(s.url, { waitUntil: 'commit' });
    const up = await until(ready(p), ms + 6000),
      took = Date.now() - t;
    await wait(1500);
    ok(
      up && took < ms && pages - 1 <= reloads && !p.errs.length,
      name,
      `${up ? (took / 1000).toFixed(1) + ' s' : 'never started'}, ${pages - 1} reload(s)${p.errs.length ? ' ' + p.errs[0] : ''}`,
    );
    const o = await p.evaluate(() => JSON.parse(localStorage.pepperdoku1));
    if (o.lvl !== 4321 || o.hints !== 4) ok(false, 'the save is the same', JSON.stringify([o.lvl, o.hints]));
    return p;
  };
  const gone = async p => p.context().close();
  try {
    console.log('A first visit');
    await gone(await start('nothing wrong', () => {}, { ms: 5000 }));
    for (const [n, f] of [
      ['main.js', file('main')],
      ['a script that main.js imports', deep],
      ['audio.js', file('game-sounds')],
    ]) {
      await gone(await start(`${n} is missing once`, (p, k) => p === f && k < 2 && '404'));
      await gone(
        await start(
          `${n} is missing for a few seconds, and remembered as missing`,
          (p, k) => p === f && k < 5 && 'kept',
        ),
      );
      await gone(await start(`${n} is stuck once`, (p, k) => p === f && k < 2 && 'stall', { ms: 11000, reloads: 1 }));
    }
    await gone(
      await start('a browser that never asks again for a failed script', p => p === deep && pages < 2 && 'never', {
        reloads: 1,
      }),
    );
    {
      const p = await start('boot.js is missing once', (p, k) => p === file('boot') && k < 2 && '404');
      ok(
        await until(() => p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => !!r?.active)), 9000),
        'and offline play still gets ready',
      );
      await gone(p);
    }
    {
      s.use(two, conf(two));
      const old = fs.readFileSync(path.join(one, 'index.html'));
      let first = true;
      rule = () => {};
      const p = await open(),
        main = file('main'); // an old page whose scripts are gone, with the new page behind it
      await p.route(s.url, r => {
        if (first && r.request().isNavigationRequest()) {
          first = false;
          return r.fulfill({ status: 200, contentType: 'text/html', body: old });
        }
        return r.continue();
      });
      pages = 0;
      rule = (q, k) => first === false && pages < 1 && q === main && '404';
      await p.goto(s.url);
      ok(await until(ready(p), 9000), 'an old page whose script is gone becomes the new one');
      await gone(p);
      s.use(one, conf(one));
    }

    console.log('It never comes');
    {
      rule = p => p === file('main') && 'kept';
      pages = 0;
      const p = await open();
      await p.goto(s.url);
      await wait(14000);
      ok(pages <= 2, 'at most one reload', `${pages - 1}`);
      ok(await p.locator('button', { hasText: 'did not load' }).isVisible(), 'the page says so and offers another try');
      ok(await p.evaluate(v => localStorage.pepperdoku1 === v, SAVE), 'the save was not touched');
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
      rule = () => {};
      await p.locator('button', { hasText: 'did not load' }).click();
      ok(await until(ready(p), 5000), 'and that works once the file is there');
      await wait(1300);
      ok(await p.evaluate(() => !sessionStorage.getItem('pd-again')), 'the mark is gone after a good start');
      await gone(p);
    }

    console.log('Later scripts');
    const calm = '#pager .poster';
    for (const [n, r] of [
      ['missing once', k => k < 2 && '404'],
      ['remembered as missing', k => k < 3 && 'kept'],
    ]) {
      const f = file('board-view');
      const p = await start(`starts, play.js is ${n}`, (q, k) => q === f && r(k));
      await p.click(calm);
      ok(
        (await until(
          () => p.evaluate(() => !document.querySelector('#play').hidden && !!document.querySelector('#board')),
          9000,
        )) && pages === 1,
        'and the board opens without a reload',
        `${pages - 1}`,
      );
      await gone(p);
    }
    {
      const f = file('menu'),
        p = await start('starts, menus.js fails for good in this browser', q => q === f && 'never', { alone: true });
      await p.click('#more');
      await wait(4000);
      ok(pages === 2, 'one reload', `${pages - 1}`);
      await until(ready(p), 5000);
      await p.click('#more');
      ok(await until(async () => /did not load/.test(await p.innerText('#toast')), 6000), 'the second time it says so');
      await wait(2000);
      ok(pages === 2, 'and does not load again', `${pages - 1}`);
      await gone(p);
    }

    console.log('A later visit, new version, offline worker of the old one');
    {
      const p = await start('the first visit', () => {});
      await p.evaluate(() => navigator.serviceWorker.ready);
      await until(
        () =>
          p.evaluate(
            async () =>
              (await navigator.serviceWorker.getRegistration()).active.state === 'activated' &&
              !!navigator.serviceWorker.controller,
          ),
        9000,
      );
      const f = '/' + /a\/boot-\w+\.js/.exec(page)[0];
      const changed = path.join(T, 'three');
      fs.cpSync(process.env.GAME || path.join(ROOT, 'game'), path.join(T, 'g'), { recursive: true });
      fs.appendFileSync(path.join(T, 'g/main.js'), '\nwindow.three = 1;');
      build(changed, { GAME: path.join(T, 'g') });
      s.use(changed, conf(changed));
      const main = '/' + /a\/main-\w+\.js/.exec(fs.readFileSync(path.join(changed, 'index.html'), 'utf8'))[0];
      seen = {};
      pages = 0;
      rule = (q, k) => q === main && k < 5 && 'kept';
      let loads = 0;
      p.on('framenavigated', f => {
        if (f === p.mainFrame()) loads++;
      });
      await p.reload();
      ok(
        (await until(() => p.evaluate(() => window.three === 1 && !!document.querySelector('#app.ready')), 12000)) &&
          loads <= 2,
        'the new version starts, its main.js missing for a few seconds',
        `${loads - 1} reload(s), asked ${seen[main]} times`,
      );
      rule = () => {};
      await until(
        () =>
          p.evaluate(async () => {
            const r = await navigator.serviceWorker.getRegistration(),
              k = await caches.keys();
            return !r.waiting && !r.installing && k.filter(x => /core/.test(x)).length === 1;
          }),
        15000,
      );
      await s.stop();
      await p.reload();
      ok(await until(ready(p), 5000), 'and opens offline');
      await s.start();
      ok(!p.errs.length, 'no errors', p.errs[0] || '');
      await gone(p);
    }
  } catch (e) {
    ok(false, 'the test itself stopped', e.stack);
  } finally {
    await b.close();
    await s.stop();
    fs.rmSync(T, { recursive: true, force: true });
  }
  console.log(bad ? `${bad} FAILED` : 'All passed');
  process.exit(bad ? 1 : 0);
})();
