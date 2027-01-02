// Hardcore in the built game: a run on the device only, one with the real server, the list, and every screen on many sizes.
// OUT=/tmp/v node site/build.mjs && node tests/browser/hardcore.cjs /tmp/v     ONLY=guest,player,devices,lost,sizes runs some of it. SHOTS=folder keeps pictures. WEBKIT=1 plays in Safari's engine.
const { launch } = require('../lib/browser.cjs'),
  { openBuilt, button, spots, middle, doubleTap } = require('../lib/phone.cjs'),
  { picture } = require('../lib/pictures.cjs'),
  { signUp, signedIn } = require('../lib/players.cjs'),
  { report, runParts } = require('../lib/report.cjs'),
  { playing } = require('../lib/saves.cjs'),
  { startStand } = require('../lib/stand.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { ok, stopped, end } = report('hardcore', { quiet: true });
const base = playing({ lvl: 40, naps: 90 }),
  inside = (player, pals) => signedIn(base, player, pals);
let b, stand;
const player = (email, name) => signUp(stand, email, name);
async function phone(save, { P, ...context } = {}) {
  const p = await openBuilt(b, stand.url, { save, player: P, context });
  p.look = name => picture(p, name);
  p.press = words => button(p, words).tap();
  p.on2 = k =>
    p
      .waitForFunction(k => pd.E.G?.mode === 'h' && pd.E.G.id.endsWith('.' + k) && !pd.E.G.won, k, { timeout: 20000 })
      .then(() => nap(600));
  p.spots = () => spots(p);
  p.at = square => middle(p, square);
  p.dbl = square => doubleTap(p, square);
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
    await p.context().close();
  };
  return p;
}
/** A test plays faster than people do, so its runs would wait for a check. */
const free = () => stand.sql('update hardcore set odd = null');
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
    ok(
      'Pause says that the clock runs, and nothing waits',
      /The clock keeps running/.test(await p.textContent('#panel')) &&
        !/paused|waits/.test(await p.textContent('#panel')),
      await p.textContent('#panel'),
    );
    await p.tap('#panel [data-a=more]');
    await p.until('settings');
    await nap(500);
    await p.goBack();
    await p.until('play');
    await nap(500);
    ok(
      'More settings comes back to the board',
      (await p.found()) === 1 && /The clock keeps running/.test(await p.textContent('#panel')),
    );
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
    await p.evaluate(() => pd.ui.home(2));
    await nap(700);
    ok(
      'Modes says so, too',
      /Your clock is running/.test(await p.textContent('.bd.hard')),
      await p.textContent('.bd.hard'),
    );
    await p.evaluate(() => pd.ui.go('hardcore'));
    await p.until('hardcore');
    await nap(500);
    await p.press('Carry on');
    await p.on2(0);
    await p.tap('#lives');
    await nap(200);
    ok(
      'the heart says what it means',
      /^1 life left\. One wrong guess ends the run\./.test(await p.textContent('#msg')),
      await p.textContent('#msg'),
    );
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
  stand = await startStand(process.argv[2]);
  b = await launch({ engine: process.env.WEBKIT ? 'webkit' : 'chromium' });
  await runParts(PARTS, { stopped, together: true });
  await b.close();
  stand.stop();
  end();
})();
