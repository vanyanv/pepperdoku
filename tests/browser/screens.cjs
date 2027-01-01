// The screens of game/screens.css: the board's number and strip, the menu's tiles, Treats, Levels and the three rows on Friends.
// PORT for the page server, 8212 if not given. Browser: Chrome.
const { serve, boot, sized } = require('../lib/serve.cjs'),
  S = serve(+process.env.PORT || 8212);
process.env.U = S.url;
const { ok, run } = require('../lib/guest.cjs'),
  nap = ms => new Promise(r => setTimeout(r, ms)),
  SAVE = { lvl: 9000, naps: 300, stars: { 0: 3 }, join: { lvl: true, rare: 9, day: '' } };
const HINT = 'She’s napping here, so her row, column, color and the squares around her are out. This reminder is free.';
const say = (p, t) =>
    p.evaluate(t => {
      const m = document.querySelector('#msg');
      m.textContent = t;
      m.className = t.length > 58 ? 'loud long' : t.length > 38 ? 'mid' : '';
    }, t),
  rect = (p, s) =>
    p.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    }, s);
run('screens', async open => {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [280, 653],
    [844, 390],
    [1280, 800],
  ]) {
    const at = `${width}x${height}`,
      p = await open(SAVE, { viewport: { width, height } });
    await p.evaluate(boot);
    for (const n of [7, 10, 12]) {
      const i = await p.evaluate(sized, [n, 200]);
      await p.evaluate(i => E.play(i), i);
      await nap(1300);
      await p.evaluate(() => {
        const g = E.G;
        for (let y = 0; y < g.n - 1; y++) E.guess(y * g.n + parseInt(g.s[y], 36));
      });
      await nap(300);
      ok(`${at}: ${n - 1} of ${n}`, (await p.textContent('#found')) === `${n - 1} of ${n}`);
      const f = await rect(p, '#found'),
        c = await rect(p, '.count'),
        was = await rect(p, '#board'),
        s = await rect(p, '#say'),
        a = await rect(p, '#found b'),
        o = await rect(p, '#found span');
      ok(
        `${at}: the number is on the screen, over the strip`,
        f.x >= c.x && f.r <= c.r && a.y >= c.y - 6 && a.b <= s.y + 8 && o.b <= s.y + 6 && a.h > o.h * 0.5,
      );
      ok(
        `${at}: the strip is as wide as its column and stands on the board or the tools`,
        Math.abs(s.w - c.w) < 1 && Math.abs(s.b - c.b) < 1,
      );
      await say(p, HINT);
      await nap(450);
      /* a new line slides in */ const now = await rect(p, '#board'),
        l = await rect(p, '#say'),
        m = await rect(p, '#msg');
      ok(
        `${at}: a long hint makes the strip higher, not the board lower`,
        l.h > s.h && Math.abs(now.y - was.y) < 1.5 && Math.abs(now.w - was.w) < 1,
      );
      ok(`${at}: and all of it is seen`, m.y >= c.y && m.b <= l.b && l.y >= c.y - 1);
      await p.evaluate(() => {
        E.quit();
        ui.home(0);
      });
      await nap(300);
    }
    ok(`${at}: no cat marks`, !(await p.$('#pips')));
    await p.click('#more');
    await nap(600);
    ok(
      `${at}: four tiles`,
      (await p.$$eval('.tile', l => l.map(e => e.dataset.a).join())) === 'levels,month,pictures,who',
    );
    ok(
      `${at}: every word of the menu is inside its button`,
      await p.$$eval('.tile,.quiets .btn', l =>
        l.every(b => {
          const r = b.getBoundingClientRect();
          return (
            r.height >= 44 &&
            [...b.querySelectorAll('b,small,span')].every(e => {
              const q = document.createRange();
              q.selectNodeContents(e);
              const t = q.getBoundingClientRect();
              return t.left >= r.left && t.right <= r.right + 1 && t.bottom <= r.bottom + 1;
            })
          );
        }),
      ),
    );
    await p.click('#panel .x');
    await nap(300);
    ok(`${at}: ✕ closes it`, await p.$eval('#sheet', e => e.hidden));
    ok(`${at}: no errors`, !p.errs.length);
    await p.context().close();
  }
  {
    const p = await open({ ...SAVE, lvl: 14, stars: {} });
    await p.evaluate(boot);
    await p.evaluate(() => ui.go('treats'));
    await nap(700);
    const n = await p.evaluate(async () => (await import('/state/collection/collection.js')).cards.treats);
    ok('Treats: the poster is the player’s own number', (await p.textContent('#treats .fit')) === String(n));
    ok(
      'five rows of one shape',
      await p.$$eval(
        '#treats .pay',
        l => l.length >= 5 && l.every(e => e.children[0].matches('b') && e.querySelector('small')),
      ),
    );
    ok(
      'the next step is lime',
      (await p.textContent('#treats .go')).trim() === (n >= 15 ? 'Open a pack' : 'Play level 15'),
    );
    await p.evaluate(() => ui.go('levels'));
    await nap(700);
    ok('Levels: the next one is lime', (await p.textContent('#levels .go')).trim() === 'Play level 15');
    ok('one picture sleeps behind them', (await p.locator('.nums .nap').count()) === 1);
    await p.click('[data-find]');
    await nap(400);
    ok('a level can be looked up from the top', await p.isVisible('#panel input'));
    await p.keyboard.press('Escape');
    await nap(400);
    await p.click('#levels .go');
    await p.waitForFunction(() => E.G?.id === 14);
    ok('and it plays', true);
    await p.context().close();
  }
  {
    const rows = [
      ['Maya', 460, 'pirate'],
      ['Tester', 425, ''],
      ['Leo', 420, 'bee'],
      ['<b>Pim', 300, 'nothing'],
    ].map(([name, points, wear], i) => ({
      rank: i + 1,
      name,
      points,
      wear,
      levels: 9,
      perfect: 3,
      me: name === 'Tester',
    }));
    const p = await open(
      { ...SAVE, me: { name: 'Tester' }, acct: { on: true, email: 't@example.com', points: 425, pals: 3 } },
      { reducedMotion: 'reduce' },
    );
    await p.route(
      u => u.href.split(/[?#]/)[0] === S.url,
      async r => {
        const a = await r.fetch();
        return r.fulfill({
          response: a,
          body: (await a.text()).replace(
            '<meta charset="utf-8">',
            '<meta charset="utf-8"><meta name="pd-api" content="api/board">',
          ),
        });
      },
    );
    let list = rows;
    await p.route('**/api/**', r =>
      r.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          rows: list,
          me: list.find(r => r.me),
          of: 4,
          friends: [],
          asks: [],
          sent: [],
        }),
      }),
    );
    await p.reload();
    await nap(1000);
    const again = () =>
        p
          .evaluate(async () => {
            const { E } = await import('/state/game.js'),
              ui = await import('/ui/screens.js');
            E.S.acct.pals = 3;
            await (await import('/screens/home/home.js')).standing(true);
            ui.home(5);
          })
          .then(() => nap(500)),
      read = () => p.$$eval('.trio .tr', l => l.map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
    await again();
    ok('Friends: three rows, the player among them', (await read()) === '1 Maya 460 | 2 You 425 | 3 Leo 420');
    ok(
      'their own is white',
      (await p.$eval('.tr.me', e => getComputedStyle(e).backgroundColor)) === 'rgb(255, 255, 255)',
    );
    list = [rows[0], rows[2], { ...rows[3], rank: 3 }, { ...rows[1], rank: 4, points: 5 }];
    await again();
    ok(
      'and at the end of the list, too, with a name as it was typed',
      (await read()) === '2 Leo 420 | 3 <b>Pim 300 | 4 You 5' ||
        (await read()) === '3 Leo 420 | 3 <b>Pim 300 | 4 You 5',
    );
    ok('no errors', !p.errs.length);
    await p.context().close();
  }
});
