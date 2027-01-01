// The frame of 2.0: home, menus, sheets, the way back, every screen size, large text and the start-up.
// Needs the page server on 8123, or U=address. SHOTS=folder keeps pictures. Browser: Chrome.
const { ok, run } = require('../lib/guest.cjs'),
  fs = require('fs'),
  D = process.env.SHOTS;
if (D) fs.mkdirSync(D, { recursive: true });
const SAVE = {
  seen: '99.0.0',
  lvl: 24,
  stars: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, i % 5 ? 3 : 2])),
  rush: { best: 11, runs: 4 },
  naps: 200,
};
const SIZES = [
    [280, 653],
    [280, 480],
    [320, 568],
    [375, 667],
    [402, 874],
    [430, 932],
    [844, 390],
    [667, 375],
    [768, 1024],
    [1024, 1366],
    [1440, 900],
  ],
  SCREENS = ['settings', 'privacy', 'hidden', 'levels', 'month', 'endless', 'pictures'];
const root = px => p =>
  p.addInitScript(px => {
    new MutationObserver((_, o) => {
      if (document.documentElement) {
        document.documentElement.style.fontSize = px + 'px';
        o.disconnect();
      }
    }).observe(document, { childList: true });
  }, px);
const cur = p => p.evaluate(async () => (await import('./ui/screens.js')).cur.id),
  wait = (p, ms = 450) => p.waitForTimeout(ms),
  go = async (p, id, ...a) => {
    await p.evaluate(
      async ([id, a]) => {
        await (await import('./ui/screens.js')).go(id, ...a);
      },
      [id, a],
    );
    await wait(p);
  };
/** What is cut off, too small to read or to press, or pushes the page sideways. */
const faults = p =>
  p.evaluate(() => {
    const out = [],
      W = innerWidth,
      H = innerHeight,
      sheet = document.querySelector('#sheet:not([hidden]) #panel'),
      scr = sheet || [...document.querySelectorAll('.scr')].find(s => !s.hidden && !s.inert);
    if (document.documentElement.scrollWidth > W) out.push('scrolls sideways');
    for (const e of scr.querySelectorAll('*')) {
      const r = e.getBoundingClientRect(),
        c = getComputedStyle(e),
        n = `${e.tagName} "${e.textContent.trim().slice(0, 20)}"`;
      if (!r.width || c.visibility === 'hidden' || e.closest('.kard,.vh,[aria-hidden=true]')) continue;
      if (e.closest('.poster') && !e.closest('.poster.on')) continue;
      if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) {
        if (parseFloat(c.fontSize) < 15) out.push('small text ' + n);
        const air = e.closest('.fit') ? 14 : 1;
        /* the empty side of a big letter */ if (r.left < -air || r.right > W + air) out.push('off the side ' + n);
        if (c.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) out.push('cut off ' + n);
      }
      if (e.matches('button,a,input') && (r.width < (W < 300 ? 39 : 43.5) || r.height < (H < 500 ? 38 : 43.5)))
        out.push(`small target ${r.width | 0}x${r.height | 0} ${n}`);
    }
    for (const s of sheet ? [] : scr.querySelectorAll(':scope>.slab,.poster.on .slab')) {
      const i = s.querySelector('i').getBoundingClientRect(),
        low = Math.min(
          H,
          ...[...document.querySelectorAll('#index,.scr:not([hidden])>.acts')]
            .filter(e => scr.contains(e))
            .map(e => e.getBoundingClientRect().top),
        );
      if (i.bottom > low + 1 && getComputedStyle(s).overflowY !== 'auto') out.push('the note is under the buttons');
    }
    return [...new Set(out)];
  });
run('shell', async open => {
  /* every size, plain and with text twice as large */
  for (const [w, h] of SIZES)
    for (const px of [16, 32]) {
      const p = await open(SAVE, { viewport: { width: w, height: h }, deviceScaleFactor: 1, pre: px > 16 && root(px) }),
        n = `${w}x${h}${px > 16 ? ' text 200 %' : ''}`,
        bad = [],
        look = async k => {
          for (const f of await faults(p)) bad.push(k + ': ' + f);
          if (D) await p.screenshot({ path: `${D}/${w}x${h}-${px}-${k}.png` });
        };
      if (px > 16)
        ok(
          `${n}: the text follows`,
          (await p.evaluate(() => getComputedStyle(document.querySelector('#app')).getPropertyValue('--tx').trim())) ===
            '2',
        );
      for (let i = 0; i < 6; i++) {
        await p.evaluate(i => document.querySelectorAll('#index button')[i].click(), i);
        await wait(p, 500);
        await look('home' + i);
      }
      await p.click('#more');
      await wait(p);
      await look('more');
      await p.keyboard.press('Escape');
      await wait(p, 250);
      for (const s of SCREENS) {
        await go(p, s);
        await look(s);
      }
      ok(
        `${n}: all fits${bad.length ? '\n     ' + bad.slice(0, 8).join('\n     ') : ''}`,
        !bad.length && !p.errs.length,
      );
      p.errs.length && console.log(p.errs);
      await p.context().close();
    }
  const p = await open(SAVE),
    txt = s => p.locator(s).innerText();
  /* the tabs, and swiping */
  await p.click('#index button:nth-child(4)');
  await wait(p, 600);
  ok(
    'a tab moves the posters',
    (await p.evaluate(() => {
      const g = document.querySelector('#pager');
      return Math.round(g.scrollLeft / g.clientWidth);
    })) === 3,
  );
  ok(
    'only the poster in view can be tabbed to',
    await p.evaluate(() =>
      [...document.querySelectorAll('#pager button')].every(b => (b.tabIndex === 0) === !!b.closest('.poster.on')),
    ),
  );
  await p.click('#index button:nth-child(1)');
  await wait(p, 600);
  /* the menu: focus in, focus back, Escape, tap outside */
  await p.click('#more');
  await wait(p);
  ok(
    'the focus goes into the menu',
    await p.evaluate(() => document.querySelector('#panel').contains(document.activeElement)),
  );
  for (let i = 0; i < 12; i++) await p.keyboard.press('Tab');
  ok('and stays there', await p.evaluate(() => document.querySelector('#panel').contains(document.activeElement)));
  await p.keyboard.press('Escape');
  await wait(p);
  ok(
    'Escape closes it and gives the focus back',
    await p.evaluate(() => document.querySelector('#sheet').hidden && document.activeElement.id === 'more'),
  );
  await p.click('#more');
  await wait(p);
  await p.mouse.click(190, 40);
  await wait(p);
  ok('so does a tap outside', await p.evaluate(() => document.querySelector('#sheet').hidden));
  /* the way back */
  await p.click('#more');
  await wait(p);
  await p.goBack();
  await wait(p);
  ok(
    'back closes the menu first',
    (await cur(p)) === 'home' && (await p.evaluate(() => document.querySelector('#sheet').hidden)),
  );
  await p.click('#more');
  await wait(p);
  await p.click('#panel [data-a=settings]');
  await wait(p, 700);
  ok('More leads to Settings', (await cur(p)) === 'settings');
  await p.click('#settings [role=tab]:last-child');
  await wait(p);
  await p.click('[data-k=privacy]');
  await wait(p);
  ok('and on to Privacy', (await cur(p)) === 'privacy');
  await p.goBack();
  await wait(p);
  ok('back leads to Settings', (await cur(p)) === 'settings');
  await p.goBack();
  await wait(p);
  ok('and then home', (await cur(p)) === 'home');
  await go(p, 'settings');
  await p.click('.scr:not([hidden]) > .corner');
  await wait(p);
  ok('the corner button too', (await cur(p)) === 'home');
  /* settings are kept */
  await go(p, 'settings');
  for (const k of ['large', 'calm', 'sound', 'music', 'buzz', 'clock']) {
    await p.click(`#settings [role=tab]:nth-child(${/sound|music|buzz/.test(k) ? 3 : k === 'clock' ? 2 : 1})`);
    await wait(p, 200);
    const b = p.locator(`[data-k=${k}]`),
      was = await b.getAttribute('aria-checked');
    await b.click();
    await wait(p, 340);
    ok(
      `${k} switches and is kept`,
      (await b.getAttribute('aria-checked')) !== was && String((await p.sv()).set[k]) !== was,
    );
  }
  ok('bigger text shows at once', await p.evaluate(() => document.querySelector('#app').classList.contains('large')));
  /* levels */
  await go(p, 'levels');
  ok('the next level is on the screen', await p.locator('.nums .cur').isVisible());
  await p.locator('.nums .far').first().click({ force: true });
  await wait(p, 200);
  ok('a closed level says why', /Solve level 25 first/.test(await txt('#toast')) && (await cur(p)) === 'levels');
  await p.locator('#levels [data-find]').click();
  await wait(p);
  await p.fill('#panel input', '12345');
  await p.keyboard.press('Enter');
  await wait(p);
  ok('a level can be looked up', await p.locator('[data-n="12344"].here').isVisible());
  await p.locator('#levels .acts button:not(.ar)').click();
  await wait(p);
  ok('and My level comes back', await p.locator('.nums .cur').isVisible());
  /* the calendar */
  await go(p, 'month');
  const m0 = await txt('#month .slab b');
  await p.click('[data-go="-1"]');
  await wait(p);
  ok('the month before', (await txt('#month .slab b')) !== m0);
  await go(p, 'month', '2026-01');
  ok(
    'nothing before the first daily',
    (await p.locator('[data-day="2026-01-04"]').count()) === 0 &&
      (await p.locator('[data-go="-1"]').getAttribute('aria-disabled')) === 'true',
  );
  await p.click('[data-day="2026-01-05"]');
  await wait(p, 1500);
  ok('a late day opens its board', (await cur(p)) === 'play');
  await p.goBack();
  await wait(p, 700);
  ok(
    'back pauses the board first',
    (await cur(p)) === 'play' && (await p.evaluate(() => !document.querySelector('#sheet').hidden)),
  );
  await p.click('#panel [data-a=home]');
  await wait(p, 700);
  ok('and Home leaves it', (await cur(p)) === 'home');
  /* endless */
  await go(p, 'endless');
  await p.locator('#endless .acts .go').click();
  await p.waitForTimeout(2500);
  ok('endless makes a board', (await cur(p)) === 'play');
  ok('no errors', !p.errs.length);
  if (p.errs.length) console.log(p.errs);
  await p.context().close();
  /* the biggest board, and less motion */
  const b = await open(SAVE, { viewport: { width: 280, height: 653 } });
  await go(b, 'endless');
  await b.locator('[data-e=n][data-v="12"]').click();
  await b.locator('#endless .acts .go').click();
  await b.waitForFunction(() => document.querySelector('#play')?.hidden === false, null, { timeout: 15000 });
  await wait(b, 500); // plain, because a promise counts as true here
  ok(
    '12 by 12, also on the narrowest phone',
    (await b.evaluate(async () => (await import('./state/game.js')).E.G.n)) === 12 &&
      (await b.evaluate(() => {
        const n = document.querySelector('#name');
        return n.scrollWidth <= n.clientWidth + 1;
      })),
  );
  const still = () =>
    b.evaluate(async () => {
      const u = await import('./ui/screens.js'),
        c = document.documentElement.classList;
      return u.calm.matches && !u.moves.on && c.contains('calm') && !c.contains('mx');
    });
  await b.evaluate(async () => (await import('./ui/screens.js')).home(0));
  await go(b, 'settings');
  await b.click('[data-k=calm]');
  await wait(b);
  ok('less motion counts at once', await still());
  await b.reload();
  await wait(b, 1500);
  ok('and after a new start', (await still()) && (await b.evaluate(() => document.getAnimations().length)) === 0);
  await go(b, 'settings');
  await b.click('[data-k=calm]');
  await wait(b);
  ok('and goes away again', !(await still()) && !b.errs.length);
  await b.context().close();
  /* two quick taps, and petting */
  const q = await open(SAVE);
  await q.mouse.dblclick(195, 750 - 60);
  await wait(q, 1500);
  ok('two quick taps open one board', (await cur(q)) === 'play' && !q.errs.length);
  await q.evaluate(async () => (await import('./ui/screens.js')).home(0));
  await wait(q, 800);
  await q.mouse.move(195, 470);
  await q.mouse.down();
  await wait(q, 700);
  ok('holding her makes her purr', (await q.locator('.poster.petted').count()) === 1);
  await q.mouse.up();
  await wait(q, 500);
  ok('and doesn’t start a board', (await cur(q)) === 'home');
  await q.context().close();
  /* a new player, and reduced motion */
  const f = await open({}, { mail: true, reducedMotion: 'reduce' });
  await f.waitForTimeout(1500);
  ok('a new player is greeted', (await cur(f)) === 'hello' && !f.errs.length);
  await f.context().close();
  /* a module that can't be loaded, and storage that is full */
  const o = await open(SAVE, { pre: p => p.route(/menus/, r => r.abort()) });
  await o.click('#more');
  await wait(o, 800);
  ok(
    'says so when a part can’t load',
    /did not load/.test(await o.locator('#toast').innerText()) && (await cur(o)) === 'home',
  );
  await o.unroute(/menus/);
  await o.waitForTimeout(200);
  await o.click('#more');
  await wait(o, 1200);
  ok('and the next tap tries again', await o.evaluate(() => !document.querySelector('#sheet').hidden));
  await o.context().close();
  const s = await open(SAVE, {
    pre: p =>
      p.addInitScript(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException('full', 'QuotaExceededError');
        };
      }),
  });
  await wait(s, 1200);
  ok('says so when nothing can be saved', /isn’t saving/.test(await s.locator('#toast').innerText()));
  await s.context().close();
});
