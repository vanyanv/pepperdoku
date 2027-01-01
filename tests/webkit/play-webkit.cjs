// The board in WebKit, the engine Safari uses: sizes, large text, taps, holds, drags and the win. Needs Ubuntu's webkit2gtk-driver and xvfb.
// xvfb-run -a -s "-screen 0 1500x1500x24" node play-webkit.cjs   (SHOTS=folder keeps pictures, U=address a server that is already running)
const { spawn } = require('child_process'),
  fs = require('fs'),
  { serve, save, boot } = require('../lib/serve.cjs'),
  D = process.env.SHOTS,
  PORT = 4459;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0;
const ok = (n, c) => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n);
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(8145),
    drv = spawn('WebKitWebDriver', ['--port=' + PORT], { stdio: 'ignore' });
  await wait(900);
  let S;
  const call = async (m, p, b) => {
    const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: m, body: b ? JSON.stringify(b) : undefined }),
      j = await r.json();
    if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300));
    return j.value;
  };
  const top = (script, ...args) => call('POST', `/session/${S}/execute/sync`, { script, args }),
    js = (body, ...args) =>
      top(`const w = document.getElementById('f').contentWindow, d = w.document, E = w.E, ui = w.ui; ${body}`, ...args),
    pic = async n =>
      D && fs.writeFileSync(`${D}/${n}.png`, Buffer.from(await call('GET', `/session/${S}/screenshot`), 'base64'));
  const phone = async (W, H, big) => {
    // the window can't be as narrow as a phone, so the game runs in a frame of a phone's size
    await call('POST', `/session/${S}/url`, { url: web.url + 'levels.json' });
    await top(
      `localStorage.clear(); localStorage.setItem('pepperdoku1', arguments[0]); document.body.style.margin = 0; document.body.innerHTML = '<iframe id="f" style="border:0;display:block;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'; const f = document.getElementById('f'); window.errs = []; f.onload = () => { f.contentWindow.addEventListener('error', e => { if (e.message) errs.push(e.message); }); f.contentWindow.addEventListener('unhandledrejection', e => errs.push(String(e.reason))); }; f.src = arguments[3];`,
      save({ lvl: 9000, set: { fill: false, near: false } }),
      W,
      H,
      web.url,
    );
    await wait(1500);
    await js(
      `const s = d.createElement('script'); s.type = 'module'; s.textContent = '(' + arguments[0] + ')().then(() => { window.booted = 1; })'; d.head.append(s);`,
      boot.toString(),
    );
    for (let i = 0; i < 40 && !(await js('return w.booted')); i++) await wait(150);
    if (big)
      await js(
        `const s = d.createElement('style'); s.textContent = 'html{font-size:200%}'; d.head.append(s); ui.text();`,
      );
    const t = Date.now();
    await js('E.play(8999);');
    await wait(1300);
    while (!(await js(`return d.querySelector('#home').hidden`)) && Date.now() - t < 5000) await wait(50);
    if (process.env.LOUD) console.log('home put away after', Date.now() - t); // it goes once the board stands, later on a slow computer
  };
  const at = i =>
      js(
        `const r = d.querySelector('#board').getBoundingClientRect(), n = E.G.n, i = arguments[0]; return { x: Math.round(r.x + (i % n + .5) * r.width / n), y: Math.round(r.y + ((i / n | 0) + .5) * r.height / n) };`,
        i,
      ),
    st = i => js('return E.G.st[arguments[0]]', i),
    M = p => ({ type: 'pointerMove', duration: 0, ...p }),
    hand = async (...a) => {
      await call('POST', `/session/${S}/actions`, {
        actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: a }],
      });
      await wait(150);
    },
    down = { type: 'pointerDown', button: 0 },
    up = { type: 'pointerUp', button: 0 };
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
    await call('POST', `/session/${S}/window/rect`, { x: 0, y: 0, width: 1480, height: 1480 });
    for (const big of [false, true])
      for (const [W, H] of [
        [280, 653],
        [320, 568],
        [375, 667],
        [402, 874],
        [430, 932],
        [844, 390],
        [768, 1024],
        [1024, 1366],
        [1440, 900],
      ]) {
        const n = `${W}x${H}${big ? ' at 200 %' : ''}`;
        await phone(W, H, big);
        const look = () =>
          js(`const out = [], q = s => d.querySelector(s).getBoundingClientRect(), seen = [...d.querySelectorAll('.scr:not([hidden]) :is(button,#msg,#found,#name,#time,.slab b,.slab i,.extras>*,.earn>*)')].filter(e => e.offsetParent && w.getComputedStyle(e).visibility !== 'hidden');
        for (const e of seen) { const r = e.getBoundingClientRect(), id = (e.id || e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 18) + '"'; if (r.left < -1 || r.right > w.innerWidth + 1 || r.top < -1 || r.bottom > w.innerHeight + 1) out.push(id + ' is outside'); if (!e.matches('.poster') && e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push(id + ' is cut off ' + e.scrollWidth + '>' + e.clientWidth); if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) out.push(id + ' is small'); }
        if (ui.cur.id === 'play') { const c = q('.count'); if (q('#msg').bottom > c.bottom + 1 || q('#found').top < c.top - 1) out.push('the words don’t fit above the board'); const b = q('#board'), s = [...d.querySelectorAll('.r>.c')].at(-1).getBoundingClientRect(); if (Math.abs(b.width - b.height) > 1 || Math.abs(s.right - b.right) > 1.5 || Math.abs(s.bottom - b.bottom) > 1.5) out.push('the squares don’t fill the board'); } return out;`);
        await js(
          `const g = E.G; for (let y = 0; y < 2; y++) E.guess(y * g.n + parseInt(g.s[y], 36)); const m = d.querySelector('#msg'); m.textContent = 'She isn’t napping there. No found Pepper rules it out yet, so a hint may help.'; m.className = 'loud long';`,
        );
        await wait(150);
        let bad = await look();
        await pic(`wk-board-${n.replace(/ .*/, '-big')}`);
        ok(
          `${n}: the board fits, ${await js(`return d.querySelector('#board').clientWidth`)} wide ${bad.join(' | ')}`,
          !bad.length,
        );
        if (!big && W === 402) {
          const [a, z] = await js(
              'const g = E.G; return [...g.st.keys()].filter(i => !g.st[i] && parseInt(g.s[i / g.n | 0], 36) !== i % g.n)',
            ),
            home = await js('const g = E.G; return 3 * g.n + parseInt(g.s[3], 36)'),
            N = await js('return E.G.n');
          await hand(M(await at(a)), down, up);
          ok('a press crosses', (await st(a)) === 1);
          await hand(M(await at(home)), down, { type: 'pause', duration: 520 }, up);
          ok('holding places her', (await st(home)) === 2);
          const r0 = (N - 1) * N,
            p = await at(r0),
            q = await at(r0 + N - 1);
          await hand(M(p), down, M({ x: (p.x + q.x) >> 1, y: p.y }), M(q), up);
          ok('a drag crosses a row', await js('return E.G.st.slice(-E.G.n).every(v => v === 1)'));
          await js('E.undo()');
          ok('and one undo takes it back', await js('return E.G.st.slice(-E.G.n).every(v => v !== 1)'));
          await js('E.hint()');
          await wait(300);
          await pic('wk-hint');
          ok('a hint shows', await js(`return !!d.querySelector('.r>.tgt')`));
          await js('E.closeHint()');
          for (const l of ['c', 'b', 'a']) {
            await js(`d.querySelector('#pause').click()`);
            await wait(500);
            await js(`d.querySelector('[data-a=look]').click()`);
            await wait(400);
            await js(`d.querySelector('[data-look=${l}]').click()`);
            await wait(300);
            await js('ui.closeSheet()');
            await wait(500);
            await pic('wk-look-' + l);
            ok(`style ${l}`, (await js(`return d.querySelector('#play').dataset.b`)) === l);
          }
        }
        await js('const g = E.G; for (let y = 0; y < g.n; y++) E.guess(y * g.n + parseInt(g.s[y], 36));');
        await wait(2400);
        bad = await look();
        await pic(`wk-win-${n.replace(/ .*/, '-big')}`);
        ok(`${n}: the win fits ${bad.join(' | ')}`, (await js('return ui.cur.id')) === 'end' && !bad.length);
        const e = await top('return window.errs');
        ok(`${n}: no errors ${e}`, !e.length);
      }
  } catch (e) {
    ok(e.message, false);
  }
  try {
    await call('DELETE', `/session/${S}`);
  } catch {}
  drv.kill();
  web.close();
  console.log(fails ? `play-webkit FAILS ${fails}` : 'play-webkit all passed');
  process.exit(fails ? 1 : 0);
})();
