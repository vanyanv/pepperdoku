// Serves dist/ with the headers from vercel.json and plays it in headless Chrome: online, offline, with a slow server, and as the
// iPhone app's files. Usage: node check.mjs   (SHOTS=dir saves screenshots, DIST=dir checks another build, GAME=dir is what it was built from)
// How fast it is: tests/speed/speed.cjs. If everything fits: tests/browser/fit.cjs. From one version to the next: tests/browser/upgrade.cjs.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright',
);
const ROOT = fileURLToPath(new URL('.', import.meta.url)),
  DIST = process.env.DIST || join(ROOT, 'dist'),
  CONF = existsSync(DIST + '.vercel.json') ? DIST + '.vercel.json' : join(ROOT, 'vercel.json'),
  APP = join(ROOT, '.tmp-app');
const began = Date.now(),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  kb = n => `${(n / 1024).toFixed(0)} KB`;
let bad = 0;
const ok = (pass, name, extra = '') => {
  if (!pass) bad++;
  console.log(`${pass ? '  ok  ' : ' FAIL '} ${name}${extra ? `  (${extra})` : ''}`);
  return pass;
};
if (!existsSync(join(DIST, 'index.html'))) throw new Error('Run node build.mjs first');

let signs = [],
  guard = 'fine'; // what the sign-in sends, and how the bot check behaves
const json = (r, t) => {
  r.setHeader('Content-Type', 'application/json');
  r.end(t);
  return true;
};
const api = (q, r, path) => {
  // the real server has its own test
  if (path === '/api/board')
    return json(
      r,
      q.method === 'POST'
        ? '{"ok":true,"rows":[],"me":null,"of":0}'
        : '{"rows":[{"rank":1,"name":"Mochi","days":1,"total":61000,"helps":0,"levels":3,"points":90,"me":false}],"me":null,"of":1}',
    );
  if (path === '/api/account') {
    signs.push(q.headers);
    return json(r, '{"ok":true}');
  }
  if (/^\/149e9513-.*\/c\.js$/.test(path)) {
    if (guard === 'gone') {
      r.writeHead(502);
      r.end();
      return true;
    }
    r.setHeader('Content-Type', 'text/javascript');
    r.end(guard === 'silent' ? '' : 'window.V_C.push(async () => ({ b: 1, v: 1, e: "ticket" }))');
    return true;
  } // Vercel answers this address itself
};

/* ---------- playing ---------- */
const all = d => readdirSync(d, { recursive: true }).map(String),
  levels = JSON.parse(
    readFileSync(
      join(
        DIST,
        all(DIST).find(n => /^a\/levels-\w+\.json$/.test(n)),
      ),
      'utf8',
    ),
  ).journey;
const { VERSION: release } = await import(pathToFileURL(join(process.env.GAME || join(ROOT, '../game'), 'config.js')));
const gripes = [],
  phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
async function tab(ctx, name, save = { lvl: 3 }) {
  const p = await ctx.newPage();
  p.on('console', m => {
    const t = m.text(),
      u = m.location().url;
    if (p.offline && /ERR_|Failed to (load|fetch)/.test(t) && !/\.(js|html|woff2)$/.test(u)) return; // a picture never seen before, and the server that isn't told
    if (name.startsWith('link') && /Blocked call to navigator\.vibrate/.test(t)) return; // the friend sheet opens by itself there, before any tap
    if (guard === 'gone' && /\/c\.js|Error loading script/.test(t + u)) return; // the check is out of order on purpose
    if (m.type() === 'error' || /content.security|permissions.policy|violat/i.test(t))
      gripes.push(`${name}: ${t} ${u}`);
  });
  p.on('pageerror', e => gripes.push(`${name}: ${e.message}`));
  await p.addInitScript(
    ([save, release]) => {
      window.__came = location.pathname + location.hash; // the address it was opened with: the game tidies it away
      // counts what each worker sends back, so a silent main-thread fallback shows up
      try {
        localStorage.pepperdoku1 ??= JSON.stringify({ seen: release, age: { ok: true, under: 0 }, ...save });
      } catch {}
      const W = Worker;
      window.__w = {};
      window.Worker = class extends W {
        constructor(u, o) {
          super(u, o);
          const k = String(u)
              .split('/')
              .pop()
              .replace(/-[^-]*$/, ''), // without the hash
            c = (window.__w[k] ??= { sent: 0, failed: 0 });
          this.addEventListener('message', () => c.sent++);
          this.addEventListener('error', () => c.failed++);
        }
      };
      addEventListener('securitypolicyviolation', e =>
        console.error(`CSP blocked ${e.violatedDirective} ${e.blockedURI}`),
      );
    },
    [save, release],
  );
  return p;
}
const shot = async (p, n) => {
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, n + '.png') });
};
const yes = (p, fn, arg, timeout = 9000) =>
  p.waitForFunction(fn, arg, { timeout, polling: 100 }).then(
    () => true,
    () => false,
  );
const at = (p, id, ms) =>
  yes(
    p,
    id => {
      const e = document.querySelector('#' + id);
      return (
        e &&
        !e.hidden &&
        !e.inert &&
        !document.getAnimations().some(a => a.playState === 'running' && a.effect?.target === e)
      );
    },
    id,
    ms,
  );
const poster = async (p, k) => {
  await p.evaluate(k => {
    const g = document.querySelector('#pager'),
      e = g.querySelectorAll('.poster')[k],
      x = g.scrollWidth > g.clientWidth + 5;
    g.scrollTo({ left: x ? e.offsetLeft : 0, top: x ? 0 : e.offsetTop, behavior: 'instant' });
  }, k);
  await wait(400);
  await p
    .locator('.poster')
    .nth(k)
    .click({ position: { x: 150, y: 250 } });
};
const home = p =>
  yes(p, () => {
    const e = document.querySelector('.poster.on') || document.querySelector('.poster'),
      i = e?.querySelector('img');
    return e && e.innerText.trim() && i && i.complete && i.naturalWidth > 0;
  });
const back = async p => {
  for (let i = 0; i < 7; i++) {
    // the phone's back gesture, and Home where a board asks what to do
    const s = await p.evaluate(() => {
      const h = document.querySelector('#home'),
        q = document.querySelector('#sheet');
      if (!q.hidden) {
        const go = [...q.querySelectorAll('#panel button')].find(b =>
          /^(home|back to modes)/i.test(b.textContent.trim()),
        );
        go?.click();
        return go ? 'sheet' : 'back';
      }
      const ask = document.querySelector('#guard:not([hidden]):not([inert])');
      if (ask) {
        [...ask.querySelectorAll('.acts button')].pop().click();
        return 'guard';
      }
      return !h.hidden && !h.inert ? 'home' : 'back';
    });
    if (s === 'home') return;
    if (s === 'back') await p.goBack({ timeout: 3000 }).catch(() => {});
    await wait(500);
  }
};
const letters = p =>
  p.evaluate(async () => {
    const got = await document.fonts.load('900 40px Anybody').catch(() => []);
    return got.length === 1 && got[0].status === 'loaded';
  });
const playing = async p =>
  (await at(p, 'play')) && (await yes(p, () => document.querySelectorAll('#cells .c').length > 8));
async function solve(p) {
  const n = +(await p.textContent('#name')).replace(/\D/g, ''),
    lv = levels[n - 1];
  await wait(500);
  await p.click('#mode [data-m="pepper"]');
  await wait(200);
  for (let y = 0; y < lv.n; y++) {
    await p
      .locator('#cells .c')
      .nth(y * lv.n + +lv.s[y])
      .click({ force: true });
    await wait(120);
  }
  return at(p, 'end');
}
const menu = async (p, name) => {
  await p.click('#more');
  await wait(300);
  await p.locator('#panel button', { hasText: name }).first().click();
};
async function endless(p) {
  await p.locator('#index button').nth(2).click();
  await wait(900);
  await p.locator('.bd.endless').click();
  await at(p, 'endless');
  await p.locator('#endless .acts:not([inert]) .go').click();
  const on = await playing(p);
  return [on, await p.evaluate(() => window.__w['board-maker-worker'])];
}
const audioDone = p =>
  yes(p, () => window.__w['game-sounds']?.sent > 5 && !window.__w['game-sounds'].failed, null, 12000);
const stored = p =>
  p.evaluate(async () => {
    const o = {};
    for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).length;
    return o;
  });

/* ---------- shared links ---------- */
const lands = async (p, url, to) => {
  await p.goto(url);
  const there = await yes(p, () => location.pathname === '/' && document.querySelector('#app'));
  const came = await p.evaluate(() => window.__came);
  return (there && came === to) || (console.log(`        ${url} came to ${came}`), false);
};
const LINKS = [
  ['s/northern', '/#see=northern'],
  ['s/daily#2026-12-28.102', '/#see=daily.2026-12-28.102'],
  ['s/friend#abcde12345', '/#friend=abcde12345'],
];
/** Width and height of a jpg, from its frame header. */
const jpg = b => {
  for (let i = 2; i < b.length && b[i] === 255; i += 2 + b.readUInt16BE(i + 2))
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return `${b.readUInt16BE(i + 7)}x${b.readUInt16BE(i + 5)}`;
};
async function links(browser, s) {
  const {
      LIST,
      PRIZES,
      PRIZES_CAN_BE_WON: WINNABLE,
      isFamily: kin,
    } = await import(pathToFileURL(join(process.env.GAME || join(ROOT, '../game'), 'rules/piece-catalog.js'))),
    { FIXED } = await import('./share/texts.js'),
    hidden = [...LIST.filter(kin), ...(WINNABLE ? [] : PRIZES)],
    want = [...[...LIST, ...(WINNABLE ? PRIZES : [])].filter(c => !kin(c)).map(c => c.id), ...Object.keys(FIXED)];
  const base = /rel="canonical" href="([^"]+)"/.exec(readFileSync(join(DIST, 'index.html'), 'utf8'))?.[1] || '/',
    wrong = [],
    pics = new Set();
  let big = 0;
  for (const id of want) {
    // as a chat app reads them: no scripts, at the address people send
    const r = await fetch(s.url + 's/' + id),
      t = await r.text(),
      tag = k => new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)"`).exec(t)?.[1],
      pic = tag('og:image') || '',
      say = m => wrong.push(`${id}: ${m}`);
    if (
      r.status !== 200 ||
      !/text\/html/.test(r.headers.get('content-type')) ||
      r.headers.get('x-robots-tag') !== 'noindex, noimageindex'
    )
      say('not served as it should be');
    if (tag('og:url') !== `${base}s/${id}`) say('og:url is ' + tag('og:url'));
    for (const k of ['og:title', 'og:description', 'og:image:alt', 'og:type', 'og:site_name', 'theme-color'])
      if (!tag(k)) say('no ' + k);
    if (
      tag('twitter:card') !== 'summary_large_image' ||
      tag('twitter:image') !== pic ||
      !/<h1>.+<\/h1>[\s\S]*<a href="\/[^"]*">/.test(t) ||
      !t.includes(`data-id="${id}"`)
    )
      say('something is missing');
    if (!pic.startsWith(`${base}s/${id}.jpg?v=`)) {
      say('its picture is ' + pic);
      continue;
    }
    pics.add(pic);
    const f = await fetch(s.url + pic.slice(base.length)),
      b = Buffer.from(await f.arrayBuffer());
    big = Math.max(big, b.length);
    if (
      f.status !== 200 ||
      f.headers.get('content-type') !== 'image/jpeg' ||
      !/immutable/.test(f.headers.get('cache-control')) ||
      b.length > 300 * 1024 ||
      jpg(b) !== `${tag('og:image:width')}x${tag('og:image:height')}` ||
      jpg(b) !== '1200x630'
    )
      say(`its picture is ${b.length} bytes, ${jpg(b)}`);
  }
  ok(
    want.length > 200 && !wrong.length && pics.size === want.length,
    'every one has its own preview',
    wrong.slice(0, 5).join(' | ') || `${want.length} pages, the biggest picture ${kb(big)}`,
  );
  const made = readdirSync(join(DIST, 's')),
    told = made.flatMap(n => {
      const t = /\.(html|js)$/.test(n) ? readFileSync(join(DIST, 's', n), 'utf8') : '';
      return hidden
        .filter(c => n.startsWith(c.id + '.') || new RegExp(`[/"'\`]${c.id}[."'\`]`).test(t) || t.includes(c.name)) // the id as an address or a word of its own in code: "sun" also stands in sentences
        .map(c => `${n} tells of ${c.id}`);
    });
  ok(
    hidden.length > 5 && !told.length && made.length === want.length * 2 + 1,
    'and none tells a secret',
    told.join(', '),
  );
  ok(
    !/Disallow: \/s/.test(readFileSync(join(DIST, 'robots.txt'), 'utf8')) &&
      ![join(DIST, 'sitemap.xml')].filter(existsSync).some(f => /\/s\//.test(readFileSync(f, 'utf8'))),
    'chat apps may read them, search engines are not sent there',
  );
  for (const [from, to] of [
    ...LINKS,
    ['s/play', '/'],
    ['s/friend', '/'],
    ['s/daily#<b>"x', '/#see=daily'],
    ['s/nobody-knows', '/'],
    ['s/', '/'],
    ['s/a/b', '/'],
  ]) {
    const c = await browser.newContext({ ...phone, serviceWorkers: 'block' }),
      q = await tab(c, 'link ' + from);
    ok(await lands(q, s.url + from, to), `/${from} opens ${to}`);
    await c.close();
  }
  {
    const c = await browser.newContext({ ...phone, javaScriptEnabled: false }),
      q = await c.newPage();
    q.on('console', m => gripes.push('link without scripts: ' + m.text()));
    await q.goto(s.url + 's/witch');
    const a = q.locator('a');
    ok(
      (await a.isVisible()) &&
        (await a.getAttribute('href')) === '/#see=witch' &&
        (await q.locator('img').boundingBox()).width > 300,
      'without scripts there is the picture and a way in',
    );
    await shot(q, 'link');
    await c.close();
  }
}

/* ---------- the run ---------- */
const s = await serve({ dir: DIST, conf: CONF, api }),
  browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });
try {
  console.log('Online');
  const ctx = await browser.newContext(phone),
    p = await tab(ctx, 'online'),
    from = s.sent();
  await p.goto(s.url);
  ok(await home(p), 'the first poster shows, with Pepper');
  ok(await letters(p), 'the letters load from this site');
  await shot(p, 'home');
  await poster(p, 0);
  ok(await playing(p), 'a level starts');
  await shot(p, 'level');
  ok(await solve(p), 'and can be solved to its end');
  await wait(600);
  await shot(p, 'win');
  await back(p);
  const [on, gen] = await endless(p);
  ok(on && gen?.sent >= 1 && !gen.failed, 'an endless board comes from its worker');
  ok(await audioDone(p), 'the audio worker makes the sounds');
  await back(p);
  ok(
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      for (let i = 0; i < 160 && (r.active.state !== 'activated' || !navigator.serviceWorker.controller); i++)
        await new Promise(f => setTimeout(f, 50));
      return !!navigator.serviceWorker.controller;
    }),
    'the offline worker is in control without a reload',
  );
  console.log(`        downloaded by now: ${kb(s.sent() - from)}, kept ${JSON.stringify(await stored(p))}`);
  await poster(p, 5);
  ok(await at(p, 'email'), 'the friends poster leads to signing up');
  await back(p);
  {
    const c = await browser.newContext(phone),
      q = await tab(c, 'leaderboard');
    await q.goto(s.url + '#table');
    ok(
      await yes(q, () => /Mochi/.test(document.querySelector('#table')?.textContent || '')),
      'the leaderboard shows, opened by its address on this computer',
    );
    await shot(q, 'table');
    await c.close();
  }
  await poster(p, 3);
  const shop = ok(await at(p, 'packs'), 'the packs show');
  await shot(p, 'packs');
  await back(p);
  {
    // the sign-in email is asked for with a ticket from the bot check, and without one when the check is out of order
    for (const [g, name] of [
      ['fine', 'signing in shows that this is a browser'],
      ['gone', 'signing in works when the bot check cannot load'],
      ['silent', 'or never answers'],
    ]) {
      guard = g;
      signs = [];
      const c = await browser.newContext(phone),
        q = await tab(c, 'sign-in', { lvl: 3, age: null });
      await q.goto(s.url);
      await home(q);
      await wait(800);
      await menu(q, 'Sign up');
      await at(q, 'age');
      await q.selectOption('#age [data-m]', '0');
      await q.selectOption('#age [data-y]', '1990');
      await q.locator('#age .acts:not([inert]) .go').click();
      await wait(300);
      await q.locator('#panel .go').click();
      await at(q, 'email');
      await q.fill('#email input', 'nia@example.com');
      await q.locator('#email .acts:not([inert]) .go').click();
      const there = await at(q, 'code', 16000),
        mails = signs.filter(h => h['content-type']),
        h = mails[0] || {};
      ok(
        there &&
          mails.length >= 1 &&
          (g === 'fine'
            ? /ticket/.test(h['x-is-human']) && h['x-path'] === '/api/account' && h['x-method'] === 'POST'
            : !h['x-is-human']),
        name,
      );
      ok(
        await q.evaluate(() => /native/.test(String(fetch)) && /native/.test(String(XMLHttpRequest.prototype.send))),
        'and leaves the page alone',
      );
      await c.close();
    }
    guard = 'fine';
  }
  {
    // levels past 200 come in packs
    const c = await browser.newContext(phone),
      q = await tab(c, 'later levels', { lvl: 4321 });
    await q.goto(s.url);
    await home(q);
    await q.evaluate(() => navigator.serviceWorker.ready);
    await yes(q, () => navigator.serviceWorker.controller);
    await poster(q, 0);
    ok((await playing(q)) && /4,?322/.test(await q.textContent('#name')), 'level 4,322 starts');
    await wait(500);
    await c.setOffline(true);
    q.offline = true;
    await q.reload();
    await home(q);
    await poster(q, 0);
    ok(await playing(q), 'and starts again offline');
    await c.close();
  }

  console.log('Shared links');
  await links(browser, s);
  for (const [from, to] of LINKS) {
    const n = s.asked.length,
      q = await tab(ctx, 'link, kept');
    ok(
      (await lands(q, s.url + from, to)) && !s.asked.slice(n).some(u => u.startsWith('/s/')),
      `/${from} goes straight there on a phone that has the game`,
    );
    await q.close();
  }

  console.log('Offline (server stopped, the browser’s own memory emptied)');
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.clearBrowserCache');
  await s.stop();
  await ctx.setOffline(true);
  p.offline = true;
  await p.reload();
  ok(await home(p), 'the first poster shows');
  ok(await letters(p), 'in the right letters');
  await shot(p, 'offline-home');
  await poster(p, 0);
  ok((await playing(p)) && (await solve(p)), 'a level starts and can be solved');
  await back(p);
  for (const [from, to] of LINKS) {
    const q = await tab(ctx, 'link offline');
    q.offline = true;
    ok(await lands(q, s.url + from, to), `/${from} opens ${to}`);
    await q.close();
  }
  const [on2, gen2] = await endless(p);
  ok(on2 && gen2?.sent >= 1 && !gen2.failed, 'endless still comes from its worker');
  ok(await audioDone(p), 'the audio worker still runs');
  await back(p);
  if (shop) {
    // the grid first; the first pack on it is one a new player can pay for
    await poster(p, 3);
    await at(p, 'packs');
    await wait(500);
    await p.locator('.pick [data-p]').first().click();
    await wait(700);
    const can = (await p.locator('#packs .acts:not([inert]) button').first().getAttribute('aria-disabled')) == null;
    await shot(p, 'offline-pack');
    if (can) {
      await p.locator('#packs .acts:not([inert]) button').first().click();
      await wait(4000);
      const f = p.frames().find(x => x !== p.mainFrame());
      await shot(p, 'offline-open');
      ok(
        f && (await f.evaluate(() => !!document.querySelector('canvas') && document.fonts.size > 0)),
        'a pack comes up to be opened',
      );
    } else console.log('        no pack could be opened: the stand-in server deals none');
    await p.reload();
    await home(p);
  }
  for (const name of ['Settings', 'Levels']) {
    await menu(p, name);
    ok(await at(p, name.toLowerCase()), `${name} opens`);
    await back(p);
  }
  await ctx.setOffline(false);
  p.offline = false;
  await s.start();

  console.log('A server that is slow');
  s.stall = 6000;
  const t0 = Date.now();
  await p.reload();
  const took = Date.now() - t0;
  ok(took < 3000, 'the page opens from the phone', `${took} ms with a 6 s server`);
  s.stall = 0;
  await ctx.close();

  console.log('What may go where');
  {
    const c = await browser.newContext(phone),
      q = await tab(c, 'frames'),
      frame = all(DIST).find(n => /^a\/[\w-]+\/index\.html$/.test(n)),
      head = async u => (await fetch(s.url + u)).headers,
      main = await head('');
    ok(
      /frame-ancestors 'none'/.test(main.get('content-security-policy')) &&
        main.get('x-frame-options') === 'DENY' &&
        !/unsafe-eval|script-src[^;]*unsafe/.test(main.get('content-security-policy')),
      'nobody can put the game in a frame',
    );
    if (frame) {
      const f = await head(frame);
      ok(
        /frame-ancestors 'self'/.test(f.get('content-security-policy')) &&
          f.get('x-frame-options') === 'SAMEORIGIN' &&
          !/unsafe-eval|script-src[^;]*unsafe/.test(f.get('content-security-policy')),
        'and the openings page only fits in ours',
      );
      const n = gripes.length;
      await q.goto(s.url + frame);
      await wait(1500);
      const new_ = gripes.splice(n).filter(g => !/404/.test(g));
      s.missing.length = 0;
      /* by itself it was told no cards */ gripes.push(...new_);
      ok(!new_.length, 'which keeps to its policy', new_.join(' | '));
    }
    ok(
      all(DIST).some(n => n === 'licences/anybody-OFL.txt'),
      'the letters come with their licence',
    );
    await c.close();
  }
  {
    const c = await browser.newContext(phone),
      q = await tab(c, 'pages');
    for (const n of ['privacy', 'support'])
      if (existsSync(join(DIST, n + '.html'))) {
        const r = await q.goto(s.url + n);
        await wait(200);
        ok(
          r.status() === 200 &&
            (await letters(q)) &&
            (await q.evaluate(
              () =>
                document.documentElement.scrollWidth <= innerWidth && !!document.querySelector('a[href^="mailto:"]'),
            )),
          `/${n} opens, in the game's letters`,
        );
        await shot(q, n);
      } else console.log(`        /${n} is not in this build: SUPPORT_EMAIL was not set`);
    await c.close();
  }

  console.log('The files for the iPhone app'); // no headers here, as inside the app: the pages have to bring their own policy
  const HOST = 'https://app-check.invalid';
  execFileSync(process.execPath, [join(ROOT, 'build.mjs')], {
    env: { ...process.env, SITE_URL: '', APP: '1', API_URL: HOST, OUT: APP },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  s.use(APP);
  {
    const c = await browser.newContext(phone),
      q = await tab(c, 'app'),
      called = [];
    await q.addInitScript(() => {
      window.Capacitor = { Plugins: {} };
    });
    await c.route(HOST + '/**', r => {
      called.push(new URL(r.request().url()).pathname);
      return r.fulfill({
        status: r.request().method() === 'OPTIONS' ? 204 : 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': 'content-type, x-pepper-key, x-pepper-app, authorization',
        },
        contentType: 'application/json',
        body: '{"ok":true,"rows":[],"me":null,"of":0}',
      });
    });
    await q.goto(s.url);
    ok((await home(q)) && (await letters(q)), 'the first poster shows');
    await poster(q, 0);
    ok((await playing(q)) && (await solve(q)), 'a level can be solved');
    ok(called.includes('/api/board'), 'the server hears of it at its full address');
    await back(q);
    const [on3, gen3] = await endless(q);
    ok(on3 && gen3?.sent >= 1 && !gen3.failed && (await audioDone(q)), 'both workers run');
    const files = all(APP),
      page = readFileSync(join(APP, 'index.html'), 'utf8'),
      frame = files.find(n => /^a\/[\w-]+\/index\.html$/.test(n));
    ok(
      (await q.evaluate(async () => !(await navigator.serviceWorker.getRegistrations()).length)) &&
        !/pd-human|rel="manifest"|property="og:|data-v=/.test(page) &&
        !files.some(n => /^(sw\.js|manifest|s\b|a\/(boot|human)-)/.test(n)),
      'no offline worker, bot check, installer, share tags or link pages',
    );
    ok(
      /Content-Security-Policy/.test(page) &&
        (!frame || /Content-Security-Policy/.test(readFileSync(join(APP, frame), 'utf8'))),
      'each page brings its policy',
    );
    await c.close();
  }
  ok(!gripes.length, 'no console, page or CSP errors', [...new Set(gripes)].slice(0, 6).join(' | '));
  ok(!s.missing.length, 'no missing files', [...new Set(s.missing)].slice(0, 8).join(', '));
} catch (e) {
  ok(false, 'the check itself stopped', e.stack);
  if (gripes.length) console.log([...new Set(gripes)].join('\n'));
} finally {
  await browser.close();
  await s.stop();
  rmSync(APP, { recursive: true, force: true });
}
console.log(`${bad ? `${bad} FAILED` : 'All passed'} in ${((Date.now() - began) / 1000).toFixed(0)} s`);
process.exit(bad ? 1 : 0);
