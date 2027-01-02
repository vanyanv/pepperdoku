// The way from one board to the next: what a win brought, the treat row, the one piece of news, Pause, the way back after a pack, and Play while it waits.
// node tests/browser/journey.cjs
const paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { openPhone } = require('../lib/phone.cjs'),
  { report } = require('../lib/report.cjs'),
  { save, threeStars } = require('../lib/saves.cjs'),
  { serve } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { ok, stopped, end } = report('journey');
(async () => {
  const web = await serve(),
    b = await launch();
  /** o: more of the save. napping: points and the daily as with a server, one that is never there. */
  const phone = async (lvl, treats, o = {}, napping) => {
    const p = await openPhone(b, web.url, {
      save: save({
        lvl,
        stars: threeStars(lvl),
        join: { lvl: true, rare: 9, day: '' },
        met: { day: '', rush: 9, endless: 9, duel: 9, hard: 9 },
        jar: { on: true, was: treats, days: {} },
        packs: { seed: 'abcdef0123456789', keys: '', free: 0, log: '', more: '' },
        ...o,
      }),
      napping,
      settle: [400, 0],
      context: { reducedMotion: 'reduce' },
    });
    await nap(700);
    p.solve = async () => {
      await nap(700);
      await p.evaluate(async () => {
        const g = E.G;
        for (let r = 0; r < g.n; r++) {
          E.guess(r * g.n + parseInt(g.s[r], 36), false, true);
          await new Promise(f => setTimeout(f, 40));
        }
      });
      await p.waitForFunction(() => ui.cur.id === 'end', null, { timeout: 9000 });
      await nap(900);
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
      await p.context().close();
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
    await nap(900);
    r = await p.row('#home');
    ok('home has the row from ten treats on', r && r.on === 10 && !r.ready, r);
    await p.tap('#home .treats');
    await nap(900);
    ok('a tap on it shows the packs', (await p.evaluate(() => ui.cur.id)) === 'packs');
    await p.done('win');
    p = await phone(16, 7);
    await p.evaluate(() => ui.home(0));
    await nap(500);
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
    await nap(1200);
    const close = () => p.evaluate(() => [ui.cur.id, ui.cur.innerText.replace(/\s+/g, ' ')]);
    const k = await close();
    ok(
      'Open shows one pack close up, with its price and the way to all of them, and pays nothing yet',
      k[0] === 'packs' && /Open for 15/.test(k[1]) && /All packs/.test(k[1]) && /16 treats/.test(k[1]),
      k,
    );
    await p.tap('#packs .acts .go');
    await nap(1500);
    ok('its button opens it', (await p.evaluate(() => ui.cur.id)) === 'open', await close());
    await p.goBack();
    await nap(1800);
    const a = await p.acts();
    ok('after the pack the big button plays on', a[0] === 'Play level 18', a);
    await p.getByRole('button', { name: 'Play level 18' }).tap();
    await nap(1200);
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
    await nap(1200);
    await p.evaluate(() => ui.goBack());
    await nap(900);
    r = await p.row('#end');
    ok(
      'the X of the close-up leads back to the win, with every treat',
      (await p.evaluate(() => ui.cur.id)) === 'end' && r.ready,
      r,
    );
    await p.tap('#end [data-open]');
    await nap(1200);
    await p.tap('#packs .acts .go');
    await nap(1500);
    await p.goBack();
    await nap(1800);
    await p
      .getByRole('button', { name: /close|back/i })
      .last()
      .tap();
    await nap(900);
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
      await nap(1000);
      await p.tap('#pause');
      await nap(600);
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
      await nap(1300);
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
    await nap(200);
    ok(
      'the switch turns sound off',
      before === 'true' &&
        (await p.getAttribute('[data-a=sound]', 'aria-checked')) === 'false' &&
        (await p.evaluate(() => !E.S.set.sound)),
    );
    await p.tap('[data-a=sound]');
    await nap(200);
    ok('and on again', await p.evaluate(() => !!E.S.set.sound));
    await p.tap('[data-a=go]');
    await nap(500);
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
    await nap(500);
    ok('Restart asks first', /Start this board again\?/.test(await p.innerText('#sheet')));
    const marks = () => p.evaluate(() => JSON.stringify([...(E.G.v || E.G.m || [])]).replace(/[^1-9]/g, '').length);
    await p.tap('[data-a=go]');
    await nap(500);
    await pause();
    await p.tap('[data-a=restart]');
    await nap(500);
    await p.tap('[data-a=yes]');
    await nap(700);
    ok(
      'and then the board is empty',
      (await marks()) === 0 && (await p.evaluate(() => ui.cur.id)) === 'play',
      await marks(),
    );
    await p.done('Pause');
    /* ---------- the phone's back, Settings and the hearts ---------- */
    p = await phone(
      40,
      0,
      { hints: 6, finds: 4, rush: { best: 6, runs: 3 }, endless: { n: 8, tier: 2, won: 2 } },
      true,
    );
    const where = () => p.evaluate(() => ui.cur.id),
      sheet = () => p.evaluate(() => (document.querySelector('#sheet').hidden ? '' : panel.innerText)),
      back = async () => {
        await p.goBack();
        await nap(1100);
      },
      onBoard = async (go, arg) => {
        await p.evaluate(go, arg);
        await p.waitForFunction(() => E.G && ui.cur.id === 'play', null, { timeout: 9000 });
        await nap(1000);
      },
      hearts = async () => {
        await p.tap('#lives');
        await nap(300);
        return p.innerText('#msg');
      },
      board = () => p.evaluate(() => [...E.G.st].join('')),
      wrong = () =>
        p.evaluate(() => {
          const g = E.G;
          E.guess(
            [...g.st.keys()].find(i => !g.bad[i] && g.st[i] !== 2 && parseInt(g.s[(i / g.n) | 0], 36) !== i % g.n),
            false,
            true,
          );
        });
    await onBoard(() => E.play(40));
    await wrong();
    await nap(1500);
    let t = await hearts();
    ok('the hearts say what is left, and what happens then', /^2 lives left\. With none left, you start/.test(t), t);
    await p.evaluate(() => [0, 1, 2, 3].forEach(i => E.G.st[i] || E.cross(i)));
    const marked = await board();
    await back();
    t = await sheet();
    ok('back on a board is Pause', /is paused/.test(t) && (await where()) === 'play', t);
    ok('which says how much help there is', /You have 6 hints and 4 finds\./.test(t), t);
    await p.tap('[data-a=more]');
    await p.waitForFunction(() => ui.cur.id === 'settings', null, { timeout: 9000 });
    await nap(900);
    const stood = await p.evaluate(() => E.elapsed());
    ok(
      'More settings opens the page at Board',
      (await p.innerText('#settings [role=tab][aria-selected=true]')) === 'Board',
      await p.innerText('#settings'),
    );
    await p.locator('#settings [role=tab]').last().tap();
    await p.tap('#settings [data-k=news]');
    await p.waitForFunction(() => ui.cur.id === 'news', null, { timeout: 9000 });
    await nap(700);
    await back();
    t = await p.innerText('#settings [role=tab][aria-selected=true]');
    ok('a page opened from another tab leads back to that tab', t === 'Help', t);
    ok('where the clock stands still', (await p.evaluate(() => E.elapsed())) === stood);
    await back();
    ok(
      'and back from there is the same board, paused',
      (await where()) === 'play' && /is paused/.test(await sheet()) && (await board()) === marked,
      [await where(), await sheet()],
    );
    await back();
    ok(
      'back once more goes home, and the board waits',
      (await where()) === 'home' && (await p.evaluate(() => E.S.cur.j?.st.replace('3', '1'))) === marked, // 3: a cross of a wrong guess
      await where(),
    );
    await p.evaluate(() => {
      E.S.set.large = true;
      E.emit('set', 'large');
      E.emit('chosen');
    });
    await p.setViewportSize({ width: 320, height: 568 });
    await onBoard(() => E.playDaily());
    await back();
    t = await p.evaluate(() => panel.scrollHeight - panel.clientHeight);
    ok('its Pause fits on a small phone with bigger text', t <= 1, t);
    await p.evaluate(() => {
      E.S.set.large = false;
      E.emit('chosen');
    });
    await p.setViewportSize({ width: 390, height: 844 });
    t = await sheet();
    ok(
      'the daily’s clock keeps running, and Pause says so',
      /The clock keeps running/.test(t) && /5 minutes at most/.test(t) && !/paused|waits/.test(t),
      t,
    );
    await back();
    await onBoard(() => E.rush());
    t = await hearts();
    ok('Rush has other words for its heart', /One wrong guess ends the run\./.test(t), t);
    await back();
    await back();
    ok('and back twice doesn’t end a rush', (await where()) === 'play' && (await p.evaluate(() => !!E.R)));
    await wrong();
    await p.waitForFunction(() => ui.cur.id === 'end', null, { timeout: 9000 });
    await nap(900);
    t = await p.evaluate(() => [
      document.querySelectorAll('#end .lastb svg').length,
      document.querySelector('#end .lastb p')?.innerText,
      document.querySelector('#end .poster').getAttribute('aria-label'),
    ]);
    ok('a rush ends with the board of the wrong guess', t[0] === 1 && !!t[1] && /Your last guess: row/.test(t[2]), t);
    /* ---------- Endless ---------- */
    await onBoard(() => E.playEndless(true));
    t = await hearts();
    ok('Endless has another end, too', /With none left, you get a new board\./.test(t), t);
    await p.evaluate(() => E.cross([...E.G.st.keys()].find(i => !E.G.st[i])));
    const waits = await p.evaluate(() => E.G.id);
    const endless = async () => {
        await p.evaluate(() => ui.home(2));
        await nap(900);
        await p.evaluate(() => ui.go('endless'));
        await p.waitForFunction(() => ui.cur.id === 'endless', null, { timeout: 9000 });
        await nap(700);
      },
      lime = () => p.locator('#endless .acts .go').allInnerTexts();
    await endless();
    ok('the board that waits is the main button', (await lime()).join() === 'Carry on, 8 by 8', await lime());
    await p.tap('#endless [data-e=n][data-v="6"]');
    await nap(300);
    ok('until another size is picked', (await lime()).join() === 'New 6 by 6', await lime());
    await p.tap('#endless [data-e=n][data-v="8"]');
    await p.tap('#endless [data-e=tier][aria-checked=false]');
    await nap(300);
    ok('or another kind', (await lime()).join() === 'New 8 by 8', await lime());
    await p.tap('#endless .acts .go');
    await nap(500);
    t = await sheet();
    ok('a new one asks first', /Your 8 by 8 isn’t finished/.test(t), t);
    await p.tap('#sheet [data-a=n]');
    await nap(400);
    ok('Keep keeps it', (await p.evaluate(() => E.S.cur.e?.id)) === waits && (await where()) === 'endless');
    await p.tap('#endless .acts .go');
    await nap(500);
    await p.tap('#sheet [data-a=y]');
    await p.waitForFunction(() => E.G && ui.cur.id === 'play', null, { timeout: 15000 });
    ok('New board takes its place', (await p.evaluate(() => E.G.id)) !== waits);
    await p.done('Back, Settings, Endless');
    /* ---------- what a win says it brought ---------- */
    p = await phone(41, 0, { hints: 5, finds: 2 }, true);
    const note = () => p.innerText('#end .slab i'),
      miss = async k => {
        for (; k; k--) {
          await nap(700);
          await wrong();
        }
      },
      play = async (level, misses) => {
        await onBoard(i => E.play(i), level);
        await miss(misses);
        await p.solve();
        return note();
      };
    t = await play(41, 0);
    ok('points, treats and a hint are said together', /20 points, 2 treats and a hint for you\./.test(t), t);
    await p.tap('#end .acts .go');
    await p.waitForFunction(() => E.G && ui.cur.id === 'play', null, { timeout: 9000 });
    await nap(700);
    t = await p.innerText('#msg');
    ok('and the next board says it where it can be read', /hint/i.test(t), t);
    await miss(1);
    await p.solve();
    ok('one mistake', /^1 mistake\. 10 points and 1 treat for you\./.test(await note()), await note());
    t = await play(43, 2);
    ok('two mistakes, no points', /^2 mistakes: no points\. 1 treat for you\./.test(t), t);
    t = await play(6, 0);
    ok('a board of before says that it pays nothing', /Played again, so no treats\./.test(t), t);
    t = await p.acts();
    ok('and leads to the next new one, or to all', t[0] === 'Play level 45' && t.includes('All levels'), t);
    await p.getByRole('button', { name: 'All levels' }).tap();
    await p.waitForFunction(() => ui.cur.id === 'levels', null, { timeout: 9000 });
    await play(8, 1);
    t = await p.acts();
    ok('after a mistake there is Play again', t[0] === 'Play level 45' && t.includes('Play again'), t);
    ok('with one lime button', (await p.locator('#end .acts .go').count()) === 1);
    await p.getByRole('button', { name: 'Play again' }).tap();
    await p.waitForFunction(() => E.G && ui.cur.id === 'play', null, { timeout: 9000 });
    ok('which is that board', (await p.evaluate(() => E.G.id)) === 8, await p.evaluate(() => E.G.id));
    await nap(700);
    const old = await p.evaluate(() => new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10));
    await onBoard(d => E.playLate(d), old);
    const date = new Date(old + 'T12:00:00Z').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    ok('an old puzzle has its date over the board', (await p.innerText('#name')).includes(date), [
      date,
      await p.innerText('#name'),
    ]);
    await p.solve();
    ok('and says that it brings no treats', /Old puzzles bring no treats\./.test(await note()), await note());
    await p.evaluate(() => {
      for (const what of ['share', 'canShare']) Object.defineProperty(navigator, what, { value: undefined });
    });
    await play(44, 0);
    await p.getByRole('button', { name: 'Share', exact: true }).tap();
    await nap(1500);
    ok('Share it has an X', /Share it/.test(await sheet()) && (await p.isVisible('#panel .x')), await sheet());
    await p.tap('#panel .x');
    await nap(500);
    ok('which closes it', !(await sheet()) && (await where()) === 'end');
    await p.done('what a win brought');
    /* ---------- Play waits ---------- */
    p = await phone(40, 0);
    await p.evaluate(() => ui.home(0));
    await nap(500);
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
          await nap(2500);
          await r.continue();
        },
      ],
      [
        'never',
        async r => {
          await nap(2600);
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
        u => u.pathname === paths.url('board'),
        r => (shut ? act(r) : r.continue()),
      );
      await q.addInitScript(
        s => {
          localStorage.pepperdoku1 ||= s;
        },
        save({ lvl: 40, stars: threeStars(40) }),
      );
      await q.goto(web.url);
      await nap(900);
      const go = q.locator('.p-level .hit'),
        word = () => go.innerText();
      await go.tap();
      await nap(500);
      ok(`${n}: Play says that it is getting it`, /Getting it/.test(await word()), await word());
      await nap(n === 'late' ? 3000 : 3200);
      if (n === 'late') ok('late: and then the board is there', await q.isVisible('#play'));
      else {
        ok('never: it says Try again', /Try again/.test(await word()), await word());
        shut = false;
        await nap(2800);
        await go.tap();
        await nap(1800);
        ok('never: and trying again works', await q.isVisible('#play'));
      }
      await c.close();
    }
  } catch (e) {
    stopped('journey', e);
  }
  await b.close();
  web.close();
  end();
})();
