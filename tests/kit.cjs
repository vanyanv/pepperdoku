// The buttons in ui/styles/buttons.css: lime is one button on a screen or none, closing is never lime, picked is white, Hardcore is violet, and every state of a button looks its own.
// Needs the page server on 8123, or U=address. Browser: Chrome.
const { ok, run } = require('./lib.cjs'),
  SAVE = { lvl: 24, naps: 300, stars: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, 3])) },
  LIME = 'rgb(220, 236, 58)',
  VIOLET = { light: 'rgb(165, 120, 255)', dark: 'rgb(154, 121, 224)' };
const nap = ms => new Promise(r => setTimeout(r, ms));
/** What is lime on the screen, or in the sheet over it. */
const limes = p =>
  p.evaluate(LIME => {
    const top = document.querySelector('#sheet:not([hidden]) #panel') || document.querySelector('#app');
    return [...top.querySelectorAll('*')]
      .filter(e => {
        const r = e.getBoundingClientRect(),
          c = getComputedStyle(e);
        return (
          c.backgroundColor === LIME &&
          c.visibility !== 'hidden' &&
          !e.closest('[hidden]') &&
          r.width > 1 &&
          r.height > 1 &&
          r.right > 1 &&
          r.left < innerWidth - 1 &&
          r.bottom > 0 &&
          r.top < innerHeight
        );
      })
      .map(e => ({ t: e.textContent.trim(), b: !!e.closest('button') }));
  }, LIME);
const css = (p, s, k, pseudo) =>
  p.evaluate(([s, k, q]) => getComputedStyle(document.querySelector(s), q)[k], [s, k, pseudo]);
run('kit', async open => {
  for (const colorScheme of ['light', 'dark']) {
    const p = await open(SAVE, { colorScheme }),
      js = s =>
        p.evaluate(`(async()=>{const ui=await import('./ui/screens.js'),{E}=await import('./state/game.js');${s}})()`),
      at = async (name, s, want) => {
        await js(s);
        await nap(900);
        const l = await limes(p);
        ok(
          `${colorScheme} ${name}: ${want ? `only “${want}” is lime` : 'nothing is lime'}`,
          want ? l.length === 1 && l[0].b && l[0].t.startsWith(want) : !l.length,
        );
        if (l.length !== (want ? 1 : 0)) console.log('    ', l);
      };
    await at('home', 'ui.home(0)', 'Play');
    await at('menu', `document.querySelector('#more').click()`);
    await js('ui.closeSheet()');
    await nap(400);
    await at('modes', 'ui.home(2)');
    for (const [id, want] of [
      ['endless', 'Play'],
      ['month', 'Play'],
      ['hardcore', 'Start'],
      ['levels', 'Play'],
      ['news'],
      ['rivals', 'Practice'],
      ['settings'],
      ['how'],
      ['pictures'],
      ['album', 'Open a pack'],
    ])
      await at(id, `await ui.go('${id}')`, want);
    for (const [name, was, free, poster, own] of [
      ['no treats', 3, 0, 'My cards', 'Get treats'],
      ['fifteen treats', 15, 0, 'Open a pack', 'Open a pack'],
      ['a free pack', 0, 1, 'Open a pack', 'Open a pack'],
    ]) {
      const q = await open(
          { ...SAVE, jar: { on: true, was, days: {} }, packs: { seed: 'abcdef0123456789', keys: '', free, log: '' } },
          { colorScheme },
        ),
        js = s => q.evaluate(`(async()=>{const ui=await import('./ui/screens.js');${s}})()`);
      await js('ui.home(3)');
      await nap(900);
      const a = await limes(q);
      await js(`await ui.go('album')`);
      await nap(900);
      const b = await limes(q);
      ok(
        `${colorScheme}, ${name}: “${poster}” is lime on the poster, “${own}” on My cards`,
        a.length === 1 && a[0].t === poster && b.length === 1 && b[0].t === own,
        [a, b],
      );
      await q.context().close();
    }
    ok(
      `${colorScheme}: the picked size is white`,
      (await js(`await ui.go('endless')`).then(() => css(p, '#endless [aria-checked=true]', 'backgroundColor'))) ===
        (colorScheme === 'dark' ? 'rgb(230, 221, 210)' : 'rgb(255, 255, 255)'),
    );
    await js(`await ui.go('hardcore')`);
    await nap(700);
    ok(
      `${colorScheme}: Hardcore is violet`,
      (await css(p, '#hardcore .acchead', 'backgroundColor')) === VIOLET[colorScheme],
    );
    await js(`E.S.hard.run={};document.querySelector('#hardcore .acts .go').click()`);
    await p.waitForFunction(async () => (await import('./state/game.js')).E.G?.mode === 'h');
    await nap(900);
    ok(
      `${colorScheme}: so is its board`,
      (await css(p, '#watch', 'backgroundColor', '::before')) === VIOLET[colorScheme],
    );
    await p.locator('[data-m=pepper]').click();
    const n = await js('return E.G.n');
    await p.one(n, 0);
    await at('hardcore asks', '', 'She’s here');
    await js(`E.quit?.();ui.home(0)`);
    await nap(500);
    await js('await E.play()');
    await nap(900);
    await p.locator('#hint').click();
    await nap(400);
    const l = await limes(p);
    ok(`${colorScheme} hint: its answer is lime, Close isn’t`, l.length === 1 && l[0].b && l[0].t !== 'Close');
    ok('no errors', !p.errs.length);
    await p.context().close();
  }
  {
    // a mouse and a keyboard, and the states of a button
    const p = await open(SAVE, { hasTouch: false }),
      bg = s => css(p, s, 'backgroundColor');
    await p.evaluate(async () => (await import('./ui/screens.js')).go('month'));
    await nap(900);
    await p.mouse.move(2, 2);
    const rest = await bg('#month .acts .go');
    await p.hover('#month .acts .go');
    ok('lighter under a mouse', (await bg('#month .acts .go')) !== rest);
    await p.mouse.move(2, 2);
    for (let i = 0; i < 60 && !(await p.evaluate(() => document.activeElement?.matches('#month .acts .go'))); i++)
      await p.keyboard.press('Tab');
    ok(
      'a ring outside the button, and a black gap',
      (await css(p, '#month .acts .go', 'outline')) === '4px solid rgb(255, 255, 255)' &&
        (await css(p, '#month .acts .go', 'outlineOffset')) === '3px' &&
        /0px 0px 0px 3px/.test(await css(p, '#month .acts .go', 'boxShadow')),
    );
    await p.evaluate(() => {
      const b = document.querySelector('#month .acts .go');
      b.classList.add('busy');
      b.setAttribute('aria-disabled', 'true');
    });
    ok(
      'waiting: still lime, and dots walk',
      (await bg('#month .acts .go')) === LIME &&
        (await css(p, '#month .acts .go', 'animationName', '::before')) === 'walk',
    );
    await p.evaluate(() => document.querySelector('#month .acts .go').classList.remove('busy'));
    ok(
      'off: dark and flat',
      (await bg('#month .acts .go')) === 'rgb(31, 27, 29)' &&
        (await css(p, '#month .acts .go', 'boxShadow')) === 'none',
    );
    await p.context().close();
  }
  for (const [width, height] of [
    [280, 653],
    [320, 568],
    [360, 640],
    [390, 844],
    [844, 390],
  ]) {
    // a long name or a high number beside two other buttons
    const p = await open(SAVE, { viewport: { width, height } });
    for (const main of ['Race Tuna Tornado', 'Play level 12,341']) {
      await p.evaluate(async main => {
        const ui = await import('./ui/screens.js');
        ui.end({
          ink: 'leaf',
          art: '',
          numb: ui.HIGH,
          big: '0:48',
          word: 'Run saved',
          note: '',
          main,
          go() {},
          tabs: [
            ['Share', () => {}],
            ['Players', () => {}],
          ],
        });
      }, main);
      await nap(500);
      const l = await p.evaluate(() =>
        [...document.querySelectorAll('#end .acts button')].map(b => [
          b.textContent,
          b.offsetWidth,
          b.scrollWidth - b.clientWidth,
          b.scrollHeight - b.clientHeight,
        ]),
      );
      ok(
        `${width}x${height}: “${main}” and its neighbors fit, and it is the widest`,
        l.every(a => a[1] <= l[0][1] && a[2] < 1 && a[3] < 1),
        l,
      );
    }
    await p.context().close();
  }
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    // no word is wider than its button
    const p = await open({ ...SAVE, treats: 60 }, { viewport: { width, height } });
    await p.evaluate(async () => (await import('./ui/screens.js')).go('packs', 0));
    await nap(900);
    ok(
      `${width}x${height}: “Open for 15” fits its button`,
      await p.evaluate(() => {
        const b = document.querySelector('#packs .acts .go'),
          a = b.getBoundingClientRect(),
          l = [...b.children]
            .filter(e => !e.matches('.vh'))
            .map(e => {
              const r = document.createRange();
              r.selectNodeContents(e);
              return e.matches('svg') ? e.getBoundingClientRect() : r.getBoundingClientRect();
            });
        /* what is only for ears has no place on the button */ return (
          /Open for 15/.test(b.textContent) &&
          l.length === 2 &&
          l.every(t => t.width > 0 && t.left >= a.left + 6 && t.right <= a.right - 6)
        );
      }),
    );
    await p.context().close();
  }
});
