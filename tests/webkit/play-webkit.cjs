// The board in WebKit, the engine Safari uses: sizes, large text, taps, holds, drags and the win. Needs Ubuntu's webkit2gtk-driver and xvfb.
// xvfb-run -a -s "-screen 0 1500x1500x24" node tests/webkit/play-webkit.cjs     SHOTS=folder keeps pictures, U=address uses a server that is already running
const paths = require('../paths.cjs'),
  { boot } = require('../lib/in-the-page.cjs'),
  { report } = require('../lib/report.cjs'),
  { save } = require('../lib/saves.cjs'),
  { serve } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { startWebKit } = require('../lib/webkit.cjs'),
  { ok, stopped, end } = report('play-webkit');
(async () => {
  const web = await serve(),
    webkit = await startWebKit({ width: 1480, height: 1480 }),
    { run: top, picture: pic } = webkit;
  const js = (body, ...args) =>
    top(`const w = document.getElementById('f').contentWindow, d = w.document, E = w.E, ui = w.ui; ${body}`, ...args);
  const phone = async (W, H, big) => {
    // the window can't be as narrow as a phone, so the game runs in a frame of a phone's size
    await webkit.goto(web.url + 'data/levels.json');
    await top(
      `localStorage.clear(); localStorage.setItem('pepperdoku1', arguments[0]); document.body.style.margin = 0; document.body.innerHTML = '<iframe id="f" style="border:0;display:block;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'; const f = document.getElementById('f'); window.errs = []; f.onload = () => { f.contentWindow.addEventListener('error', e => { if (e.message) errs.push(e.message); }); f.contentWindow.addEventListener('unhandledrejection', e => errs.push(String(e.reason))); }; f.src = arguments[3];`,
      save({ lvl: 9000, set: { fill: false, near: false } }),
      W,
      H,
      web.url,
    );
    await nap(1500);
    await js(
      `w.MODULES = arguments[1]; const s = d.createElement('script'); s.type = 'module'; s.textContent = '(' + arguments[0] + ')().then(() => { window.booted = 1; })'; d.head.append(s);`,
      boot.toString(),
      paths.urls(),
    );
    for (let i = 0; i < 40 && !(await js('return w.booted')); i++) await nap(150);
    if (big)
      await js(
        `const s = d.createElement('style'); s.textContent = 'html{font-size:200%}'; d.head.append(s); ui.text();`,
      );
    const t = Date.now();
    await js('E.play(8999);');
    await nap(1300);
    while (!(await js(`return d.querySelector('#home').hidden`)) && Date.now() - t < 5000) await nap(50);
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
      await webkit.call('POST', 'actions', {
        actions: [{ type: 'pointer', id: 'm', parameters: { pointerType: 'mouse' }, actions: a }],
      });
      await nap(150);
    },
    down = { type: 'pointerDown', button: 0 },
    up = { type: 'pointerUp', button: 0 };
  try {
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
        await nap(150);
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
          await nap(300);
          await pic('wk-hint');
          ok('a hint shows', await js(`return !!d.querySelector('.r>.tgt')`));
          await js('E.closeHint()');
          for (const l of ['c', 'b', 'a']) {
            await js(`d.querySelector('#pause').click()`);
            await nap(500);
            await js(`d.querySelector('[data-a=look]').click()`);
            await nap(400);
            await js(`d.querySelector('[data-look=${l}]').click()`);
            await nap(300);
            await js('ui.closeSheet()');
            await nap(500);
            await pic('wk-look-' + l);
            ok(`style ${l}`, (await js(`return d.querySelector('#play').dataset.b`)) === l);
          }
        }
        await js('const g = E.G; for (let y = 0; y < g.n; y++) E.guess(y * g.n + parseInt(g.s[y], 36));');
        await nap(2400);
        bad = await look();
        await pic(`wk-win-${n.replace(/ .*/, '-big')}`);
        ok(`${n}: the win fits ${bad.join(' | ')}`, (await js('return ui.cur.id')) === 'end' && !bad.length);
        const e = await top('return window.errs');
        ok(`${n}: no errors ${e}`, !e.length);
      }
  } catch (e) {
    stopped('the test', e);
  }
  await webkit.stop();
  web.close();
  end();
})();
