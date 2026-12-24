// The card screens in WebKit, the engine Safari uses. Needs Ubuntu's webkit2gtk-driver and xvfb, and the page server on 8123.
// xvfb-run -a -s "-screen 0 1400x1000x24" node webkit.cjs   (SHOTS=folder keeps pictures)
const { spawn } = require('child_process'), fs = require('fs'), D = process.env.SHOTS || '/tmp/webkit', URL = process.env.U || 'http://localhost:8123/', PORT = 4455; fs.mkdirSync(D, { recursive: true });
let fails = 0; const ok = (n, c) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', n); }, wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const drv = spawn('WebKitWebDriver', ['--port=' + PORT], { stdio: 'ignore' }); await wait(900); let S;
  const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined }), j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300)); return j.value; };
  const js = (script, ...args) => call('POST', `/session/${S}/execute/sync`, { script, args }), pic = async n => fs.writeFileSync(`${D}/${n}.png`, Buffer.from(await call('GET', `/session/${S}/screenshot`), 'base64'));
  // The window can't be made as narrow as a phone, so the game runs in a frame of a phone's size.
  const phone = async (W, H, state, at = URL) => {
    await call('POST', `/session/${S}/url`, { url: at + 'art/peek.webp' });
    await js(`localStorage.setItem('pepperdoku1', arguments[0]); document.documentElement.innerHTML = '<body style="margin:0"><iframe id="f" style="border:0;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'; document.getElementById('f').src = arguments[3];`, JSON.stringify(state), W, H, at); await wait(1800);
  };
  const $ = s => js(`const e = document.getElementById('f').contentDocument.querySelector(arguments[0]); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, t: e.textContent };`, s), click = s => js(`document.getElementById('f').contentDocument.querySelector(arguments[0]).click()`, s);
  try {
    const caps = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }); S = caps.sessionId; await call('POST', `/session/${S}/window/rect`, { x: 0, y: 0, width: 1300, height: 980 });
    const seed = '0123456789abcdef', state = { seen: '99.0.0', lvl: 40, stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i, 3])), cards: { seed, log: 'xx', fav: '', at: 0 } };
    for (const [W, H] of [[393, 852], [320, 568], [844, 390]]) {
      const n = `${W}x${H}`; await phone(W, H, state); await pic(n + '-home'); await click('#bCards'); await wait(700); await pic(n + '-cards');
      const art = await $('#shopArt'), box = await $('#shop'), go = await $('#shopGo'), txt = await $('#shopT'); ok(`${n}: chest stays beside its words`, art.w > 60 && art.w < 130 && art.h < 130 && art.r <= txt.x && art.r <= go.x); ok(`${n}: shop is no taller than it needs`, box.h < 240);
      await click('#shopGo'); await wait(700); await pic(n + '-chest'); const c = await $('#chest'), h = await $('#chestT'); ok(`${n}: big chest fits`, c.w > 100 && c.x >= 0 && c.r <= W && c.b <= H && c.y >= h.b - 2);
      for (let i = 0; i < 3; i++) { await click('#chest'); await wait(480); } await pic(n + '-burst'); const v = await js(`const v = document.getElementById('f').contentDocument.querySelector('#chestV'); return [v.readyState, v.className, v.currentTime];`); ok(`${n}: the film plays (${v})`, v[0] >= 2 && v[1] === 'on' && v[2] > 1.1); await wait(700); await pic(n + '-fan'); ok(`${n}: three cards fly out and stay on the screen`, await js(`const d = document.getElementById('f').contentDocument, W = arguments[0], H = arguments[1], o = [...d.querySelectorAll('.out')].map(e => e.getBoundingClientRect()); return o.length === 3 && o.every(r => r.left > -4 && r.right < W + 4 && r.top > -4 && r.bottom < H + 4);`, W, H)); await wait(1500); await pic(n + '-flip'); const f = await $('#dealt'); ok(`${n}: card fits`, f && f.w > 60 && f.x >= 0 && f.r <= W && f.b <= H);
    }
    // Pepper's question after a shiny card. The page needs an account server to be named, but never gets to call it.
    const web = require('http').createServer((q, r) => { const f = require('path').join(__dirname, '../game', q.url === '/' ? 'index.html' : q.url.split('?')[0]); let b; try { b = fs.readFileSync(f); } catch { r.writeHead(404); return r.end('{}'); } if (q.url === '/') b = b.toString().replace('<head>', '<head><meta name="pd-api" content="api/board">'); r.writeHead(200, { 'Content-Type': { html: 'text/html', js: 'text/javascript', json: 'application/json', webp: 'image/webp', mp4: 'video/mp4' }[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }).listen(8126);
    for (const [W, H] of [[393, 852], [320, 568], [844, 390]]) {
      const n = `${W}x${H} ask`; await phone(W, H, { ...state, cards: { seed: '0000000000000017', log: 'x', fav: '', at: 0 } }, 'http://localhost:8126/'); const b = await $('#bMe'), m = await $('#meT'); ok(`${n}: home button reads ${m.t}`, m.t === 'Sign up or log in' && b.r <= W && m.r <= b.r); await pic(n + '-home'); await click('#bCards'); await wait(600); await click('#shopGo'); await wait(500);
      const stage = () => js(`return document.getElementById('f').contentDocument.querySelector('#dChest').dataset.stage`); for (let i = 0; i < 60 && await stage() !== 'sum'; i++) { await js(`const d = document.getElementById('f').contentDocument, c = d.querySelector('#chest'), f = d.querySelector('.flip'); if (f) f.click(); else if (!c.hidden) c.click();`); await wait(250); } await click('#chestDone'); await wait(1200); await pic(n);
      const c = await $('#joinWin'), h = await $('#joinH'), y = await $('#joinGo'), o = await $('#joinNo'), k = await $('#joinKeep .pcard'), paws = await $('#joinPaws'), sh = await $('#join .sheet'); ok(`${n}: ${h.t}`, /shiny/.test(h.t)); ok(`${n}: all of it is on the screen`, c.y >= 0 && c.w > 90 && k.w > 50 && k.r <= W && y.b <= H && o.b <= H && h.x >= 0); ok(`${n}: she holds the edge`, Math.abs(paws.y + paws.h * .826 - sh.y) < 3);
      await click('#joinNo'); await wait(500); ok(`${n}: not now closes it`, !(await js(`return document.getElementById('f').contentDocument.querySelector('#dJoin').open`)));
    } web.close();
  } catch (e) { ok(e.message, false); }
  try { await call('DELETE', `/session/${S}`); } catch { } drv.kill(); console.log(fails ? `webkit FAILS ${fails}` : 'webkit all passed'); process.exit(fails ? 1 : 0);
})();
