// The phone is turned, its address bar comes and goes, and it has a notch: in the middle of a board, a sheet, an opening and typing.
// node tests/browser/turn.cjs [address of the game's own files]      SHOTS=dir keeps pictures
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  fs = require('fs'),
  path = require('path'),
  { look } = require('./fit.cjs');
const URL_ = process.argv[2] || 'http://localhost:8123/',
  SHOTS = process.env.SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const save = JSON.stringify({
  seen: '99.0.0',
  lvl: 160,
  age: { ok: true, under: 0 },
  acct: { on: false },
  set: { fill: false, near: false },
});
let fails = 0;
const ok = (yes, name, more = '') => {
  if (!yes) fails++;
  console.log(yes ? 'ok  ' : 'FAIL', name, yes ? '' : more);
};
const NOTCH = { up: { top: 59, bottom: 34, left: 0, right: 0 }, side: { top: 0, bottom: 21, left: 59, right: 59 } };
/** Buttons and words that lie under the notch, the round corners or the home bar, where they can't be scrolled out. */
const under = n => {
  const out = [],
    W = innerWidth,
    H = innerHeight,
    sheet = document.querySelector('#sheet:not([hidden])');
  for (const e of document.querySelectorAll(
    '#app button,#app a,#app input,#app p,#app .slab b,#app .slab i,#app .fit,#app time,#app small',
  )) {
    if (
      e.matches('.poster,.out,.c') ||
      e.closest('[hidden],[inert],[aria-hidden=true],.poster:not(.on),#board') ||
      (sheet && !sheet.contains(e)) ||
      getComputedStyle(e).visibility === 'hidden'
    )
      continue;
    let r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    let rolls = false;
    for (let p = e.parentElement; p; p = p.parentElement)
      if (
        (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) ||
        (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1 && p.id !== 'pager')
      )
        rolls = true;
    if (rolls) continue;
    if (e.matches('button') && !e.matches('.corner,.kard')) {
      const g = document.createRange();
      g.selectNodeContents(e);
      r = g.getBoundingClientRect();
      const says = [],
        w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      /* a picture may hang out over its edge */ for (let t; (t = w.nextNode());)
        if (t.data.trim()) {
          g.selectNodeContents(t);
          const q = g.getBoundingClientRect();
          if (q.width) says.push(q);
        }
      if (says.length) {
        const l = k => says.map(q => q[k]),
          left = Math.min(...l('left')),
          right = Math.max(...l('right'));
        r = { left, right, top: Math.min(...l('top')), bottom: Math.max(...l('bottom')), width: right - left };
      }
      if (!r.width) continue;
    } // the color of a button may run on under the edge, what it says may not
    const t = (e.id || e.className || e.tagName) + ' “' + e.textContent.trim().slice(0, 20) + '”';
    if (r.top < n.top - 3) out.push(`${t} under the top (${Math.round(r.top)})`);
    if (r.bottom > H - n.bottom + 3) out.push(`${t} under the bottom (${Math.round(r.bottom - H + n.bottom)})`);
    if (r.left < n.left - 3 || r.right > W - n.right + 3)
      out.push(`${t} at the side (${Math.round(r.left)} to ${Math.round(r.right)})`);
  }
  return [...new Set(out)];
};
(async () => {
  const b = await chromium.launch({
      executablePath: process.env.CHROME || '/usr/bin/google-chrome',
      args: ['--no-sandbox'],
    }),
    c = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
  await c.addInitScript(s => {
    try {
      localStorage.pepperdoku1 ??= s;
    } catch {}
  }, save);
  await c.route(
    u => u.href.split(/[?#]/)[0] === new URL(URL_).href,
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
  await c.route('**/api/**', r =>
    r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"napping"}' }),
  );
  let p = await c.newPage(),
    cdp = await c.newCDPSession(p);
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL_);
  await p.waitForTimeout(900);
  const boot = () =>
    p.evaluate(async () => {
      for (const m of ['engine', 'ui', 'collection'])
        Object.assign(window, { [m === 'engine' ? 'EN' : m]: await import(new URL(m + '.js', location.href)) });
      window.E = EN.E;
    });
  await boot();
  const size = async (w, h, notch) => {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {
      insets: notch || { top: 0, bottom: 0, left: 0, right: 0 },
    });
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
  };
  const see = async (name, notch) => {
    const { out } = await p.evaluate(look),
      bad = out.filter(o => !/small target/.test(o[0]) || !/cal|December/.test(o[1])),
      n = notch ? await p.evaluate(under, notch) : [];
    if (SHOTS)
      await p.screenshot({
        path: path.join(SHOTS, name.replace(/\W+/g, '-') + `-${p.viewportSize().width}x${p.viewportSize().height}.png`),
      });
    ok(!bad.length && !n.length, name, '\n     ' + [...bad.map(o => o.join(' ')), ...n].slice(0, 12).join('\n     '));
  };
  const round = async (name, still) => {
    // upright, bar gone and back, on its side, upright again; the same with a notch
    for (const [w, h, n, t] of [
      [390, 844, 0, 'upright'],
      [390, 744, 0, 'address bar'],
      [844, 390, 0, 'turned'],
      [750, 342, 0, 'turned with address bar'],
      [390, 844, 0, 'back upright'],
      [393, 852, NOTCH.up, 'notch'],
      [852, 393, NOTCH.side, 'notch, turned'],
      [390, 844, 0, 'as before'],
    ]) {
      await size(w, h, n);
      await see(`${name}: ${t}`, n || null);
      if (still) ok(await still(), `${name}: ${t}, nothing lost`);
    }
  };
  await p.evaluate(() => ui.home(3));
  await p.waitForTimeout(400);
  await round('home', () =>
    p.evaluate(() => {
      const g = document.querySelector('#pager');
      return Math.round(g.scrollLeft / g.clientWidth) === 3 && Math.abs(g.scrollLeft % g.clientWidth) < 2;
    }),
  );
  await p.evaluate(() => E.play(150));
  await p.waitForTimeout(900);
  const free = await p.evaluate(() =>
    [...E.G.st.keys()].filter(i => (E.G.s ? parseInt(E.G.s[(i / E.G.n) | 0], 36) !== i % E.G.n : true)),
  );
  let k = 0;
  await round('board', async () => {
    const i = free[k++ * 3];
    const q = await p.evaluate(i => {
      const r = document.querySelectorAll('.r>.c')[i].getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, i);
    await p.touchscreen.tap(...q);
    await p.waitForTimeout(150);
    return p.evaluate(([i, k]) => E.G?.st[i] === 1 && E.G.st.filter(v => v === 1).length === k, [i, k]);
  });
  {
    await size(390, 844);
    const at = async i =>
        p.evaluate(i => {
          const r = document.querySelectorAll('.r>.c')[i].getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }, i),
      had = await p.evaluate(() => E.G.st.filter(v => v === 1).length);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await at(1)] });
    await size(844, 390);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await p.waitForTimeout(200);
    ok(
      await p.evaluate(
        h =>
          !!E.G &&
          Math.abs(E.G.st.filter(v => v === 1).length - h) <= 1 &&
          getComputedStyle(document.querySelector('#press')).visibility === 'hidden',
        had,
      ),
      'board: turned with a finger on it, nothing sticks',
    );
    await size(390, 844);
  }
  await p.evaluate(() => document.querySelector('#pause').click());
  await p.waitForTimeout(400);
  await round('pause sheet', () => p.evaluate(() => !document.querySelector('#sheet').hidden && !!E.G));
  await p.evaluate(() => {
    ui.closeSheet();
    E.quit();
    ui.home(0);
    document.querySelector('#more').click();
  });
  await p.waitForTimeout(600);
  await round('menu sheet', () => p.evaluate(() => !document.querySelector('#sheet').hidden));
  await p.evaluate(() => {
    ui.closeSheet();
    return ui.go('email');
  });
  await p.waitForTimeout(600);
  await p.fill('#email input', 'mochi@example.com');
  await round('typing', () =>
    p.evaluate(() => {
      const i = document.querySelector('#email input');
      return i.value === 'mochi@example.com' && document.activeElement === i;
    }),
  );
  await size(390, 844);
  {
    const cdpKeys = [
      [390, 844 - 336, 'keyboard up'],
      [844, 390 - 209, 'keyboard up, turned'],
    ];
    for (const [w, h, t] of cdpKeys) {
      await size(w, h);
      await see('typing: ' + t);
      ok(
        await p.evaluate(() => {
          const r = document.querySelector('#email input').getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight + 1;
        }),
        `typing: ${t}, the field shows`,
      );
    }
  }
  for (const s of [
    'month',
    'levels',
    'table',
    'settings',
    'album',
    'wardrobe',
    'packs',
    'treats',
    'who',
    'stats',
    'hello',
    'update',
    'guard',
  ]) {
    await size(390, 844);
    await p.evaluate(s => ui.go(s), s);
    await p.waitForTimeout(500);
    for (const [w, h, n, t] of [
      [393, 852, NOTCH.up, 'notch'],
      [852, 393, NOTCH.side, 'notch, turned'],
    ]) {
      await size(w, h, n);
      await see(`${s}: ${t}`, n);
    }
  }
  await size(390, 844);
  await c.unroute('**/api/**');
  {
    const c2 = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
    });
    await c2.addInitScript(s => {
      try {
        localStorage.pepperdoku1 ??= s;
      } catch {}
    }, save);
    p = await c2.newPage();
    cdp = await c2.newCDPSession(p);
    p.on('pageerror', e => errs.push(e.message));
  }
  await p.goto(URL_);
  await p.waitForTimeout(900);
  await boot();
  /* a game without a server opens packs by itself */ await p.evaluate(async () => {
    await ui.go('packs', 0);
  });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('#packs .acts button').click());
  await p.waitForTimeout(3500);
  for (const [w, h, n, t] of [
    [390, 844, 0, 'upright'],
    [844, 390, 0, 'turned'],
    [390, 744, 0, 'address bar'],
    [393, 852, NOTCH.up, 'notch'],
    [852, 393, NOTCH.side, 'notch, turned'],
  ]) {
    await size(w, h, n);
    await p.waitForTimeout(900);
    const at = await p.evaluate(() => {
      const f = document.querySelector('.openf'),
        r = f?.getBoundingClientRect();
      return [
        ui.cur.id,
        r && Math.round(r.width) === document.querySelector('#app').clientWidth && Math.round(r.height) === innerHeight,
      ];
    });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `opening-${t.replace(/\W+/g, '-')}-${w}x${h}.png`) });
    ok(at[0] === 'haul' || (at[0] === 'open' && at[1]), `opening: ${t}`, at.join());
  }
  await p.evaluate(() => ui.goBack());
  await p.waitForTimeout(900);
  const where = await p.evaluate(() => ui.cur.id);
  if (where === 'haul') await round('haul');
  ok(!errs.length, 'no errors', errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'All fine.');
  process.exit(fails ? 1 : 0);
})();
