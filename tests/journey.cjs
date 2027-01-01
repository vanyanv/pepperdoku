// The way from one board to the next: the treat row, the one piece of news, Pause, the way back after a pack, and Play while it waits. node journey.cjs. Browser: Chrome.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  { serve, save, boot } = require('./play-serve.cjs');
let fails = 0;
const ok = (n, c, more = '') => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(more));
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(+process.env.PORT || 8211),
    b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const stars = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 3]));
  const phone = async (lvl, treats, o = {}) => {
    const c = await b.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        reducedMotion: 'reduce',
      }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(
      s => {
        localStorage.pepperdoku1 ||= s;
      },
      save({
        lvl,
        stars: stars(lvl),
        join: { lvl: true, rare: 9, day: '' },
        met: { day: '', rush: 9, endless: 9, duel: 9, hard: 9 },
        jar: { on: true, was: treats, days: {} },
        packs: { seed: 'abcdef0123456789', keys: '', free: 0, log: '', more: '' },
        ...o,
      }),
    );
    await p.goto(web.url);
    await wait(400);
    await p.evaluate(boot);
    await wait(700);
    p.solve = async () => {
      await wait(700);
      await p.evaluate(async () => {
        const g = E.G;
        for (let r = 0; r < g.n; r++) {
          E.guess(r * g.n + parseInt(g.s[r], 36), false, true);
          await new Promise(f => setTimeout(f, 40));
        }
      });
      await p.waitForFunction(() => ui.cur.id === 'end', null, { timeout: 9000 });
      await wait(900);
    };
    p.win = async i => {
      await p.evaluate(i => E.play(i), i);
      await p.solve();
    };
    p.row = scr =>
      p.evaluate(s => {
        const t = document.querySelector(`${s} .treats`),
          n = q => t.querySelectorAll(q).length;
        return (
          t && {
            all: n('.cell'),
            on: n('.cell.on'),
            fresh: n('.cell.new'),
            ready: t.classList.contains('ready'),
            open: n('[data-open]'),
            shown: [...t.querySelectorAll('.cell')].filter(
              e => e.offsetWidth > 2 && e.offsetTop === t.querySelector('.cell').offsetTop,
            ).length,
            text: t.innerText.replace(/\s+/g, ' '),
          }
        );
      }, scr);
    p.acts = () =>
      p.evaluate(() => [...document.querySelectorAll('.scr:not([hidden]) .acts button')].map(e => e.innerText.trim()));
    p.labels = () => p.locator('#end .extras').allInnerTexts();
    p.done = async n => {
      ok(`${n}: no errors on the page`, !p.errs.length, p.errs);
      await c.close();
    };
    return p;
  };
  try {
    /* ---------- after a win ---------- */
    let p = await phone(1, 0, { intro: true });
    await p.win(1);
    ok('no treats before Cards is there', (await p.row('#end')) === null);
    await p.done('early');
    p = await phone(16, 8);
    await p.win(16);
    let r = await p.row('#end');
    ok(
      'fifteen cells, all on one line, ten of them gold, two new',
      r.all === 15 && r.shown === 15 && r.on === 10 && r.fresh === 2,
      r,
    );
    ok('and it says what is missing', /5 more for a pack/.test(r.text) && !r.open, r.text);
    ok('three buttons: play on, Share, Home', (await p.acts()).join() === 'Play level 18,Share,Home', await p.acts());
    ok('one label at most', (await p.labels()).length <= 1, await p.labels());
    await p.getByRole('button', { name: 'Home', exact: true }).tap();
    await wait(900);
    r = await p.row('#home');
    ok('home has the row from ten treats on', r && r.on === 10 && !r.ready, r);
    await p.tap('#home .treats');
    await wait(900);
    ok('a tap on it shows the packs', (await p.evaluate(() => ui.cur.id)) === 'packs');
    await p.done('win');
    p = await phone(16, 7);
    await p.evaluate(() => ui.home(0));
    await wait(500);
    ok('under ten home has no row', (await p.row('#home')) === null);
    await p.done('few');
    /* ---------- a pack, and on ---------- */
    p = await phone(16, 14, { tell: { pic: 4, best: -1 } });
    await p.win(16);
    r = await p.row('#end');
    ok('the fifteenth: Pack ready, and Open', r.ready && r.open === 1 && /Pack ready/.test(r.text), r);
    ok(
      'a picture that waited is told now, alone',
      (await p.labels()).length === 1 && /^New picture/.test((await p.labels())[0]),
      await p.labels(),
    );
    await p.tap('#end [data-open]');
    await wait(1200);
    const close = () => p.evaluate(() => [ui.cur.id, ui.cur.innerText.replace(/\s+/g, ' ')]);
    let k = await close();
    ok(
      'Open shows one pack close up, with its price and the way to all of them, and pays nothing yet',
      k[0] === 'packs' && /Open for 15/.test(k[1]) && /All packs/.test(k[1]) && /16 treats/.test(k[1]),
      k,
    );
    await p.tap('#packs .acts .go');
    await wait(1500);
    ok('its button opens it', (await p.evaluate(() => ui.cur.id)) === 'open', await close());
    await p.goBack();
    await wait(1800);
    const a = await p.acts();
    ok('after the pack the big button plays on', a[0] === 'Play level 18', a);
    await p.getByRole('button', { name: 'Play level 18' }).tap();
    await wait(1200);
    ok(
      'and it does',
      await p.evaluate(() => E.G && E.G.id === 17 && !document.querySelector('#play').hidden),
      await p.evaluate(() => E.G && E.G.id),
    );
    await p.done('pack');
    for (const [n, met, tell, want] of [
      ['a picture comes before a new way to play', {}, { pic: 4, best: -1 }, /^New picture/],
      ['which waits for the next win', {}, {}, /^New for you/],
    ]) {
      p = await phone(16, 3, { met, tell });
      await p.win(16);
      const l = await p.labels();
      ok(n, l.length === 1 && want.test(l[0]), l);
      await p.done(n);
    }
    p = await phone(16, 14);
    await p.win(16);
    await p.tap('#end [data-open]');
    await wait(1200);
    await p.evaluate(() => ui.goBack());
    await wait(900);
    r = await p.row('#end');
    ok(
      'the X of the close-up leads back to the win, with every treat',
      (await p.evaluate(() => ui.cur.id)) === 'end' && r.ready,
      r,
    );
    await p.tap('#end [data-open]');
    await wait(1200);
    await p.tap('#packs .acts .go');
    await wait(1500);
    await p.goBack();
    await wait(1800);
    await p
      .getByRole('button', { name: /close|back/i })
      .last()
      .tap();
    await wait(900);
    r = await p.row('#end');
    ok(
      'the X leads back to the win, and the row is up to date',
      (await p.evaluate(() => ui.cur.id)) === 'end' && r && !r.ready && r.on < 15,
      r,
    );
    await p.done('X');
    /* ---------- Pause ---------- */
    p = await phone(40, 0, { rush: { best: 6, runs: 3 }, endless: { n: 6, tier: 0, won: 2 } });
    const pause = async () => {
      await wait(1000);
      await p.tap('#pause');
      await wait(600);
      return p.innerText('#sheet');
    };
    for (const [n, go, word, tab] of [
      ['level', () => E.play(40), 'Home', 0],
      ['daily', () => E.playDaily(), 'Back to Daily', 1],
      ['Rush', () => E.rush(), 'Back to Modes', 2],
      ['Endless', () => E.playEndless(), 'Back to Modes', 2],
    ]) {
      await p.evaluate(go);
      await p.waitForFunction(() => E.G && ui.cur.id === 'play', null, { timeout: 9000 });
      const t = await pause();
      ok(`${n}: the way out says "${word}"`, t.includes(word) && (word === 'Home' || !/\bHome\b/.test(t)), t);
      ok(`${n}: Sound is a switch`, (await p.locator('#sheet [role=switch][data-a=sound]').count()) === 1);
      await p.tap('#sheet [data-a=home]');
      await wait(1300);
      ok(
        `${n}: and leads there`,
        await p.evaluate(
          i =>
            ui.cur.id === 'home' &&
            document.querySelectorAll('#index button')[i].getAttribute('aria-current') === 'page',
          tab,
        ),
        await p.evaluate(() => ui.cur.id),
      );
    }
    await p.evaluate(() => E.play(41));
    await pause();
    const before = await p.getAttribute('[data-a=sound]', 'aria-checked');
    await p.tap('[data-a=sound]');
    await wait(200);
    ok(
      'the switch turns sound off',
      before === 'true' &&
        (await p.getAttribute('[data-a=sound]', 'aria-checked')) === 'false' &&
        (await p.evaluate(() => !E.S.set.sound)),
    );
    await p.tap('[data-a=sound]');
    await wait(200);
    ok('and on again', await p.evaluate(() => !!E.S.set.sound));
    await p.tap('[data-a=go]');
    await wait(500);
    await p.evaluate(() => {
      const g = E.G;
      for (let i = 0; i < g.n; i++)
        if (parseInt(g.s[0], 36) !== i) {
          E.cross(i);
          break;
        }
    });
    await pause();
    await p.tap('[data-a=restart]');
    await wait(500);
    ok('Restart asks first', /Start this board again\?/.test(await p.innerText('#sheet')));
    const marks = () => p.evaluate(() => JSON.stringify([...(E.G.v || E.G.m || [])]).replace(/[^1-9]/g, '').length);
    await p.tap('[data-a=go]');
    await wait(500);
    await pause();
    await p.tap('[data-a=restart]');
    await wait(500);
    await p.tap('[data-a=yes]');
    await wait(700);
    ok(
      'and then the board is empty',
      (await marks()) === 0 && (await p.evaluate(() => ui.cur.id)) === 'play',
      await marks(),
    );
    await p.done('Pause');
    /* ---------- Play waits ---------- */
    p = await phone(40, 0);
    await p.evaluate(() => ui.home(0));
    await wait(500);
    const seen = await p.evaluate(async () => {
      const b = document.querySelector('.p-level .slab .go, .p-level .go, .p-level .press'),
        l = [];
      const o = new MutationObserver(() => l.push(b.textContent));
      o.observe(b, { childList: true, subtree: true, characterData: true });
      document.querySelector('.p-level .hit').click();
      await new Promise(r => setTimeout(r, 1500));
      return l;
    });
    ok(
      'a board that is there opens without a word',
      (await p.evaluate(() => ui.cur.id)) === 'play' && !seen.includes('Try again'),
      seen,
    );
    await p.done('Play');
    /* the board's own part comes late, and then not at all */
    for (const [n, act] of [
      [
        'late',
        async r => {
          await wait(2500);
          await r.continue();
        },
      ],
      [
        'never',
        async r => {
          await wait(2600);
          await r.abort();
        },
      ],
    ]) {
      const c = await b.newContext({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
          serviceWorkers: 'block',
        }),
        q = await c.newPage();
      let shut = true;
      await q.route(
        u => /\/play\.js/.test(u.pathname),
        r => (shut ? act(r) : r.continue()),
      );
      await q.addInitScript(
        s => {
          localStorage.pepperdoku1 ||= s;
        },
        save({ lvl: 40, stars: stars(40) }),
      );
      await q.goto(web.url);
      await wait(900);
      const go = q.locator('.p-level .hit'),
        word = () => go.innerText();
      await go.tap();
      await wait(500);
      ok(`${n}: Play says that it is getting it`, /Getting it/.test(await word()), await word());
      await wait(n === 'late' ? 3000 : 3200);
      if (n === 'late') ok('late: and then the board is there', await q.isVisible('#play'));
      else {
        ok('never: it says Try again', /Try again/.test(await word()), await word());
        shut = false;
        await wait(2800);
        await go.tap();
        await wait(1800);
        ok('never: and trying again works', await q.isVisible('#play'));
      }
      await c.close();
    }
  } catch (e) {
    fails++;
    console.log('FAIL', 'stopped', e.message.split('\n').slice(0, 3).join(' '));
  }
  await b.close();
  web.close();
  console.log(fails ? `${fails} FAILED` : 'all good');
  process.exit(fails ? 1 : 0);
})();
