// Hardcore in the built game: a run on the device only, one with the real server, the list, and every screen on many sizes.
// OUT=/tmp/v node site/build.mjs && node tests/browser/hardcore.cjs /tmp/v     ONLY=guest,player,devices,lost,sizes runs some of it. SHOTS=folder keeps pictures. WEBKIT=1 plays in Safari's engine.
const path = require('path'),
  fs = require('fs'),
  { spawn } = require('child_process'),
  play = require('playwright'),
  PORT = +process.env.PORT || 8190,
  AT = `http://localhost:${PORT}/`,
  ONLY = process.env.ONLY?.split(','),
  D = process.env.SHOTS;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0,
  n = 0;
const nap = ms => new Promise(r => setTimeout(r, ms)),
  ok = (t, c, x = '') => {
    n++;
    if (!c) fails++;
    if (!c || process.env.LOUD) console.log(c ? 'ok  ' : 'FAIL', t, c ? '' : JSON.stringify(x));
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
const base = { seen: '99.0.0', age: { ok: true, under: 0 }, lvl: 40, naps: 90, join: { lvl: true, rare: 3, day: '' } },
  inside = (P, pals = 1) => ({
    ...base,
    me: { key: '', name: P.name },
    acct: { on: true, email: P.email, rev: P.rev, near: true, dirty: true, pals },
  });
let b;
async function phone(state, { P, ...o } = {}) {
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
    ...o,
  });
  if (P)
    await c.addCookies([
      { name: 'pd', value: P.c.split('=')[1], domain: 'localhost', path: '/api', httpOnly: true, sameSite: 'Strict' },
    ]);
  await c.addInitScript(s => {
    if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = s;
  }, JSON.stringify(state));
  const p = await c.newPage();
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(AT);
  await p.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
  await nap(1500);
  p.until = (id, t = 12000) => p.waitForFunction(i => pd.ui.cur.id === i, id, { timeout: t });
  p.look = f => (D ? p.screenshot({ path: path.join(D, f + '.png') }) : null);
  p.press = t =>
    p
      .locator('.scr:not([hidden]):not(.away) button:visible, #panel button:visible')
      .filter({ hasText: t })
      .last()
      .tap();
  p.on2 = k =>
    p
      .waitForFunction(k => pd.E.G?.mode === 'h' && pd.E.G.id.endsWith('.' + k) && !pd.E.G.won, k, { timeout: 20000 })
      .then(() => nap(600));
  p.spots = () => p.evaluate(() => [...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36)));
  p.at = async i => {
    const N = await p.evaluate(() => pd.E.G.n),
      r = await p.locator('#cells').boundingBox();
    return [r.x + (((i % N) + 0.5) * r.width) / N, r.y + ((((i / N) | 0) + 0.5) * r.height) / N];
  };
  p.dbl = async i => {
    const [x, y] = await p.at(i);
    await p.touchscreen.tap(x, y);
    await p.touchscreen.tap(x, y);
    await nap(60);
  };
  p.sure = async i => {
    await p.dbl(i);
    await nap(320);
    await p.tap('[data-sure=yes]');
    await nap(80);
  };
  p.win = async (k = 0) => {
    for (const i of (await p.spots()).slice(k)) await p.sure(i);
  };
  p.found = () => p.evaluate(() => pd.E.G.found);
  p.asks = () => p.isVisible('#sure');
  p.wrong = async () => {
    const S = await p.spots(),
      N = await p.evaluate(() => pd.E.G.n);
    return [...Array(N * N).keys()].find(i => !S.includes(i));
  };
  p.done = async t => {
    ok(`${t}: no errors`, !p.errs.length, p.errs);
    await c.close();
  };
  return p;
}
const free = () => fetch(AT + 'api/seed', { method: 'POST', body: JSON.stringify(['update hardcore set odd = null']) }); // a test plays faster than people do, so its runs would wait for a check
const PARTS = {
  async guest() {
    const p = await phone(base);
    await p.evaluate(() => pd.ui.home(2));
    await nap(600);
    await p.look('home');
    await p.tap('.bd.hard');
    await p.until('hardcore');
    await nap(500);
    await p.look('start');
    await p.press('Start');
    await p.on2(0);
    await p.look('board');
    ok(
      'seven by seven, one life, no help',
      (await p.evaluate(() => pd.E.G.n)) === 7 &&
        (await p.locator('#lives svg').count()) === 1 &&
        !(await p.isVisible('#hint')) &&
        !(await p.isVisible('#find')),
    );
    const S = await p.spots(),
      w = await p.wrong();
    await p.dbl(w);
    ok('a double tap only asks', (await p.asks()) && (await p.evaluate(() => !pd.E.G.lost && !pd.E.G.found)));
    await p.look('ask');
    ok('its cross is gone again', (await p.evaluate(i => pd.E.G.st[i], w)) === 0);
    await nap(320);
    await p.tap('[data-sure=no]');
    ok('not yet: nothing happened', !(await p.asks()) && (await p.evaluate(() => !pd.E.G.lost)));
    await p.dbl(w);
    await nap(320);
    const [x, y] = await p.at(S[3]);
    await p.touchscreen.tap(x, y);
    await nap(500);
    ok('a tap elsewhere takes the question back', !(await p.asks()) && (await p.evaluate(() => !pd.E.G.lost)));
    await nap(400);
    await p.touchscreen.tap(x, y);
    await nap(400);
    const [hx, hy] = await p.at(S[0]);
    await p.dbl(S[0]);
    await p.tap('[data-sure=yes]');
    ok('the first moment doesn’t count', await p.asks());
    await nap(320);
    await p.tap('[data-sure=yes]');
    await nap(200);
    ok('found', (await p.found()) === 1);
    ok('no crosses by themselves', (await p.evaluate(() => [...pd.E.G.st].filter(v => v === 1).length)) === 0);
    await p.tap('#pause');
    await nap(400);
    await p.look('pause');
    ok('no way to restart', !/Restart/.test(await p.textContent('#panel')));
    await p.keyboard.press('Escape');
    await nap(400);
    await p.reload();
    await p.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    await nap(1200);
    await p.evaluate(() => pd.ui.go('hardcore'));
    await p.until('hardcore');
    await nap(500);
    ok(
      'the open board waits, its clock runs',
      /Board 1 is open/.test(await p.textContent('#hardcore .slab')),
      await p.textContent('#hardcore .slab'),
    );
    await p.press('Carry on');
    await p.on2(0);
    ok('what was found is still there', (await p.found()) === 1);
    await p.win(1);
    await p.until('end');
    await nap(1300);
    await p.look('cleared');
    ok(
      'one down',
      /One down/.test(await p.textContent('#end')) && /Board 2 is 7 by 7/.test(await p.textContent('#end')),
      await p.textContent('#end'),
    );
    ok(
      'two treats',
      (await p.evaluate(() => Object.values(pd.E.S.jar.days).reduce((t, d) => t + d[1], 0))) === 2,
      await p.evaluate(() => pd.E.S.jar.days),
    );
    await p.press('Rest');
    await p.until('hardcore');
    await nap(500);
    await p.look('waits');
    ok('the run waits', /Your run waits/.test(await p.textContent('#hardcore .slab')));
    await p.press('New run');
    await nap(400);
    await p.look('anew');
    await p.press('Keep this one');
    await nap(300);
    await p.press('Carry on');
    await p.on2(1);
    ok(
      'the clock goes on from there',
      await p.evaluate(() => /^0:0[1-9]|0:[1-5]\d/.test(document.querySelector('#time').textContent)),
      await p.textContent('#time'),
    );
    await p.win();
    await p.until('end');
    await nap(900);
    await p.press('Keep going');
    await p.on2(2);
    ok('eight by eight from the third', (await p.evaluate(() => pd.E.G.n)) === 8);
    await p.sure(await p.wrong());
    await p.until('fallen');
    await nap(700);
    await p.look('fallen');
    ok(
      'the run is over after two',
      /The run is over/.test(await p.textContent('#fallen')) &&
        (await p.textContent('#fallen .k')) === '2' &&
        (await p.locator('#fallen .was .guess').count()) === 1,
    );
    await p.press('Start again');
    await p.on2(0);
    await p.sure(await p.wrong());
    await p.until('fallen');
    await nap(500);
    ok('the best stays', /2 boards/.test(await p.textContent('#fallen .sum p')), await p.textContent('#fallen .sum p'));
    await p.press('Home');
    await p.until('home');
    await p.evaluate(() => pd.E.play());
    await p.until('play');
    await nap(400);
    ok(
      'a level afterwards is a level',
      (await p.isVisible('#hint')) &&
        (await p.locator('#lives svg').count()) === 3 &&
        !(await p.evaluate(() => document.querySelector('#play').classList.contains('hc'))),
    );
    await p.done('guest');
  },
  async player() {
    const A = await player('a@example.com', 'Moon Whisker'),
      B = await player('b@example.com', 'Tuna Tornado');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const [a, z] = await Promise.all([phone(inside(A), { P: A }), phone(inside(B), { P: B })]);
    await a.evaluate(() => pd.ui.go('table', 'hard'));
    await a.until('table');
    await nap(1200);
    await a.look('list-empty');
    await a.press('Start a run');
    await a.until('hardcore');
    await nap(600);
    await a.press('Start');
    await a.on2(0);
    await a.win();
    await a.until('end');
    await nap(700);
    await a.press('Keep going');
    await a.on2(1);
    await a.win();
    await a.until('end');
    await nap(500);
    await a.press('Rest');
    await z.evaluate(() => pd.ui.go('hardcore'));
    await z.until('hardcore');
    await nap(600);
    await z.press('Start');
    await z.on2(0);
    await z.win();
    await z.until('end');
    await nap(700);
    await z.press('Keep going');
    await z.on2(1);
    const S = await z.spots();
    await z.sure(S[0]);
    await nap(400);
    await z.context().setOffline(true);
    await z.sure(S[1]);
    ok('goes on without a connection', (await z.found()) === 2);
    await nap(600);
    await z.context().setOffline(false);
    await nap(3500);
    ok(
      'and what was found arrives',
      (await z.evaluate(() => pd.E.S.hard.sent.have)) === 2,
      await z.evaluate(() => pd.E.S.hard.sent),
    );
    await z.reload();
    await z.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    await nap(1200);
    await z.evaluate(() => pd.ui.go('hardcore'));
    await z.until('hardcore');
    await nap(900);
    await z.press('Carry on');
    await z.on2(1);
    ok('back on the same board', (await z.found()) === 2);
    await free();
    await z.sure(await z.wrong());
    await z.until('fallen');
    await nap(1500);
    await z.look('fallen-friend');
    ok(
      'says the place among friends',
      /2nd among your friends/.test(await z.textContent('#fallen .sum p')),
      await z.textContent('#fallen .sum p'),
    );
    await z.press('Leaderboard');
    await z.until('table');
    await nap(1500);
    await z.look('list');
    const t = await z.textContent('#table');
    ok(
      'the list has both, the longer run first',
      t.indexOf('Moon Whisker') < t.indexOf('Tuna Tornado') && /2nd/.test(t),
      t.slice(0, 400),
    );
    ok('Hardcore is chosen', (await z.locator('#table .seg.four [aria-pressed=true]').textContent()) === 'Hardcore');
    await z.evaluate(() => pd.ui.go('how'));
    await z.until('how');
    await nap(500);
    await z.look('how');
    ok('how it counts is about runs', /Boards 1 and 2/.test(await z.textContent('#how')));
    await a.done('friend a');
    await z.done('friend b');
  },
  async devices() {
    // the same player on two phones
    const A = await player('d@example.com', 'Moon Twins'),
      [a, z] = await Promise.all([phone(inside(A, 0), { P: A }), phone(inside(A, 0), { P: A })]);
    await a.evaluate(() => pd.ui.go('hardcore'));
    await a.until('hardcore');
    await nap(600);
    await a.press('Start');
    await a.on2(0);
    await z.evaluate(() => pd.ui.go('hardcore'));
    await z.until('hardcore');
    await nap(900);
    await z.press('Carry on');
    await z.on2(0);
    const S = await a.spots();
    ok('the same board on both', (await z.evaluate(() => pd.E.G.r)) === (await a.evaluate(() => pd.E.G.r)));
    await a.sure(S[0]);
    await a.sure(S[1]);
    await nap(500);
    await z.sure(S[2]);
    await z.until('hardcore');
    await nap(700);
    ok(
      'the other phone hears that it isn’t up to date',
      /3 of 7 found/.test(await z.textContent('#hardcore .slab')),
      await z.textContent('#hardcore .slab'),
    );
    await z.press('Carry on');
    await z.on2(0);
    ok('and goes on with everything that was found', (await z.found()) === 3);
    await z.sure(await z.wrong());
    await z.until('fallen');
    await a.sure(S[3]);
    await a.until('hardcore');
    await nap(700);
    ok(
      'over on one is over on both',
      /How many boards/.test(await a.textContent('#hardcore .slab')),
      await a.textContent('#hardcore .slab'),
    );
    await a.done('first phone');
    await z.done('second phone');
  },
  async lost() {
    // closed right after a guess that never arrived
    const A = await player('c@example.com', 'Moon Boots'),
      p = await phone(inside(A, 0), { P: A });
    await p.evaluate(() => pd.ui.go('hardcore'));
    await p.until('hardcore');
    await nap(600);
    await p.press('Start');
    await p.on2(0);
    const w = await p.wrong();
    await p.context().setOffline(true);
    await p.sure(w);
    await nap(200);
    await p.context().setOffline(false);
    await p.reload();
    await p.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    await nap(1000);
    await p.evaluate(() => pd.ui.go('hardcore'));
    await p.until('hardcore');
    await nap(1500);
    ok(
      'a wrong guess isn’t forgotten by closing the page',
      /How many boards/.test(await p.textContent('#hardcore .slab')) && !(await p.evaluate(() => pd.E.S.hard.sent.id)),
      await p.textContent('#hardcore .slab'),
    );
    await p.done('lost');
  },
  async sizes() {
    const all = [
        [390, 844],
        [320, 568],
        [360, 640],
        [844, 390],
        [667, 375],
        [768, 1024],
        [1280, 800],
        [430, 932, 1],
      ],
      one = async ([w, h, large]) => {
        const p = await phone({ ...base, set: { large: !!large } }, { viewport: { width: w, height: h } }),
          at = `${w}x${h}${large ? '-large' : ''}`,
          fits = async (id, q) => {
            await nap(500);
            await p
              .waitForFunction(
                () => {
                  const l = [...pd.ui.cur.querySelectorAll('.acts button')];
                  return l.every(e => e.getBoundingClientRect().bottom <= innerHeight + 1);
                },
                null,
                { timeout: 4000 },
              )
              .catch(() => {});
            /* until the buttons have slid in */ await p.look(`${at}-${id}`);
            const bad = await p.evaluate(q => {
              const out = [],
                s = q ? document.querySelector(q) : pd.ui.cur,
                W = innerWidth,
                H = innerHeight,
                on = e => e.checkVisibility({ visibilityProperty: true });
              for (const e of s.querySelectorAll('button')) {
                if (!on(e)) continue;
                const r = e.getBoundingClientRect();
                if (r.width < 43.5 || r.height < 43.5)
                  out.push(`small ${e.textContent.trim().slice(0, 20)} ${r.width | 0}x${r.height | 0}`);
                if (r.left < -1 || r.right > W + 1 || (r.bottom > H + 1 && !e.closest('.list')))
                  out.push('outside ' + e.textContent.trim().slice(0, 20));
                if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && !/^\d+$/.test(e.textContent.trim()))
                  out.push('cut ' + e.textContent.trim().slice(0, 20));
              }
              for (const e of s.querySelectorAll('b,small,p,i,span,div')) {
                if (
                  ![...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) ||
                  !on(e) ||
                  e.closest('svg,.vh,.fit')
                )
                  continue;
                const r = e.getBoundingClientRect();
                if (!r.width) continue;
                if (parseFloat(getComputedStyle(e).fontSize) < 15)
                  out.push(`tiny ${e.textContent.trim().slice(0, 20)}`);
                if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1)
                  out.push('off ' + e.textContent.trim().slice(0, 20));
              }
              return out;
            }, q);
            ok(`${at} ${id} fits`, !bad.length, bad.slice(0, 6));
          };
        await p.evaluate(() => pd.ui.home(2));
        await p.until('home');
        await nap(400);
        await p.look(`${at}-home`);
        await p.evaluate(() => pd.ui.go('hardcore'));
        await p.until('hardcore');
        await fits('start');
        ok(
          `${at} the start page needs no scrolling`,
          await p.evaluate(() =>
            [...document.querySelectorAll('#hardcore .list')].every(e => e.scrollHeight <= e.clientHeight + 1),
          ),
        );
        await p.press('Start');
        await p.on2(0);
        await fits('board');
        await p.dbl(await p.wrong());
        await fits('ask');
        ok(
          `${at} the question doesn’t cover the board`,
          await p.evaluate(() => {
            const a = document.querySelector('#sure').getBoundingClientRect(),
              c = document.querySelector('#cells').getBoundingClientRect();
            return a.top >= c.bottom - 1 || a.left >= c.right - 1;
          }),
        );
        ok(
          `${at} its words fit`,
          await p.evaluate(() => {
            const s = document.querySelector('#sure'),
              t = s.querySelector('p').getBoundingClientRect(),
              d = s.querySelector('div').getBoundingClientRect();
            return t.bottom <= d.top + 1;
          }),
        );
        await p.tap('[data-sure=yes]');
        await p.until('fallen');
        await fits('fallen');
        await p.press('Start again');
        await p.on2(0);
        await p.win();
        await p.until('end');
        await nap(700);
        await fits('cleared');
        await p.press('Rest');
        await p.until('hardcore');
        await fits('waits');
        await p.done(at);
      };
    for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map(one));
  },
};
(async () => {
  const s = spawn(process.execPath, [path.join(__dirname, '../lib/stand.mjs'), PORT, process.argv[2]], {
    env: { ...process.env, DUEL: '1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 80; i++) {
    if ((await fetch(AT + 'api/board', { method: 'POST', body: '{}' }).catch(() => ({ status: 503 }))).status !== 503)
      break;
    await nap(250);
  }
  b = await play[process.env.WEBKIT ? 'webkit' : 'chromium'].launch();
  await Promise.all(
    Object.keys(PARTS)
      .filter(k => !ONLY || ONLY.includes(k))
      .map(async k => {
        try {
          await PARTS[k]();
        } catch (e) {
          fails++;
          console.log('FAIL', k, e.stack.split('\n').slice(0, 7).join('\n'));
        }
      }),
  );
  await b.close();
  s.kill();
  console.log(fails ? `hardcore: ${fails} of ${n} failed` : `hardcore: ${n} passed`);
  process.exit(fails ? 1 : 0);
})();
