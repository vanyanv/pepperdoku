// Hardcore in WebKit, the engine Safari uses: a run and the list on several sizes. Needs Ubuntu's webkit2gtk-driver and xvfb.
// OUT=/tmp/v node site/build.mjs && xvfb-run -a -s "-screen 0 1500x1200x24" node tests/webkit/hardcore-webkit.cjs /tmp/v     SHOTS=folder keeps pictures
const path = require('path'),
  fs = require('fs'),
  { spawn } = require('child_process'),
  PORT = +process.env.PORT || 8184,
  WD = 4485,
  AT = `http://localhost:${PORT}/`,
  D = process.env.SHOTS;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0,
  n = 0;
const nap = ms => new Promise(r => setTimeout(r, ms)),
  ok = (t, c, x = '') => {
    n++;
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', t, c ? '' : JSON.stringify(x));
  };
const post = (p, b, c) =>
  fetch(AT + 'api/' + p, { method: 'POST', headers: { ...(c && { cookie: c }) }, body: JSON.stringify(b) });
const base = { seen: '99.0.0', age: { ok: true, under: 0 }, lvl: 12, naps: 40, join: { lvl: true, rare: 3, day: '' } };
const SPOTS = `[...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36))`;
/** Text that is too small, buttons that are too small, and anything outside the screen. */
const LOOK = `(() => { const out = [], W = innerWidth, H = innerHeight; for (const e of pd.ui.cur.querySelectorAll('button,.slab b,.slab i,.rule b,#sure b,#sure p,.sum p,#word,.says,#score,.rec,.tag,.lane b,small')) { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || e.closest('.list') && r.bottom > H) continue; const name = (e.className || e.tagName) + ' "' + e.textContent.slice(0, 20) + '"'; if (r.left < -1 || r.right > W + 1 || r.top < -1 || !e.closest('.list') && r.bottom > H + 1) out.push('outside: ' + name); if (parseFloat(c.fontSize) < 15) out.push('small text: ' + name); if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) out.push('small button: ' + name); if (e.scrollWidth > e.clientWidth + 2 && e.matches('button:not(.pickb):not(.poster),#word,#score,.tag')) out.push('cut off: ' + name); } return out; })()`;
const BARE = fs.mkdtempSync('/tmp/hc-wk-') + '/v';
fs.cpSync(process.argv[2], BARE, { recursive: true }); // without its headers: they forbid the frame
(async () => {
  const stand = spawn(process.execPath, [path.join(__dirname, '../lib/stand.mjs'), PORT, BARE], {
      env: { ...process.env, DUEL: '1' },
      stdio: 'ignore',
    }),
    drv = spawn('WebKitWebDriver', ['--port=' + WD], { stdio: 'ignore' });
  let S;
  for (let i = 0; i < 80; i++) {
    if ((await post('board', {}).catch(() => ({ status: 503 }))).status !== 503) break;
    await nap(250);
  }
  const call = async (m, p, body) => {
      const r = await fetch(`http://127.0.0.1:${WD}${p}`, { method: m, body: body ? JSON.stringify(body) : undefined }),
        j = await r.json();
      if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300));
      return j.value;
    },
    at = p => `/session/${S}/${p}`;
  const top = (script, ...args) => call('POST', at('execute/sync'), { script, args }),
    js = t => top(`return document.getElementById('f').contentWindow.eval(arguments[0])`, t),
    pic = async f =>
      D && fs.writeFileSync(path.join(D, f + '.png'), Buffer.from(await call('GET', at('screenshot')), 'base64'));
  const until = async (what, t = 20000) => {
      for (const end = Date.now() + t; Date.now() < end; await nap(60))
        if (await js(what).catch(() => false)) return true;
      throw new Error('never: ' + what);
    },
    on = (id, t) => until(`pd.ui.cur.id === '${id}'`, t);
  /** The window can't be as narrow as a phone, so the game runs in a frame of a phone's size. */
  const open = async (w, h, state) => {
    await call('POST', at('url'), { url: AT + 'levels.json' });
    await top(
      `localStorage.clear(); localStorage.setItem('pepperdoku1', arguments[0]); document.body.style.margin = 0; document.body.innerHTML = '<iframe id="f" src="' + arguments[3] + '" style="border:0;display:block;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'`,
      JSON.stringify(state),
      w,
      h,
      AT,
    );
    await until(`!!window.pd && !!document.querySelector('#app.ready')`);
    await js(
      `window.errs = []; addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push(String(e.reason))); 0`,
    );
    await nap(1500);
  };
  const press = async (sel, twice) => {
    const p = await js(
        `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })()`,
      ),
      tap = [
        { type: 'pointerDown', button: 0 },
        { type: 'pointerUp', button: 0 },
      ];
    await call('POST', at('actions'), {
      actions: [
        {
          type: 'pointer',
          id: 'm',
          parameters: { pointerType: 'mouse' },
          actions: [{ type: 'pointerMove', duration: 0, x: p[0], y: p[1] }, ...tap, ...(twice ? tap : [])],
        },
      ],
    });
    await nap(80);
  };
  const put = async i => {
    const [x, y] = await js(
        `(() => { const r = document.querySelector('#cells').getBoundingClientRect(), n = pd.E.G.n; return [r.left + (${i} % n + .5) * r.width / n, r.top + ((${i} / n | 0) + .5) * r.height / n].map(Math.round); })()`,
      ),
      tap = [
        { type: 'pointerDown', button: 0 },
        { type: 'pointerUp', button: 0 },
      ];
    await call('POST', at('actions'), {
      actions: [
        {
          type: 'pointer',
          id: 'm',
          parameters: { pointerType: 'mouse' },
          actions: [{ type: 'pointerMove', duration: 0, x, y }, ...tap, ...tap],
        },
      ],
    });
    await nap(80);
  };
  const fits = async t => {
    await nap(500);
    await pic(t);
    const bad = await js(LOOK);
    ok(`${t} fits`, !bad.length, bad);
  };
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
    await call('POST', at('window/rect'), { x: 0, y: 0, width: 1450, height: 1150 });
    for (const [w, h] of [
      [390, 760],
      [320, 568],
      [844, 390],
      [768, 1000],
      [1280, 800],
    ]) {
      const t = `hc-${w}x${h}`,
        board = k => until(`pd.E.G?.mode === 'h' && pd.E.G.id.endsWith('.${k}') && !pd.E.G.won`).then(() => nap(700)),
        yes = async () => {
          await nap(330);
          await press('[data-sure=yes]');
        },
        sure = async i => {
          await put(i);
          await yes();
        },
        miss = async () => {
          const s = await js(SPOTS),
            N = await js('pd.E.G.n');
          return [...Array(N * N).keys()].find(i => !s.includes(i));
        };
      await open(w, h, base);
      await js(`pd.ui.go('hardcore'); 0`);
      await on('hardcore');
      await nap(500);
      await fits(t + '-start');
      await press('#hardcore .acts .go');
      await board(0);
      await put(await miss());
      ok(`${t} a double tap only asks`, await js(`!document.querySelector('#sure').hidden && !pd.E.G.lost`));
      await fits(t + '-ask');
      await press('[data-sure=no]');
      ok(`${t} and takes it back`, await js(`document.querySelector('#sure').hidden && !pd.E.G.lost && !pd.E.G.found`));
      for (const i of await js(SPOTS)) await sure(i);
      await on('end');
      await nap(900);
      await fits(t + '-cleared');
      await press('#end .acts .go');
      await board(1);
      await sure(await miss());
      await on('fallen');
      await nap(500);
      await fits(t + '-fallen');
      ok(`${t} the run ends after one`, (await js(`document.querySelector('#fallen .k').textContent`)) === '1');
      await js(`pd.ui.go('table', 'hard'); 0`);
      await on('table');
      await nap(700);
      await fits(t + '-list');
      ok(`${t} no errors`, !(await js('errs')).length, await js('errs'));
    }
  } catch (e) {
    fails++;
    console.log('FAIL', e.stack.split('\n').slice(0, 5).join('\n'));
    if (S) await pic('wk-failed').catch(() => {});
  }
  try {
    await call('DELETE', `/session/${S}`);
  } catch {}
  drv.kill();
  stand.kill();
  console.log(fails ? `hardcore-webkit: ${fails} of ${n} failed` : `hardcore-webkit: ${n} passed`);
  process.exit(fails ? 1 : 0);
})();
