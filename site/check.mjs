// Serves dist/ with the headers from vercel.json and plays it in headless Chrome: online, offline,
// on a stalled network, and across an update. Usage: node check.mjs   (SHOTS=dir saves screenshots)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const ROOT = fileURLToPath(new URL('.', import.meta.url)), V2 = join(ROOT, '.tmp-v2'), APP = join(ROOT, '.tmp-app');
const began = Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), kb = n => `${(n / 1024).toFixed(0)} KB`;
let bad = 0;
const ok = (pass, name, extra = '') => { if (!pass) bad++; console.log(`${pass ? '  ok  ' : ' FAIL '} ${name}${extra ? `  (${extra})` : ''}`); };

/* ---------- a stand-in for Vercel's static hosting ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
let dir, rules, routes = [], stall = 0, port = 0, server, missing = [], retired = 0; const sockets = new Set(), zipped = new Map();
let asked = [], guard = 'fine'; // what the sign-in sends, and how the bot check behaves
const site = (d, conf) => { dir = d; const c = conf ? JSON.parse(readFileSync(conf, 'utf8')) : { headers: [] }; routes = c.rewrites || []; rules = c.headers.map(h => [new RegExp(`^${h.source}$`), h.headers]); };
const start = () => new Promise(done => {
  server = createServer(async (q, r) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), file = join(dir, normalize(path.endsWith('/') ? path + 'index.html' : routes.find(w => w.source === path)?.destination || path));
    for (const [re, hs] of rules) if (re.test(path)) for (const { key, value } of hs) r.setHeader(key, value);
    if (path === '/' && stall) await wait(stall);
    if (path === '/api/board') { r.setHeader('Content-Type', 'application/json'); return r.end(q.method === 'POST' ? '{"ok":true,"rows":[],"me":null,"of":0}' : '{"rows":[{"rank":1,"name":"Mochi","days":1,"total":61000,"helps":0,"levels":3,"points":90,"me":false}],"me":null,"of":1}'); } // the real one has its own test
    if (path === '/api/account') { asked.push(q.headers); r.setHeader('Content-Type', 'application/json'); return r.end('{"ok":true}'); }
    if (/^\/149e9513-.*\/c\.js$/.test(path)) { if (guard === 'gone') { r.writeHead(502); return r.end(); } r.setHeader('Content-Type', 'text/javascript'); return r.end(guard === 'silent' ? '' : 'window.V_C.push(async () => ({ b: 1, v: 1, e: "ticket" }))'); } // Vercel answers this address itself
    if (!existsSync(file) || !statSync(file).isFile()) { missing.push(path); r.writeHead(404); return r.end('Not found'); }
    const x = extname(file), data = readFileSync(file), tag = `"${createHash('md5').update(data).digest('hex')}"`;
    r.setHeader('Content-Type', TYPES[x] || 'application/octet-stream'); r.setHeader('ETag', tag);
    if (q.headers['if-none-match'] === tag) { r.writeHead(304); return r.end(); }
    if (/^\.(html|js|json|webmanifest|txt)$/.test(x) && /\bbr\b/.test(q.headers['accept-encoding'] || '')) {
      if (!zipped.has(tag)) zipped.set(tag, brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }));
      r.setHeader('Content-Encoding', 'br'); r.setHeader('Vary', 'Accept-Encoding'); return r.end(zipped.get(tag));
    }
    r.end(data);
  }).on('connection', s => { sockets.add(s); s.on('close', () => { sockets.delete(s); retired += s.bytesWritten; }); });
  server.listen(port, '127.0.0.1', () => { port = server.address().port; done(); });
});
const stop = () => new Promise(done => { server.close(done); server.closeAllConnections(); });
const sent = () => { let n = retired; for (const s of sockets) n += s.bytesWritten; return n; };

/* ---------- playing ---------- */
const gripes = [];
async function tab(ctx, name) {
  const p = await ctx.newPage();
  p.on('console', m => { if (/ERR_(FAILED|INTERNET_DISCONNECTED)/.test(m.text()) && /(-loop\.webp|\/api\/board)$/.test(m.location().url)) return; // offline, an animation never seen before stays a still, and the server isn't told that a level opened
    if (guard === 'gone' && /\/c\.js|Error loading script/.test(m.text() + m.location().url)) return; // the check is out of order on purpose
    if (m.type() === 'error' || /content.security|permissions.policy|violat/i.test(m.text())) gripes.push(`${name}: ${m.text()} ${m.location().url}`); });
  p.on('pageerror', e => gripes.push(`${name}: ${e.message}`));
  await p.addInitScript(() => { // counts what each worker sends back, so a silent main-thread fallback shows up
    if (sessionStorage.fresh) { delete sessionStorage.fresh; localStorage.clear(); localStorage.pepperdoku1 = '{"cards":{"seed":"0123456789abcdef","from":0,"keys":"0123456789abcdef"}}'; } // a new player who had been online for a moment
    const W = Worker; window.__w = {};
    window.Worker = class extends W { constructor(u, o) { super(u, o); const k = String(u).split('/').pop().split('-')[0], c = __w[k] ??= { sent: 0, failed: 0 }; this.addEventListener('message', () => c.sent++); this.addEventListener('error', () => c.failed++); } };
    addEventListener('securitypolicyviolation', e => console.error(`CSP blocked ${e.violatedDirective} ${e.blockedURI}`));
  });
  return p;
}
const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, n + '.png') }); };
const inGame = p => p.waitForFunction(() => document.querySelector('#game').classList.contains('on') && !document.querySelector('dialog[open]'), null, { timeout: 8000 }).then(() => true, () => false);
const title = p => p.waitForFunction(() => { const i = document.querySelector('#titleCat'); return i.complete && i.naturalWidth > 0 && /title-loop/.test(i.src); }, null, { timeout: 8000 }).then(() => true, () => false);
const fonts = p => p.evaluate(async () => { const got = await Promise.all(['400 20px "Bagel Fat One"', '500 16px Gabarito', '700 16px Gabarito'].map(f => document.fonts.load(f))).catch(() => []); return got.length === 3 && got.every(l => l.length === 1 && l[0].status === 'loaded'); });
async function solve(p, lv) { // double-tap every nap spot, then expect the win sheet
  for (let y = 0; y < lv.n; y++) {
    const b = await p.locator('#board').boundingBox(), pad = b.width * .032, u = (b.width - pad * 2) / lv.n;
    await p.mouse.dblclick(b.x + pad + (+lv.s[y] + .5) * u, b.y + pad + (y + .5) * u); await wait(120);
  }
  return p.waitForFunction(() => document.querySelector('#dWin').open && document.querySelector('#winCat').naturalWidth > 0, null, { timeout: 6000 }).then(() => true, () => false);
}
async function endless(p) {
  await p.click('#bEndless'); await p.click('#endGo');
  const on = await inGame(p); return [on, await p.evaluate(() => __w.gen)];
}
const audioDone = p => p.waitForFunction(() => __w.audio?.sent > 20 && !__w.audio.failed, null, { timeout: 12000 }).then(() => true, () => false);

/* ---------- the run ---------- */
if (!existsSync(join(ROOT, 'dist/index.html'))) throw new Error('Run node build.mjs first');
const levels = JSON.parse(readFileSync(join(ROOT, 'dist/a', readdirSync(join(ROOT, 'dist/a')).find(f => f.startsWith('levels-') && f.endsWith('.json'))), 'utf8')).journey;
site(join(ROOT, 'dist'), join(ROOT, 'vercel.json')); await start();
const URL_ = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
try {
  console.log('First visit on simulated Fast 4G (9 Mbit/s, 165 ms), phone screen, nothing cached');
  for (const cpu of [1, 4]) {
    const ctx = await browser.newContext({ ...phone, serviceWorkers: 'block' }), p = await tab(ctx, 'fast4g'), c = await ctx.newCDPSession(p); let got = 0;
    c.on('Network.responseReceived', e => { got += e.response.encodedDataLength; }); c.on('Network.dataReceived', e => { got += e.encodedDataLength; });
    await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 165, downloadThroughput: 9e6 / 8, uploadThroughput: 1.35e6 / 8 });
    await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await p.goto(URL_, { waitUntil: 'commit' }); await p.waitForSelector('#logo span', { state: 'attached' });
    await p.waitForFunction(() => document.querySelector('#titleCat').naturalWidth > 0); const still = got; await title(p); await wait(300);
    const t = await p.evaluate(() => new Promise(r => new PerformanceObserver(l => r({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, lcp: l.getEntries().at(-1).startTime })).observe({ type: 'largest-contentful-paint', buffered: true })));
    console.log(`        ${cpu}x CPU slowdown: first paint ${Math.round(t.fcp)} ms, largest paint ${Math.round(t.lcp)} ms, ${kb(still)} until Pepper shows, ${kb(got)} with her animation`);
    ok(t.fcp < 2500, `first paint under 2.5 s at ${cpu}x`); await ctx.close();
  }

  console.log('Online');
  const ctx = await browser.newContext(phone), p = await tab(ctx, 'online'), from = sent();
  await p.goto(URL_); ok(await title(p), 'title art animates'); ok(await fonts(p), 'both fonts load from this site'); await shot(p, 'home');
  await p.click('#bPlay'); ok(await inGame(p), 'level 1 starts'); await shot(p, 'level');
  ok(await solve(p, levels[0]), 'level 1 can be solved to the win sheet'); await shot(p, 'win');
  ok(await p.waitForFunction(() => { const i = document.querySelector('#newPic img'); return i && i.naturalWidth > 0; }, null, { timeout: 4000 }).then(() => true, () => false), 'the first album photo shows');
  await p.click('#winHome');
  const [on, gen] = await endless(p); ok(on && gen?.sent === 1 && !gen.failed, 'endless puzzle comes from its worker'); ok(await audioDone(p), 'audio worker renders the sounds');
  const ready = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let i = 0; i < 80 && r.active.state !== 'activated'; i++) await new Promise(f => setTimeout(f, 50)); return !!navigator.serviceWorker.controller; });
  ok(ready, 'service worker is in control without a reload');
  const v1 = await p.getAttribute('script[data-v]', 'data-v');
  ok(await p.waitForFunction(async () => { for (const k of await caches.keys()) if (k.includes('album') && (await (await caches.open(k)).keys()).length >= 23) return true; }, null, { timeout: 8000, polling: 200 }).then(() => true, () => false), 'the rest of the album is stored after the first photo');
  console.log(`        everything, for full offline play: ${kb(sent() - from)}`);

  await p.click('#bBack'); await p.click('#bCards'); ok(await p.waitForFunction(async () => { for (const k of await caches.keys()) if (k.includes('levels') && (await (await caches.open(k)).keys()).filter(r => /\/cards-/.test(r.url)).length === 32) return true; }, null, { timeout: 8000, polling: 200 }).then(() => true, () => false), 'every card scene is stored after the first look at the cards'); await p.click('#cards .back');
  await p.click('#bLead'); ok(await p.waitForFunction(() => /Mochi/.test(document.querySelector('#rows').textContent), null, { timeout: 4000 }).then(() => true, () => false), 'the leaderboard shows'); await shot(p, 'daily'); await p.click('#leaders .back');
  { // the sign-in email is asked for with a ticket from the bot check, and without one when the check is out of order
    for (const [g, name] of [['fine', 'signing in shows that this is a browser'], ['gone', 'signing in works when the bot check cannot load'], ['silent', 'or never answers']]) {
      guard = g; asked = []; const c3 = await browser.newContext(phone), q = await tab(c3, 'online'); await q.goto(URL_); await q.click('#bMe'); await q.selectOption('#bornM', '0'); await q.selectOption('#bornY', '1990'); await q.click('#meGo'); await q.fill('#meIn', 'nia@example.com'); await q.click('#meGo');
      const there = await q.waitForFunction(() => document.querySelector('#dMe').dataset.step === 'code', null, { timeout: 9000 }).then(() => true, () => false), h = asked[0] || {};
      ok(there && asked.length === 1 && (g === 'fine' ? /ticket/.test(h['x-is-human']) && h['x-path'] === '/api/account' && h['x-method'] === 'POST' : !h['x-is-human']), name); ok(await q.evaluate(() => /native/.test(String(fetch)) && /native/.test(String(XMLHttpRequest.prototype.send))), 'and leaves the page alone'); await c3.close();
    } guard = 'fine';
  }
  { // levels past 200 come in packs
    const c2 = await browser.newContext(phone), q = await tab(c2, 'later levels'); await q.addInitScript(() => { if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = '{"lvl":4321}'; });
    await q.goto(URL_); await q.evaluate(() => navigator.serviceWorker.ready); await q.waitForFunction(() => navigator.serviceWorker.controller); await q.click('#bPlay'); ok(await inGame(q) && await q.textContent('#name') === 'Level 4322', 'level 4,322 starts'); await wait(500);
    await c2.setOffline(true); await q.reload(); await q.click('#bPlay'); ok(await inGame(q), 'and starts again offline'); await c2.setOffline(false); await c2.close();
  }

  console.log('Offline (server stopped, HTTP cache emptied)');
  const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.clearBrowserCache');
  await stop(); await ctx.setOffline(true);
  await p.evaluate(() => { sessionStorage.fresh = 1; });
  await p.reload(); ok(await title(p), 'reload works and the title art animates'); ok(await fonts(p), 'fonts still there'); await shot(p, 'offline-home');
  await p.click('#bPlay'); ok(await inGame(p) && await solve(p, levels[0]), 'a level starts and can be solved'); await p.click('#winHome');
  const [on2, gen2] = await endless(p); ok(on2 && gen2?.sent === 1 && !gen2.failed, 'endless still comes from its worker'); ok(await audioDone(p), 'audio worker still runs'); await shot(p, 'offline-endless');
  await p.click('#bBack'); await p.click('#bCards'); await p.click('#shopGo'); for (let i = 0; i < 3; i++) { await p.click('#chest', { force: true }); await wait(150); }
  await p.waitForSelector('.flip'); for (let i = 0; i < 3; i++) { await p.click('.flip', { force: true }); await p.waitForSelector('.flip .big'); await wait(500); await p.click('.flip', { force: true }); await wait(150); }
  ok(await p.waitForFunction(() => { const i = [...document.querySelectorAll('#tray img')]; return i.length === 6 && i.every(x => x.complete && x.naturalWidth); }, null, { timeout: 4000 }).then(() => true, () => false), 'a chest opens offline, with its pictures'); await shot(p, 'offline-cards'); await p.click('#chestDone'); await wait(500); if (await p.isVisible('#dJoin')) await p.click('#joinNo'); await wait(400); await p.click('#cards .back');
  await p.click('#bAlbum');
  ok(await p.waitForFunction(() => { const i = document.querySelector('#album img'); return i && i.naturalWidth > 0; }, null, { timeout: 4000 }).then(() => true, () => false), 'album photo still shows');
  await ctx.setOffline(false); await start();

  console.log('Stalled network'); stall = 6000;
  const t0 = Date.now(); await p.reload(); const took = Date.now() - t0; ok(took < 3000, 'page opens from the cache', `${took} ms with a 6 s server`); stall = 0;

  console.log('Update during a level');
  execFileSync(process.execPath, [join(ROOT, 'build.mjs')], { env: { ...process.env, SITE_URL: '', SUPPORT_EMAIL: 'help@example.com', OUT: V2, RELEASE: String(Date.now()) } });
  await p.click('#bPlay'); await inGame(p); await p.evaluate(() => { window.mark = 1; });
  const packUrl = 'a/' + readdirSync(join(ROOT, 'dist/a'), { recursive: true }).map(String).find(n => /^levels-\w+\/3\.json$/.test(n)); // as if the last version had kept it under another name
  await p.evaluate(async u => { const r = await fetch(u); await new Promise(f => setTimeout(f, 500)); for (const k of await caches.keys()) if (k.includes('levels')) await caches.delete(k); await (await caches.open('pepperdoku-levels-before')).put(u, r); }, packUrl);
  site(V2, V2 + '.vercel.json');
  const waiting = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let i = 0; i < 200 && !r.waiting; i++) await new Promise(f => setTimeout(f, 50)); await new Promise(f => setTimeout(f, 400)); return !!r.waiting; });
  const keys = () => p.evaluate(async () => (await caches.keys()).filter(k => k.includes('core')).map(k => k.split('-').pop()));
  ok(waiting && await p.evaluate(() => window.mark === 1 && document.querySelector('#game').classList.contains('on')) && (await keys()).includes(v1), 'new version waits; the level and its files stay put');
  await p.reload(); const v2 = await p.getAttribute('script[data-v]', 'data-v'); await p.evaluate(() => { window.mark = 2; });
  let now = []; for (let i = 0; i < 60 && (now = await keys(), now.length !== 1 || now[0] !== v2); i++) await wait(100);
  ok(v2 !== v1 && now.length === 1 && now[0] === v2, 'next visit is the new version and the old cache is gone', `${v1} to ${v2}`);
  ok(await p.evaluate(async u => (await caches.keys()).filter(k => k.includes('levels')).length === 1 && !(await caches.has('pepperdoku-levels-before')) && !!await caches.match(u), packUrl), 'levels kept for offline play survive the update');
  ok(await p.evaluate(() => window.mark === 2), 'taking over did not reload the page');
  await stop(); await p.reload(); ok(await title(p), 'the new version works offline too');
  await start(); { // V2 is built with a made-up support address
    const c4 = await browser.newContext(phone), q = await tab(c4, 'pages');
    for (const n of ['privacy', 'support']) if (existsSync(join(ROOT, `src/pages/${n}.html`))) {
      const r = await q.goto(URL_ + n); await q.waitForTimeout(200);
      ok(r.status() === 200 && await q.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(53, 163, 181)' && !!document.querySelector('a[href="mailto:help@example.com"]')) && await fonts(q), `/${n} opens, in the game's colors and letters`); await shot(q, n);
    }
    await c4.close();
  } await ctx.close(); await stop(); // its offline worker would come looking for updates

  console.log('The files for the iPhone app'); // no headers here, as inside the app: the page has to bring its own policy
  const HOST = 'https://app-check.invalid'; execFileSync(process.execPath, [join(ROOT, 'build.mjs')], { env: { ...process.env, SITE_URL: '', APP: '1', API_URL: HOST, OUT: APP } }); site(APP); await start();
  {
    const c5 = await browser.newContext(phone), q = await tab(c5, 'app'), called = []; await q.addInitScript(() => { window.Capacitor = { Plugins: {} }; if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = '{"seen":"99.0.0"}'; });
    await c5.route(HOST + '/**', r => { called.push(new URL(r.request().url()).pathname); return r.fulfill({ status: r.request().method() === 'OPTIONS' ? 204 : 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-pepper-key, x-pepper-app, authorization' }, contentType: 'application/json', body: '{"ok":true,"rows":[],"me":null,"of":0}' }); });
    await q.goto(URL_); ok(await title(q) && await fonts(q), 'title art and fonts load'); await q.click('#bLead'); await wait(600); ok(called.includes('/api/board'), 'the leaderboard is asked at the full address'); await q.click('#leaders .back');
    await q.click('#bPlay'); ok(await inGame(q) && await solve(q, levels[0]), 'level 1 can be solved'); await q.click('#winHome'); const [on3, gen3] = await endless(q); ok(on3 && gen3?.sent === 1 && !gen3.failed && await audioDone(q), 'both workers run');
    const page = readFileSync(join(APP, 'index.html'), 'utf8'), all = readdirSync(APP, { recursive: true }).map(String);
    ok(await q.evaluate(async () => !(await navigator.serviceWorker.getRegistrations()).length) && !/pd-human|rel="manifest"|property="og:|data-v=/.test(page) && !all.some(n => /(^|\/)(sw\.js|boot-|human-|manifest)/.test(n)), 'no offline worker, bot check, installer or share tags');
    await c5.close();
  } await stop();
  ok(!gripes.length, 'no console, page or CSP errors', gripes.slice(0, 6).join(' | ')); ok(!missing.length, 'no missing files', missing.join(', '));
} catch (e) { ok(false, 'the check itself stopped', e.stack); if (gripes.length) console.log(gripes.join('\n')); } finally {
  await browser.close(); if (server.listening) await stop(); rmSync(V2, { recursive: true, force: true }); rmSync(V2 + '.vercel.json', { force: true }); rmSync(APP, { recursive: true, force: true });
}
console.log(`${bad ? `${bad} FAILED` : 'All passed'} in ${((Date.now() - began) / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
