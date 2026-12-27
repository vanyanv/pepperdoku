// Pepper's letter, the News button and the hello in WebKit, the engine Safari uses. Needs what webkit.cjs needs, and runs the same way.
// xvfb-run -a -s "-screen 0 1400x1000x24" node webkit-mail.cjs   (SHOTS=folder keeps pictures)
const { spawn } = require('child_process'), fs = require('fs'), D = process.env.SHOTS || '/tmp/webkit-mail', URL = process.env.U || 'http://localhost:8123/', PORT = 4456; fs.mkdirSync(D, { recursive: true });
let fails = 0; const ok = (n, c) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', n); }, wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const drv = spawn('WebKitWebDriver', ['--port=' + PORT], { stdio: 'ignore' }); await wait(900); let S;
  const call = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined }), j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300)); return j.value; };
  const js = (script, ...args) => call('POST', `/session/${S}/execute/sync`, { script: `const w = document.getElementById('f')?.contentWindow, d = w?.document; ${script}`, args }), pic = async n => fs.writeFileSync(`${D}/${n}.png`, Buffer.from(await call('GET', `/session/${S}/screenshot`), 'base64'));
  const phone = async (W, H, state) => { // the window can't be made as narrow as a phone, so the game runs in a frame of a phone's size
    await call('POST', `/session/${S}/url`, { url: URL + 'art/peek.webp' });
    await js(`localStorage.clear(); if (arguments[0]) localStorage.setItem('pepperdoku1', arguments[0]); document.documentElement.innerHTML = '<body style="margin:0"><iframe id="f" style="border:0;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'; document.getElementById('f').src = arguments[3];`, state && JSON.stringify(state), W, H, URL);
  };
  const $ = s => js(`const e = d?.querySelector(arguments[0]); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, t: e.textContent };`, s), click = s => js(`d.querySelector(arguments[0]).click()`, s);
  const until = async (s, t = '') => { for (let i = 0; i < 50; i++) { const e = await $(s); if (e?.t.includes(t)) return wait(1300); await wait(150); } throw new Error('never saw ' + s + ' ' + t); };
  const inside = (e, W, H) => e && e.w > 0 && e.x >= 0 && e.r <= W && e.y >= 0 && e.b <= H, apart = (a, b) => a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y;
  try {
    S = (await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } })).sessionId; await call('POST', `/session/${S}/window/rect`, { x: 0, y: 0, width: 1300, height: 980 });
    for (const [W, H] of [[393, 852], [320, 568], [844, 390]]) {
      const n = `${W}x${H}`; await phone(W, H, { lvl: 30, naps: 200, stars: { 0: 3 } }); await until('#awcall .a-open', 'You have mail'); await js(`d.getElementById('bMe').hidden = false; d.getElementById('meT').textContent = 'A very long nickname'`); await pic(n + '-call');
      const b = await $('#bNews'), i = await $('#bNews svg'), me = await $('#bMe'), say = await $('.a-say'), cat = await $('#awcall img'); ok(`${n}: News button`, inside(b, W, H) && b.h >= 44 && b.w < 140 && i.w < 40 && apart(b, me) && apart(b, say)); ok(`${n}: Pepper and her note fit`, inside(say, W, H) && cat.w > 100 && cat.w < 260 && cat.x >= 0);
      await click('.a-later'); await wait(600); ok(`${n}: put away, still unread`, !await $('#awcall') && !!await $('#bNews.new'));
      await click('#bNews'); await wait(1900); await pic(n + '-letter'); const l = await $('.a-paper'), p = await $('.a-item svg'); ok(`${n}: the letter fits`, l && l.x >= 0 && l.r <= W && p.w > 30 && p.w < 80 && !await $('#bNews.new'));
      await click('#aw .a-x'); await wait(700); ok(`${n}: and closes`, !await $('#aw'));
      await phone(W, H, null); await until('.c-say', 'Hi, I’m Pepper'); await pic(n + '-hello'); ok(`${n}: hello fits`, inside(await $('.c-say'), W, H)); await click('.c-say .btn'); await until('.c-say', 'Pet me?'); await click('.c-say .btn'); await until('.c-say', 'Pick a quilt'); await pic(n + '-quilt'); ok(`${n}: the quilts fit`, inside(await $('.c-say'), W, H)); await click('[data-pick=bold]'); await until('.c-say', 'come find me'); await pic(n + '-play'); ok(`${n}: her last words stay off Play`, inside(await $('.c-say'), W, H) && apart(await $('.c-say'), await $('#bPlay')));
    }
  } catch (e) { ok(e.message, false); }
  try { await call('DELETE', `/session/${S}`); } catch { } drv.kill(); console.log(fails ? `webkit-mail FAILS ${fails}` : 'webkit-mail all passed'); process.exit(fails ? 1 : 0);
})();
