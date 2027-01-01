// From the live version's offline worker to the new one: no stuck page, no half-old page, nothing kept twice.
// Usage: node tests/browser/upgrade.cjs [folder of the live build] [folder of the new build]
//   Without folders it builds both into a temporary place: LIVE (a git commit, 1.20.1 unless set) and the game as it is now (GAME=dir for another).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { execFileSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const ROOT = path.join(__dirname, '../..'),
  T = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-up-')),
  wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (pass, name, extra = '') => {
  if (!pass) bad++;
  console.log(`${pass ? '  ok  ' : ' FAIL '} ${name}${extra ? `  (${extra})` : ''}`);
};
const build = (site, out, env = {}) => {
  execFileSync(process.execPath, [path.join(site, 'build.mjs')], {
    env: { ...process.env, SITE_URL: '', APP: '', SUPPORT_EMAIL: 'help@example.com', GAME: '', ...env, OUT: out },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return out;
};
function live() {
  const at = path.join(T, 'live');
  fs.mkdirSync(at);
  execFileSync('tar', ['x', '-C', at], {
    input: execFileSync('git', ['-C', ROOT, 'archive', process.env.LIVE || '586e246', 'site', 'game', 'CHANGELOG.md'], {
      maxBuffer: 1e9,
    }),
  });
  fs.symlinkSync(path.join(ROOT, 'site/node_modules'), path.join(at, 'site/node_modules'));
  return build(path.join(at, 'site'), path.join(T, 'v1'));
}
(async () => {
  const { serve } = await import('../../site/serve.mjs'),
    one = process.argv[2] || live(),
    two = process.argv[3] || build(path.join(ROOT, 'site'), path.join(T, 'v2'), { GAME: process.env.GAME || '' }),
    three = build(path.join(ROOT, 'site'), path.join(T, 'v3'), {
      GAME: process.env.GAME || '',
      RELEASE: String(Date.now()),
    });
  const conf = d => d + '.vercel.json',
    all = d => fs.readdirSync(d, { recursive: true }).map(String),
    s = await serve({
      dir: one,
      conf: conf(one),
      api: (q, r, p) => {
        if (!p.startsWith('/api/')) return false;
        r.setHeader('Content-Type', 'application/json');
        r.end('{"ok":true,"rows":[],"me":null,"of":0}');
        return true;
      },
    });
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });
  const fresh = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await c.addInitScript(() => {
      localStorage.pepperdoku1 ??= '{"lvl":4321,"seen":"99.0.0","age":{"ok":true,"under":0}}';
    });
    return c;
  };
  const tab = async c => {
    const p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error' && !/api\//.test(m.location().url)) p.errs.push(m.text() + ' ' + m.location().url);
    });
    return p;
  };
  const active = p =>
    p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      for (let i = 0; i < 200 && (r.installing || r.active.state !== 'activated'); i++)
        await new Promise(f => setTimeout(f, 50));
      return !!r.active;
    });
  const caches_ = p =>
    p.evaluate(async () => {
      const o = {};
      for (const k of await caches.keys())
        o[k] = (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname);
      return o;
    });
  const version = p => p.getAttribute('script[data-v]', 'data-v'),
    whole = p =>
      p.evaluate(async () => {
        // everything the page has asked for is there
        await new Promise(f => setTimeout(f, 1200));
        await document.fonts.ready;
        return {
          pics: [...document.images]
            .filter(i => i.currentSrc && i.complete && !i.naturalWidth && i.loading !== 'lazy')
            .map(i => i.currentSrc),
          fonts: [...document.fonts].filter(f => f.status === 'error').length,
          style: getComputedStyle(document.body).backgroundColor,
          dead: !document.body.innerText.trim(),
        };
      });
  const well = async (p, name) => {
    const w = await whole(p);
    ok(
      !w.pics.length && !w.fonts && !w.dead && !p.errs.length,
      name,
      [...w.pics, ...p.errs, w.dead ? 'nothing on the page' : ''].filter(Boolean).slice(0, 3).join(' | '),
    );
  };
  const until = async (fn, ms = 12000) => {
    for (const t = Date.now(); Date.now() - t < ms; await wait(150)) if (await fn()) return true;
    return false;
  };
  try {
    const V = {};
    for (const [k, d] of [
      ['one', one],
      ['two', two],
      ['three', three],
    ])
      V[k] = /data-v="?(\w+)/.exec(fs.readFileSync(path.join(d, 'index.html'), 'utf8'))[1];
    const levels = dir => all(dir).find(n => /^a\/levels-\w+\/3\.json$/.test(n)),
      pack = levels(one),
      later = levels(two); // another file when levels have changed since the live version, and then the old one is of no use

    console.log('One tab, a good line');
    let c = await fresh(),
      p = await tab(c);
    await p.goto(s.url);
    await active(p);
    await p.reload();
    await p.evaluate(u => fetch(u).then(r => r.text()), pack);
    await wait(300);
    ok((await version(p)) === V.one, 'plays the live version, offline worker and all');
    s.use(two, conf(two));
    s.asked.length = s.missing.length = 0;
    await p.evaluate(() => {
      window.stayed = 1;
    });
    await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await until(async () => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting));
    ok(
      (await p.evaluate(() => window.stayed === 1)) &&
        (await version(p)) === V.one &&
        Object.keys(await caches_(p)).some(k => k.includes(V.one)),
      'the new version waits, the open game keeps its files',
    );
    const again = s.asked.filter(u => all(one).includes(u.slice(1)));
    ok(
      !again.some(u => /^\/a\//.test(u)),
      'nothing that stayed the same is downloaded again',
      again
        .filter(u => /^\/a\//.test(u))
        .slice(0, 4)
        .join(', '),
    );
    await p.reload();
    ok((await version(p)) === V.two, 'the next visit is the new version');
    await well(p, 'and complete');
    ok(
      await until(async () => {
        const k = Object.keys(await caches_(p));
        return !k.some(x => x.includes(V.one) || /album|levels/.test(x)) && k.length === 2;
      }),
      'the old stores are gone',
      Object.keys(await caches_(p)).join(', '),
    );
    ok(
      await p.evaluate(
        u => caches.open('pepperdoku-pics').then(async c => (await c.keys()).length > 0 && fetch(u).then(r => r.ok)),
        pack,
      ),
      'levels kept for offline play came along',
    );
    ok(
      await p.evaluate(() => document.querySelectorAll('script[data-v]').length === 1 && window.stayed === undefined),
      'one page, loaded once',
    );
    if (later !== pack) await p.evaluate(u => fetch(u).then(r => r.text()), later);
    /* some pictures come a little later, in the quiet: offline only once no more of them arrive */
    const stored = async () => (await caches_(p))['pepperdoku-pics'].length;
    for (let was = -1, now = await stored(), same = 0; same < 4; was = now, now = await stored()) {
      same = now === was ? same + 1 : 0;
      await wait(1000);
    }
    await s.stop();
    const cd = await c.newCDPSession(p);
    await cd.send('Network.enable');
    await cd.send('Network.clearBrowserCache');
    p.errs.length = 0;
    await p.reload();
    ok((await version(p)) === V.two, 'opens offline');
    p.errs = p.errs.filter(e => !/ERR_|Failed to fetch|503/.test(e));
    await well(p, 'and complete there too');
    ok(
      await p.evaluate(
        u =>
          fetch(u).then(
            r => r.ok,
            () => false,
          ),
        later,
      ),
      'with its later levels',
    );
    await s.start();

    console.log('And on to the version after');
    s.use(three, conf(three));
    s.asked.length = 0;
    const before = (await caches_(p))['pepperdoku-pics'].length;
    await p.reload();
    await until(async () => {
      const k = await caches_(p);
      return !Object.keys(k).some(x => x.includes(V.two));
    });
    const k3 = await caches_(p);
    ok(
      Object.keys(k3).length === 2 && k3['pepperdoku-pics'].length >= before,
      'takes over at once when the page is new already, and keeps its pictures',
      `${before} to ${k3['pepperdoku-pics'].length}`,
    );
    const twice = s.asked.filter(u => /^\/a\/.*(webp|jpg|mp4|json|woff2)$/.test(u));
    ok(!twice.length, 'no picture, level or letter is downloaded twice', twice.slice(0, 4).join(', '));
    await c.close();

    console.log('Pictures a game asks for after an update came out'); // it was open before, so it knows only the old addresses
    s.use(one, conf(one));
    c = await fresh();
    p = await tab(c);
    await p.goto(s.url);
    await active(p);
    await p.reload();
    const now = all(two);
    const olds = [
      ...new Set(
        [...all(one), ...now]
          .filter(n => /^a\/[\w-]+-[0-9a-f]{10}\/.*\.(webp|mp4|mp3|jpg|png)$/.test(n))
          .map(n => n.replace(/-[0-9a-f]{10}\//, '-0123456789/')),
      ),
    ].filter(n => now.some(m => m.replace(/-[0-9a-f]{10}\//, '-0123456789/') === n));
    s.use(two, conf(two));
    const lost = await p.evaluate(async l => {
      const no = [];
      for (const u of l) {
        const r = await fetch(u);
        if (!r.ok || !/^(image|video|audio)/.test(r.headers.get('content-type'))) no.push(u);
      }
      return no;
    }, olds);
    ok(
      olds.length > 0 && !lost.length,
      'every picture is still there under its old address',
      `${olds.length - lost.length} of ${olds.length}`,
    );
    ok(
      (await p.evaluate(
        u => fetch(u, { cache: 'reload' }).then(r => r.status),
        pack.replace(/-\w+\//, '-0123456789/'),
      )) === 404,
      'but levels never come from another version',
    );
    await c.close();

    console.log('Two tabs');
    s.use(one, conf(one));
    c = await fresh();
    p = await tab(c);
    await p.goto(s.url);
    await active(p);
    await p.reload();
    s.use(two, conf(two));
    const q = await tab(c);
    await q.goto(s.url);
    ok((await version(q)) === V.two, 'a new tab gets the new version');
    await until(async () => q.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting));
    await wait(800);
    await well(q, 'and is complete');
    ok(
      Object.keys(await caches_(p)).some(k => k.includes(V.one)),
      'the old tab keeps its files',
    );
    p.errs.length = 0;
    await s.stop();
    await p.reload().catch(() => {});
    ok((await version(p)) === V.one, 'and still works offline, as the old version');
    p.errs = p.errs.filter(e => !/ERR_|Failed to fetch/.test(e));
    await well(p, 'and complete');
    await s.start();
    await p.close();
    await q.reload();
    ok(
      await until(async () => !Object.keys(await caches_(q)).some(k => k.includes(V.one))),
      'with one tab left, the new version moves in',
    );
    await c.close();

    console.log('A slow line, and one that breaks off');
    s.use(one, conf(one));
    c = await fresh();
    p = await tab(c);
    await p.goto(s.url);
    await active(p);
    await p.reload();
    s.use(two, conf(two));
    s.stall = 4000;
    await p.reload();
    ok((await version(p)) === V.one, 'a page that comes too late is the old one, from the phone');
    await well(p, 'and complete');
    s.stall = 0;
    const gone = path.join(T, 'broken');
    fs.cpSync(two, gone, { recursive: true });
    for (const n of all(gone)) if (/^a\/anybody-/.test(n)) fs.rmSync(path.join(gone, n));
    s.use(gone, conf(two));
    await p.evaluate(async () => {
      try {
        await (await navigator.serviceWorker.getRegistration()).update();
      } catch {}
    });
    await wait(2500);
    ok(
      await p.evaluate(async () => {
        const r = await navigator.serviceWorker.getRegistration();
        return !r.waiting && r.active.state === 'activated';
      }),
      'an update that can’t finish changes nothing',
    );
    s.use(two, conf(two));
    await p.reload();
    await active(p);
    ok(
      (await version(p)) === V.two && (await until(async () => Object.keys(await caches_(p)).length === 2)),
      'and the next try works',
      Object.keys(await caches_(p)).join(', '),
    );
    await well(p, 'and complete');
    await c.close();

    console.log('Closed and opened again'); // as an installed app does it
    s.use(one, conf(one));
    c = await fresh();
    p = await tab(c);
    await p.goto(s.url);
    await active(p);
    await p.reload();
    s.use(two, conf(two));
    await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await until(async () => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting));
    await p.goto('about:blank');
    await p.close();
    await wait(1200);
    s.stall = 4000;
    p = await tab(c);
    await p.goto(s.url);
    ok((await version(p)) === V.two, 'the new version opens, even on a slow line');
    await well(p, 'and complete');
    s.stall = 0;
    await c.close();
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
