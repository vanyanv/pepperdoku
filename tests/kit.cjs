// The kit in press.css: lime is one button on a screen or none, closing is never lime, picked is white, Hardcore is violet, and every state of a button looks its own.
// Needs the page server on 8123, or U=address. Browser: Chrome.
const { ok, run } = require('./lib.cjs'), SAVE = { lvl: 24, naps: 300, stars: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, 3])) }, LIME = 'rgb(220, 236, 58)', VIOLET = { light: 'rgb(165, 120, 255)', dark: 'rgb(154, 121, 224)' };
const nap = ms => new Promise(r => setTimeout(r, ms));
/** What is lime on the screen, or in the sheet over it. */
const limes = p => p.evaluate(LIME => { const top = document.querySelector('#sheet:not([hidden]) #panel') || document.querySelector('#app'); return [...top.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return c.backgroundColor === LIME && c.visibility !== 'hidden' && !e.closest('[hidden]') && r.width > 1 && r.height > 1 && r.right > 1 && r.left < innerWidth - 1 && r.bottom > 0 && r.top < innerHeight; }).map(e => ({ t: e.textContent.trim(), b: !!e.closest('button') })); }, LIME);
const css = (p, s, k, pseudo) => p.evaluate(([s, k, q]) => getComputedStyle(document.querySelector(s), q)[k], [s, k, pseudo]);
run('kit', async open => {
  for (const colorScheme of ['light', 'dark']) {
    const p = await open(SAVE, { colorScheme }), js = s => p.evaluate(`(async()=>{const ui=await import('./ui.js'),{E}=await import('./engine.js');${s}})()`), at = async (name, s, want) => { await js(s); await nap(900); const l = await limes(p); ok(`${colorScheme} ${name}: ${want ? `only “${want}” is lime` : 'nothing is lime'}`, want ? l.length === 1 && l[0].b && l[0].t.startsWith(want) : !l.length); if (l.length !== (want ? 1 : 0)) console.log('    ', l); };
    await at('home', 'ui.home(0)', 'Play'); await at('menu', `document.querySelector('#more').click()`); await js('ui.closeSheet()'); await nap(400); await at('modes', 'ui.home(2)');
    for (const [id, want] of [['endless', 'Play'], ['month', 'Play'], ['hardcore', 'Start'], ['levels', 'Play'], ['news'], ['rivals'], ['settings'], ['how'], ['pictures'], ['album', 'Open a pack']]) await at(id, `await ui.go('${id}')`, want);
    ok(`${colorScheme}: the picked size is white`, await js(`await ui.go('endless')`).then(() => css(p, '#endless [aria-checked=true]', 'backgroundColor')) === (colorScheme === 'dark' ? 'rgb(230, 221, 210)' : 'rgb(255, 255, 255)'));
    await js(`await ui.go('hardcore')`); await nap(700); ok(`${colorScheme}: Hardcore is violet`, await css(p, '#hardcore .acchead', 'backgroundColor') === VIOLET[colorScheme]);
    await js(`E.S.hard.run={};document.querySelector('#hardcore .acts .go').click()`); await p.waitForFunction(async () => (await import('./engine.js')).E.G?.mode === 'h'); await nap(900); ok(`${colorScheme}: so is its board`, await css(p, '#watch', 'backgroundColor', '::before') === VIOLET[colorScheme]);
    await p.locator('[data-m=pepper]').click(); const n = await js('return E.G.n'); await p.one(n, 0); await at('hardcore asks', '', 'She’s here');
    await js(`E.quit?.();ui.home(0)`); await nap(500); await js('await E.play()'); await nap(900); await p.locator('#hint').click(); await nap(400); const l = await limes(p); ok(`${colorScheme} hint: its answer is lime, Close isn’t`, l.length === 1 && l[0].b && l[0].t !== 'Close'); ok('no errors', !p.errs.length); await p.context().close();
  }
  { // a mouse and a keyboard, and the states of a button
    const p = await open(SAVE, { hasTouch: false }), bg = s => css(p, s, 'backgroundColor'); await p.evaluate(async () => (await import('./ui.js')).go('month')); await nap(900); await p.mouse.move(2, 2); const rest = await bg('#month .acts .go'); await p.hover('#month .acts .go'); ok('lighter under a mouse', await bg('#month .acts .go') !== rest); await p.mouse.move(2, 2);
    for (let i = 0; i < 60 && !await p.evaluate(() => document.activeElement?.matches('#month .acts .go')); i++) await p.keyboard.press('Tab'); ok('a ring outside the button, and a black gap', await css(p, '#month .acts .go', 'outline') === '4px solid rgb(255, 255, 255)' && await css(p, '#month .acts .go', 'outlineOffset') === '3px' && /0px 0px 0px 3px/.test(await css(p, '#month .acts .go', 'boxShadow')));
    await p.evaluate(() => { const b = document.querySelector('#month .acts .go'); b.classList.add('busy'); b.setAttribute('aria-disabled', 'true'); }); ok('waiting: still lime, and dots walk', await bg('#month .acts .go') === LIME && await css(p, '#month .acts .go', 'animationName', '::before') === 'walk'); await p.evaluate(() => document.querySelector('#month .acts .go').classList.remove('busy')); ok('off: dark and flat', await bg('#month .acts .go') === 'rgb(31, 27, 29)' && await css(p, '#month .acts .go', 'boxShadow') === 'none');
    await p.context().close();
  }
  for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) { // no word is wider than its button
    const p = await open({ ...SAVE, treats: 60 }, { viewport: { width, height } }); await p.evaluate(async () => (await import('./ui.js')).go('packs', 0)); await nap(900);
    ok(`${width}x${height}: “Open for 15” fits its button`, await p.evaluate(() => { const b = document.querySelector('#packs .acts .go'), r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), a = b.getBoundingClientRect(); return /Open for 15/.test(b.textContent) && t.left >= a.left + 6 && t.right <= a.right - 6; })); await p.context().close();
  }
});
