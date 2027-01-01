// 1v1 in WebKit, the engine Safari uses: practice on several sizes, and a race against somebody in Chrome with the real server. Needs Ubuntu's webkit2gtk-driver and xvfb.
// OUT=/tmp/v node site/build.mjs && xvfb-run -a -s "-screen 0 1500x1200x24" node tests/webkit/duel-webkit.cjs /tmp/v     ONLY=friends skips the sizes. SHOTS=folder keeps pictures
const path = require('path'),
  fs = require('fs'),
  { spawn } = require('child_process'),
  { chromium } = require('playwright'),
  PORT = +process.env.PORT || 8180,
  WD = 4481,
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
async function player(email, name) {
  const pg = (await post('account', { do: 'code', email, over13: true })).headers.get('set-cookie').split(';')[0],
    r = await post('account', { do: 'enter', email, otp: '123456', over13: true }, pg),
    c = r.headers.get('set-cookie').split(';')[0],
    first = await r.json();
  await post('account', { do: 'name', name }, c);
  return { email, name, c, rev: first.rev, board: async b => (await post('board', b, c)).json() };
}
const base = { seen: '99.0.0', age: { ok: true, under: 0 }, lvl: 12, naps: 40, join: { lvl: true, rare: 3, day: '' } },
  inside = P => ({
    ...base,
    me: { key: '', name: P.name },
    acct: { on: true, email: P.email, rev: P.rev, near: true, dirty: true, pals: 1 },
  });
const SPOTS = `[...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36))`;
/** Text that is too small, buttons that are too small, and anything outside the screen. */
const LOOK = `(() => { const out = [], W = innerWidth, H = innerHeight; for (const e of pd.ui.cur.querySelectorAll('button,.slab b,.slab i,#word,.says,#score,.rec,.tag,.lane b,small')) { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || e.closest('.list') && r.bottom > H) continue; const name = (e.className || e.tagName) + ' "' + e.textContent.slice(0, 20) + '"'; if (r.left < -1 || r.right > W + 1 || r.top < -1 || !e.closest('.list') && r.bottom > H + 1) out.push('outside: ' + name); if (parseFloat(c.fontSize) < 15) out.push('small text: ' + name); if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) out.push('small button: ' + name); if (e.scrollWidth > e.clientWidth + 2 && e.matches('button:not(.pickb):not(.poster),#word,#score,.tag')) out.push('cut off: ' + name); } return out; })()`;
const BARE = fs.mkdtempSync('/tmp/duel-wk-') + '/v';
fs.cpSync(process.argv[2], BARE, { recursive: true }); // without its headers: they forbid the frame
(async () => {
  const stand = spawn(process.execPath, [path.join(__dirname, '../lib/stand.mjs'), PORT, BARE], {
      env: { ...process.env, DUEL: '1' },
      stdio: 'ignore',
    }),
    drv = spawn('WebKitWebDriver', ['--port=' + WD], { stdio: 'ignore' });
  let S, b;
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
    on = (id, t) => until(`pd.ui.cur.id === '${id}'`, t),
    race = k => until(`pd.E.G?.mode === 'v' && pd.E.G.id === ${k} && !pd.E.G.won`).then(() => nap(500));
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
    },
    win = async (k = 0) => {
      for (const i of (await js(SPOTS)).slice(k)) await put(i);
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
    for (const [w, h] of process.env.ONLY === 'friends'
      ? []
      : [
          [390, 760],
          [320, 568],
          [844, 390],
          [768, 1000],
          [1280, 800],
        ]) {
      const t = `wk-${w}x${h}`;
      await open(w, h, { ...base, duel: { n: 6, tier: 0 } });
      await js(`pd.ui.go('rivals'); 0`);
      await on('rivals');
      await nap(900);
      await fits(t + '-rivals');
      await press('[data-id=p-sleepy]');
      await on('versus');
      await fits(t + '-ready');
      await press('#versus .acts button:nth-child(2)');
      await nap(900);
      ok(`${t} surprise`, await js(`!!document.querySelector('#versus .pickb b').textContent.match(/^\\d+ by/)`));
      await press('#versus .pickb');
      await fits(t + '-board');
      await js(
        `pd.E.S.duel.n = 6; document.querySelector('#panel [data-t="2"]').click(); document.querySelector('#panel [data-a=ok]').click(); 0`,
      );
      await nap(300);
      await press('#versus .acts .go');
      await until(`!!document.querySelector('#versus.versus')`);
      await nap(700);
      await fits(t + '-versus');
      await race(1);
      const spots = await js(SPOTS),
        N = await js('pd.E.G.n'),
        wrong = [...Array(N * N).keys()].find(i => !spots.includes(i));
      await put(spots[0]);
      await put(wrong);
      ok(
        `${t} stuck after a wrong guess`,
        /Next time: 10 seconds/.test(await js(`document.querySelector('#word').textContent`)),
      );
      await fits(t + '-race');
      await nap(5200);
      await win(1);
      await on('round');
      await fits(t + '-round');
      await race(2);
      await win();
      await on('end');
      ok(`${t} won`, /You win/.test(await js(`document.querySelector('#end').textContent`)));
      await fits(t + '-end');
      ok(`${t} no errors`, !(await js('errs')).length, await js('errs'));
    }
    const A = await player('a@example.com', 'Moon Whisker'),
      B = await player('b@example.com', 'Tuna Tornado');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const Z = await player('z@example.com', 'Tuna Nap');
    await Z.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: Z.name, yes: true });
    b = await chromium.launch();
    const c = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
    });
    await c.addCookies([
      { name: 'pd', value: A.c.split('=')[1], domain: 'localhost', path: '/api', httpOnly: true, sameSite: 'Strict' },
    ]);
    await c.addInitScript(
      s => {
        localStorage.pepperdoku1 ||= s;
      },
      JSON.stringify({ ...inside(A), duel: { n: 6, tier: 0 } }),
    );
    const a = await c.newPage();
    await a.goto(AT);
    await a.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    await nap(1500);
    await call('POST', at('url'), { url: AT + 'levels.json' });
    B.rev = await call('POST', at('execute/async'), {
      script: `const done = arguments[1], post = b => fetch('/api/account', { method: 'POST', body: JSON.stringify({ email: arguments[0], over13: true, ...b }) }).then(r => r.json()); post({ do: 'code' }).then(() => post({ do: 'enter', otp: '123456' })).then(j => done(j.rev), e => done('ERR ' + e))`,
      args: [B.email],
    });
    /* signs in by itself: the driver can't set this cookie */ await open(390, 760, inside(B));
    await nap(1500);
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .up:not(.bot)', { timeout: 9000 });
    await a.tap('#rivals .up:not(.bot)');
    await a.waitForFunction(() => pd.ui.cur.id === 'versus');
    await nap(400);
    await a.tap('#versus .acts .go');
    await until(`!!document.querySelector('#panel .duelask')`, 25000);
    await nap(500);
    await pic('wk-invite');
    await press('#panel [data-a=y]');
    const there = k =>
      a.waitForFunction(k => pd.E.G?.mode === 'v' && pd.E.G.id === k && !pd.E.G.won, k, { timeout: 20000 });
    await Promise.all([race(1), there(1)]);
    ok('Chrome and WebKit get the same board', (await js('pd.E.G.r')) === (await a.evaluate(() => pd.E.G.r)));
    await win(0);
    await a.waitForFunction(() => pd.ui.cur.id === 'round', null, { timeout: 9000 });
    await on('round');
    ok('the round is theirs', /yours/.test(await js(`document.querySelector('#round .slab').textContent`)));
    await Promise.all([race(2), there(2)]);
    await win(0);
    await on('end');
    await nap(900);
    await pic('wk-friend-end');
    ok(
      'WebKit wins against Chrome',
      /2–0/.test(await js(`document.querySelector('#end').textContent`)),
      await js(`document.querySelector('#end').textContent`),
    );
    ok('no errors in the race', !(await js('errs')).length, await js('errs'));
    // and a friend who is asleep: a run left in WebKit, raced later through the server alone
    await js(`pd.ui.go('rivals'); 0`);
    await until(`/Asleep[1-9]/.test(document.querySelector('#rivals .halves')?.textContent)`, 15000);
    await nap(600);
    await js(
      `document.querySelector('#rivals .off')||document.querySelector('#rivals [role=tab]:nth-child(2)').click(); 0`,
    );
    await nap(500);
    await js(
      `[...document.querySelectorAll('#rivals [data-id]')].find(e => /Tuna Nap/.test(e.textContent)).click(); 0`,
    );
    await on('versus');
    await fits('wk-nap-ready');
    ok(
      'WebKit: ready for one who sleeps',
      /asleep/.test(await js(`document.querySelector('#versus .slab').textContent`)),
    );
    await press('#versus .acts .go');
    await race(1);
    await put((await js(SPOTS))[0]);
    await fits('wk-nap-run');
    await win(1);
    await on('end');
    await nap(900);
    await fits('wk-nap-saved');
    ok('WebKit: the run is saved', /Run saved/.test(await js(`document.querySelector('#end').textContent`)));
    const left = (await Z.board({ do: 'rivals' })).friends[0].theirs;
    ok('and waits for them', left?.n === 8, left);
    await Z.board({ do: 'runtake', race: left.race });
    await Z.board({ do: 'raceleave', race: left.race });
    /* the page opens on the tab it was left on, and the news of a run is on the first */
    await js(`pd.ui.go('rivals'); document.querySelector('#rivals [role=tab]')?.click(); 0`);
    await until(`/won\\. \\+5 treats/.test(document.querySelector('#rivals').textContent)`, 15000).then(
      () => ok('WebKit: the win is told and paid', true),
      () => ok('WebKit: the win is told and paid', false),
    );
    await fits('wk-nap-told');
  } catch (e) {
    fails++;
    console.log('FAIL', e.stack.split('\n').slice(0, 5).join('\n'));
    if (S) await pic('wk-failed').catch(() => {});
  }
  try {
    await call('DELETE', `/session/${S}`);
  } catch {}
  await b?.close();
  drv.kill();
  stand.kill();
  console.log(fails ? `duel-webkit: ${fails} of ${n} failed` : `duel-webkit: ${n} passed`);
  process.exit(fails ? 1 : 0);
})();
