// The same checks as fit.cjs in WebKit, the engine of Safari and of every browser on an iPhone. Needs Ubuntu's webkit2gtk-driver and xvfb.
// xvfb-run -a -s "-screen 0 1500x1500x24" node tests/webkit/fit-webkit.cjs
//   ROUTES=home0,play   SIZES=390x844   TEXT=1 or 2   SHOTS=dir (of what is wrong; SHOTS_ALL=1: of all)   PORT=8490   as in fit.cjs
const { spawn } = require('child_process'),
  http = require('http'),
  fs = require('fs'),
  path = require('path'),
  { look, GAME_ROUTES, MEANT, SHEETS, SERVER } = require('../browser/fit.cjs');
const PORT = +process.env.PORT || 8490,
  DRV = PORT + 1,
  ROOT = path.join(__dirname, '../../game'),
  SHOTS = process.env.SHOTS,
  wait = ms => new Promise(r => setTimeout(r, ms));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const SIZES = (process.env.SIZES || '320x568,375x667,390x844,430x932,844x390,768x1024')
    .split(',')
    .map(s => s.split('x').map(Number)),
  TEXTS = (process.env.TEXT || '1,2').split(',').map(Number),
  list = process.env.ROUTES?.split(',') || Object.keys(GAME_ROUTES);
const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  json: 'application/json',
  css: 'text/css',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
  woff2: 'font/woff2',
};
const web = http
  .createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u.startsWith('/api/')) {
      const ok = /board/.test(u);
      r.writeHead(ok ? 200 : 503, { 'Content-Type': 'application/json' });
      return r.end(JSON.stringify(ok ? SERVER : { error: 'Pepper’s server is napping. Try again soon.' }));
    }
    const p = path.join(ROOT, path.normalize(decodeURIComponent(u)).replace(/\/$/, '/index.html'));
    let b;
    try {
      if (!p.startsWith(ROOT)) throw 0;
      b = fs.readFileSync(p);
    } catch {
      r.writeHead(404);
      return r.end();
    }
    if (p.endsWith('/index.html') && u === '/')
      b = b
        .toString()
        .replace(
          '<meta charset="utf-8">',
          '<meta charset="utf-8"><meta name="pd-api" content="api/board"><meta name="pd-duel" content="1">',
        );
    r.writeHead(200, { 'Content-Type': TYPES[p.split('.').pop()] || 'application/octet-stream' });
    r.end(b);
  })
  .listen(PORT);
const save = JSON.stringify({
  seen: '99.0.0',
  lvl: 160,
  age: { ok: true, under: 0 },
  me: { name: 'MidnightMochi7' },
  acct: { on: true, email: 'mochi.midnight@example.com', points: 12345, levels: 160, rank: 1234 },
});
(async () => {
  const drv = spawn('WebKitWebDriver', ['--port=' + DRV], { stdio: 'ignore' });
  await wait(900);
  let S,
    bad = 0,
    states = 0;
  const found = new Map(),
    notes = [];
  const call = async (m, p, b) => {
    const r = await fetch(`http://127.0.0.1:${DRV}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined }),
      j = await r.json();
    if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300));
    return j.value;
  };
  const run = (script, ...args) =>
    call('POST', `/session/${S}/execute/async`, {
      script: `const done = arguments[arguments.length - 1], a = [...arguments].slice(0, -1); (async () => { ${script} })().then(v => done({ v }), e => done({ e: String(e) }));`,
      args,
    }).then(r => {
      if (r.e) throw new Error(r.e);
      return r.v;
    });
  const code = `const f = document.getElementById('f').contentWindow; f.eval(a[0]); return await f.__do(a[1]);`; // runs in the frame, which is as large as the phone
  try {
    S = (
      await call('POST', '/session', {
        capabilities: {
          alwaysMatch: {
            'webkitgtk:browserOptions': {
              binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',
              args: ['--automation'],
            },
          },
        },
      })
    ).sessionId;
    await call('POST', `/session/${S}/window/rect`, { x: 0, y: 0, width: 1490, height: 1490 });
    await call('POST', `/session/${S}/timeouts`, { script: 30000 });
    for (const text of TEXTS)
      for (const [w, h] of SIZES) {
        const at = `${w}x${h}${text > 1 ? ' large text' : ''}`;
        await call('POST', `/session/${S}/url`, { url: `http://localhost:${PORT}/levels/0.json` });
        await run(
          `localStorage.clear(); localStorage.pepperdoku1 = a[0]; document.documentElement.style.background = '#777'; document.body.style.margin = 0; document.body.innerHTML = '<iframe id="f" style="border:0;display:block;width:' + a[1] + 'px;height:' + a[2] + 'px"></iframe>'; await new Promise(r => { const f = document.getElementById('f'); f.onload = r; f.src = '/'; });`,
          save,
          w,
          h,
        );
        await wait(900);
        if (text > 1)
          await run(
            `const f = document.getElementById('f').contentWindow; f.document.documentElement.style.fontSize = '200%'; f.dispatchEvent(new f.Event('resize'));`,
          );
        for (const r of list)
          try {
            const src = GAME_ROUTES[r];
            if (!src) {
              notes.push('no screen called ' + r);
              continue;
            }
            await run(
              code,
              `window.__do = async code => { const [{ E }, ui, c, p] = await Promise.all(['/state/game.js', '/ui/screens.js', '/state/collection/collection.js', '/state/account/account.js'].map(m => import(m))), wait = ms => new Promise(f => setTimeout(f, ms)), solution = async () => (window.lv ??= (await (await fetch('/levels.json')).json()).journey)[E.G.id].s; ui.closeSheet(); if (E.G) E.quit(); ui.home(0); await Promise.race([(0, eval)('(E, ui, cards, people, wait, solution) => { ' + code + ' }')(E, ui, c.cards, p.people, wait, solution), wait(9000)]); }`,
              /^ui\.home\(0\);/.test(src) ? src : 'return ' + src,
            );
            await wait(900);
            const o = await run(code, `window.__do = async () => (${look})()`, ''),
              out = o.out;
            states++;
            const want = MEANT[r] || (/^home/.test(r) ? 'home' : r);
            if ((o.at !== want && r !== 'gift') || (SHEETS.has(r) && !o.sheet))
              out.push(['wrong screen', o.at || 'none', 'not ' + want]);
            for (const [k, what, more] of out) {
              const id = `${r} | ${k} | ${/target|reach/.test(k) ? what.replace(/\d+/g, 'N') : what}`;
              if (!found.has(id)) found.set(id, []);
              const l = found.get(id);
              if (!l.some(x => x[0] === at)) l.push([at, more]);
            }
            if (SHOTS && (out.length || process.env.SHOTS_ALL))
              fs.writeFileSync(
                path.join(SHOTS, `${r}-${w}x${h}${text > 1 ? '-large' : ''}.png`),
                Buffer.from(await call('GET', `/session/${S}/screenshot`), 'base64'),
              ); // the whole window; the phone is its top left corner
          } catch (e) {
            notes.push(`${r} at ${at}: ${e.message}`);
          }
      }
  } catch (e) {
    notes.push(e.message);
  } finally {
    if (S) await call('DELETE', `/session/${S}`).catch(() => {});
    drv.kill();
    web.close();
  }
  let last = '';
  for (const [id, l] of [...found].sort(
    (a, b) => list.indexOf(a[0].split(' | ')[0]) - list.indexOf(b[0].split(' | ')[0]),
  )) {
    const [r, k, what] = id.split(' | ');
    bad++;
    if (r !== last) console.log('\n' + (last = r));
    console.log(
      `  ${k.padEnd(13)} ${what}   ${l.length}: ${l
        .slice(0, 4)
        .map(([a, m]) => a + (m ? ` (${m})` : ''))
        .join(', ')}`,
    );
  }
  if (notes.length) console.log('\nCould not be opened\n  ' + [...new Set(notes)].join('\n  '));
  console.log(`\nWebKit: ${states} states. ${bad ? 'FAILS ' + bad : 'Everything fits.'}`);
  process.exit(bad || notes.length || !states ? 1 : 0);
})();
