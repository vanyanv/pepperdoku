// The board through the screen: fingers, the mouse, keys and a screen reader's presses, the posters after a board, and every screen size.
// node play.cjs   (ONLY=rules|posters|sizes one part, SHOTS=folder keeps pictures, U=address a server that is already running)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  { serve, save, boot, sized } = require('../lib/serve.cjs'),
  fs = require('fs');
const D = process.env.SHOTS,
  ONLY = process.env.ONLY;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0;
const ok = (n, c) => {
    if (!c) fails++;
    if (!c || !process.env.QUIET) console.log(c ? 'ok  ' : 'FAIL', n);
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(8144),
    b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  /** A phone with a save. The tools on it read the state from the engine and press with real touches. */
  const phone = async (w, h, s, { api, ...o } = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 700, ...o }),
      p = await c.newPage(),
      errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => {
      localStorage.pepperdoku1 ||= s;
    }, save(s));
    if (api) {
      await p.route('**/api/**', r => r.fulfill({ status: 503, json: {} }));
      await p.route(web.url, async r => {
        const a = await r.fetch();
        r.fulfill({
          response: a,
          body: (await a.text()).replace('<head>', '<head><meta name="pd-api" content="api/board">'),
        });
      });
    }
    await p.goto(web.url);
    await wait(300);
    await p.evaluate(boot);
    const cdp = await c.newCDPSession(p),
      $ = q =>
        p.evaluate(q => {
          const e = document.querySelector(q);
          if (!e) return null;
          const r = e.getBoundingClientRect();
          return {
            t: e.textContent.trim(),
            x: r.x,
            y: r.y,
            w: r.width,
            h: r.height,
            on: !e.hidden && r.width > 0 && getComputedStyle(e).visibility !== 'hidden',
          };
        }, q);
    const t = {
      p,
      c,
      errs,
      $,
      js: (f, a) => p.evaluate(f, a),
      pic: n => (D ? p.screenshot({ path: `${D}/${n}.png` }) : 0),
      st: i => p.evaluate(i => E.G.st[i], i),
      msg: async () => (await $('#msg')).t,
      at: i =>
        p.evaluate(i => {
          const r = document.querySelector('#board').getBoundingClientRect(),
            n = E.G.n;
          return { x: r.x + (((i % n) + 0.5) * r.width) / n, y: r.y + ((((i / n) | 0) + 0.5) * r.height) / n };
        }, i),
      touch: (type, ...q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q }),
      press: async (i, ms = 20) => {
        const q = await t.at(i);
        await t.touch('touchStart', q);
        await wait(ms);
        await t.touch('touchEnd');
        await wait(30);
      },
      play: async (f, a) => {
        await p.evaluate(f, a);
        await p.waitForFunction(() => E.G && ui.cur.id === 'play' && !document.querySelector('#play').inert, null, {
          timeout: 9000,
        });
        await wait(700);
        return p.evaluate(() => ({
          n: E.G.n,
          homes: [...E.G.s].map((v, y) => y * E.G.n + parseInt(v, 36)),
          free: [...E.G.st.keys()].filter(
            i => !E.G.st[i] && [...E.G.s].every((v, y) => y * E.G.n + parseInt(v, 36) !== i),
          ),
        }));
      },
      tool: async s => {
        await p.tap(s);
        await wait(120);
      },
      poster: () =>
        p.evaluate(() =>
          ui.cur.id === 'play'
            ? null
            : {
                word: ui.cur.querySelector('.slab b')?.textContent,
                note: ui.cur.querySelector('.slab i')?.textContent,
                all: ui.cur.innerText,
                buttons: [...ui.cur.querySelectorAll('button')].map(e => e.textContent.trim()),
              },
        ),
    };
    return t;
  };
  const rules = async () => {
    let t = await phone(402, 874, { set: { fill: false, near: false } }),
      g = await t.play(() => E.play(9000)),
      [a, z, y] = g.free;
    await t.press(a);
    ok('a tap crosses', (await t.st(a)) === 1);
    await wait(400);
    await t.press(a);
    ok('a second tap clears', (await t.st(a)) === 0);
    await wait(400);
    await t.press(a);
    await t.tool('#undo');
    ok('undo takes it back', (await t.st(a)) === 0);
    await wait(400);
    const steps = await t.js(() => E.G.hist.length);
    for (const gap of [60, 180]) {
      await t.press(g.homes[0]);
      await wait(gap);
      await t.press(g.homes[0]);
      ok(`a double tap places her, ${gap} ms apart`, (await t.st(g.homes[0])) === 2);
      await t.tool('#undo');
      ok(
        'and one undo takes all of it back',
        (await t.st(g.homes[0])) === 0 && (await t.js(() => E.G.hist.length)) === steps,
      );
      await wait(400);
    }
    await t.press(a);
    await t.press(y);
    await t.press(a);
    ok('two squares in turn are no double tap', (await t.js(() => E.G.treats)) === 3 && (await t.st(a)) === 0);
    await t.js(() => {
      while (E.undo());
    });
    await wait(400);
    const row0 = [...Array(g.n).keys()],
      A = await t.at(row0[0]),
      Z = await t.at(row0[g.n - 1]);
    await t.touch('touchStart', A);
    for (let k = 1; k <= 3; k++) await t.touch('touchMove', { x: A.x + ((Z.x - A.x) * k) / 3, y: A.y });
    await t.touch('touchEnd');
    await wait(60);
    ok('a fast drag crosses every square on its way', await t.js(n => E.G.st.slice(0, n).every(v => v === 1), g.n));
    await t.tool('#undo');
    ok('one undo takes the whole drag back', await t.js(() => !E.G.st.some(Boolean)));
    const [q1, q2] = [await t.at(a), await t.at(y)];
    await t.touch('touchStart', q1);
    await t.touch('touchStart', q1, q2);
    await t.touch('touchEnd');
    await wait(60);
    ok('two thumbs lose no tap', (await t.st(a)) === 1 && (await t.st(y)) === 1);
    await t.js(() => {
      while (E.undo());
    });
    const q = await t.at(g.homes[0]);
    await t.touch('touchStart', q);
    await wait(520);
    ok('holding shows her before she is placed', (await t.st(g.homes[0])) === 0 && /Lift to place/.test(await t.msg()));
    await t.touch('touchMove', { x: q.x + 150, y: q.y + 130 });
    await wait(30);
    await t.touch('touchEnd');
    await wait(60);
    ok('sliding away cancels it', await t.js(() => !E.G.st.some(Boolean)));
    await t.press(g.homes[0], 520);
    ok('hold and lift places her', (await t.st(g.homes[0])) === 2);
    ok('and the count says so', (await t.$('#found')).t === `1 of ${g.n}`);
    await t.tool('[data-m=maybe]');
    await t.press(z);
    ok('Maybe leaves a paw mark', (await t.st(z)) === 4);
    await t.press(z);
    ok('and takes it away', (await t.st(z)) === 0);
    await t.tool('[data-m=pepper]');
    await t.press(g.homes[1]);
    ok('Pepper mode places with a tap', (await t.st(g.homes[1])) === 2);
    {
      const r = (g.homes[1] / g.n) | 0,
        L = [...Array(g.n).keys()].map(k => r * g.n + k),
        H = await t.at(g.homes[1]),
        E1 = await t.at(L.at(-1)),
        S1 = await t.at(L[0]);
      await t.touch('touchStart', H);
      for (const q of [E1, S1]) await t.touch('touchMove', q);
      await t.touch('touchEnd');
      await wait(60);
      ok(
        'a slide crosses in Pepper mode too, also when it starts on her',
        (await t.js(L => L.every(i => E.G.st[i] === (E.G.st[i] === 2 ? 2 : 1)), L)) &&
          (await t.st(g.homes[1])) === 2 &&
          (await t.js(() => E.G.treats)) === 3,
      );
      await t.tool('#undo');
      await wait(400);
    }
    await t.press(y);
    await t.press(z);
    ok(
      'a wrong one costs a life, and a burst of taps never two',
      (await t.js(() => E.G.treats)) === 2 && /2 lives left/.test(await t.p.getAttribute('#lives', 'aria-label')),
    );
    ok('and the board says why', (await t.msg()).length > 12);
    await t.tool('#undo');
    ok(
      'undo does not bring a life back',
      (await wait(900)) || ((await t.js(() => E.G.treats)) === 2 && /can’t be undone/.test(await t.msg())),
    );
    await t.press(y);
    ok('the same square costs nothing twice', (await t.js(() => E.G.treats)) === 2);
    await t.tool('#hint');
    await wait(80);
    ok(
      'a hint lights squares and offers to do it',
      (await t.$('#doit')).on && !(await t.$('#hint')).on && (await t.js(() => !!document.querySelector('.r>.tgt'))),
    );
    await wait(500);
    await t.tool('#nohint');
    ok('and closes', (await t.$('#hint')).on && !(await t.js(() => document.querySelector('.r>.tgt, .r>.dim'))));
    await wait(500);
    const had = await t.js(() => E.G.st.filter(Boolean).length);
    await t.tool('#hint');
    await wait(500);
    await t.tool('#doit');
    ok('Do it does it', (await t.js(() => E.G.st.filter(Boolean).length)) > had);
    const f = await t.js(() => E.G.found);
    await t.tool('#find');
    await wait(900);
    ok('Find finds one', (await t.js(() => E.G.found)) === f + 1);
    // Leaving and coming back
    await t.tool('#pause');
    await wait(500);
    const ms = await t.js(() => E.elapsed());
    await wait(1200);
    ok('the clock stops on the pause sheet', (await t.js(() => E.elapsed())) - ms < 60);
    ok('focus is on the sheet', await t.js(() => document.querySelector('#sheet').contains(document.activeElement)));
    await t.p.keyboard.press('Escape');
    await wait(500);
    ok(
      'Escape goes back to the board',
      (await t.$('#pause')).on && (await t.js(() => document.querySelector('#sheet').hidden)),
    );
    await t.p.keyboard.press('Escape');
    await wait(500);
    ok('and pauses again', !(await t.js(() => document.querySelector('#sheet').hidden)));
    const kept = await t.js(() => E.G.st.join(''));
    await t.p.tap('[data-a=home]');
    await wait(900);
    ok('Home leaves', await t.js(() => ui.cur.id === 'home' && !E.G));
    await t.play(() => E.play(9000));
    ok('and the board waits as it was', (await t.js(() => E.G.st.join(''))) === kept);
    ok('with Undo ready', (await t.p.getAttribute('#undo', 'aria-disabled')) === 'false');
    {
      const on = () => t.js(() => document.querySelector('#mode [aria-pressed=true]').dataset.m);
      ok(`and the same tool in hand (${await on()})`, (await on()) === 'pepper');
    }
    {
      const ears = () => t.js(() => document.querySelector('.vh.one').textContent),
        leave = async () => {
          await t.tool('#pause');
          await wait(500);
          await t.p.tap('[data-a=home]');
          await wait(900);
        };
      await leave();
      const q = await t.play(() => E.play(8900));
      await t.press(q.homes[0], 520);
      await wait(200);
      ok('a found Pepper is said aloud', /^Row 1, /.test(await ears()));
      await t.tool('[data-m=maybe]');
      await leave();
      await t.play(() => E.play(3));
      ok(
        'nothing of it is left on the next board',
        (await ears()) === '' &&
          (await t.js(() => document.querySelector('#mode [aria-pressed=true]').dataset.m)) === 'cross',
      );
      await leave();
      await t.play(() => E.play(9000));
    }
    {
      const c = await phone(402, 874, {});
      for (const [lv, name, how] of [
        [
          8800,
          'a double tap',
          async i => {
            await c.press(i);
            await wait(50);
            await c.press(i);
          },
        ],
        [8801, 'a hold', i => c.press(i, 430)],
      ]) {
        const q = await c.play(i => E.play(i), lv);
        await c.press(q.free[2]);
        await wait(50);
        await c.press(q.free[2]);
        await how(q.homes[2]);
        ok(
          `${name} right after a wrong guess is not lost`,
          (await c.js(() => E.G.treats)) === 2 && (await c.st(q.homes[2])) === 2,
        );
      }
      await c.c.close();
    }
    await t.tool('#pause');
    await wait(500);
    await t.p.tap('[data-a=look]');
    await wait(500);
    const looks = [];
    for (const l of ['c', 'b', 'a', 'd', 'e', 'q']) {
      await t.p.tap(`[data-look=${l}]`);
      await wait(260);
      looks.push(await t.js(() => document.querySelector('#play').dataset.b + E.S.set.look));
    }
    ok(`every board style changes at once (${looks})`, looks.join() === 'cc,bb,aa,dd,ee,qq');
    ok('and it is remembered as a choice', await t.js(() => E.S.set.own === true));
    ok('and changes nothing else', (await t.js(() => E.G.st.join(''))) === kept);
    const art = () => t.js(() => document.querySelector('#art').innerHTML.length),
      withP = await art();
    await t.p.tap('[data-a=prints]');
    await wait(300);
    ok('prints can be switched off', (await art()) < withP);
    await t.p.tap('[data-a=prints]');
    await wait(300);
    ok('and on', (await art()) === withP);
    await t.p.tap('[data-a=ok]');
    await wait(400);
    await t.p.tap('[data-a=how]');
    await wait(500);
    ok('how to play opens', /How to play/.test((await t.$('#panel')).t));
    await t.p.tap('[data-a=ok]');
    await wait(500);
    await t.p.tap('[data-a=restart]');
    await wait(300);
    ok(
      'Restart asks first',
      (await t.js(() => E.G.st.some(Boolean))) && /Start this board again/.test((await t.$('#panel')).t),
    );
    await t.p.tap('[data-a=yes]');
    await wait(900);
    ok('then clears the board', await t.js(() => !E.G.st.some(Boolean)));
    await t.js(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(500);
    ok('going to the background pauses', !(await t.js(() => document.querySelector('#sheet').hidden)));
    await t.js(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
      ui.closeSheet();
    });
    await wait(400);
    // Keys, the mouse, and presses without a touch
    const k = t.p.keyboard;
    g = { ...g, homes: await t.js(() => [...E.G.s].map((v, y) => y * E.G.n + parseInt(v, 36))) };
    await k.press('ArrowDown');
    await k.press('Home');
    await k.press('ArrowRight');
    const cur = await t.js(() => [...document.querySelectorAll('.r>.c')].indexOf(document.activeElement));
    ok(`arrows move from square to square (${cur})`, cur >= 0 && cur % g.n === 1);
    await k.press('x');
    ok('X crosses', (await t.st(cur)) === 1);
    await k.press('z');
    ok('Z undoes', (await t.st(cur)) === 0);
    for (let r = 0; r < g.n; r++) await k.press('ArrowUp');
    await k.press('Home');
    for (let c = 0; c < g.homes[0] % g.n; c++) await k.press('ArrowRight');
    await k.press('Enter');
    ok('Enter places', (await t.st(g.homes[0])) === 2);
    await k.press('p');
    ok('P switches to Maybe', (await t.p.getAttribute('[data-m=maybe]', 'aria-pressed')) === 'true');
    await k.press('c');
    await k.press('h');
    await wait(150);
    ok('H gives a hint, with the focus on Do it', await t.js(() => document.activeElement.id === 'doit'));
    await t.js(() => E.closeHint());
    ok(
      'one square can be tabbed to',
      (await t.js(() => document.querySelectorAll('.r>.c[tabindex="0"]').length)) === 1,
    );
    const s = (await t.js(() => [...E.G.st.keys()].filter(i => !E.G.st[i]))).find(i => !g.homes.includes(i));
    await wait(950);
    await t.js(i => document.querySelectorAll('.r>.c')[i].click(), s);
    ok('a screen reader’s press crosses', (await t.st(s)) === 1);
    const label = await t.js(i => document.querySelectorAll('.r>.c')[i].getAttribute('aria-label'), s);
    ok(`and the square says it: ${label}`, /^Row \d+, column \d+, color \d+, crossed off$/.test(label));
    const m = await t.at(g.homes[2]);
    await t.p.mouse.click(m.x, m.y, { button: 'right' });
    await wait(60);
    ok('the right button leaves a paw print', (await t.st(g.homes[2])) === 4);
    await t.p.mouse.click(m.x, m.y, { button: 'right' });
    await wait(60);
    ok('and takes it away', (await t.st(g.homes[2])) === 0);
    ok(`no errors ${t.errs}`, !t.errs.length);
    await t.c.close();
    // What must never cost anything
    t = await phone(402, 874, { set: { fill: false, near: false } });
    g = await t.play(() => E.play(9000));
    {
      const [a, , y] = g.free,
        lives = () => t.js(() => E.G.treats),
        H = g.homes[1];
      for (const [i, name] of [
        [a, 'a wrong'],
        [H, 'a right'],
      ]) {
        await t.press(i);
        await wait(420);
        await t.press(i);
        await wait(60);
        await t.press(i);
        await wait(60);
        ok(
          `a double tap on ${name} crossed square only clears it: ${await t.msg()}`,
          (await lives()) === 3 && (await t.st(i)) === 0 && /Tap twice/.test(await t.msg()),
        );
        await wait(420);
        await t.press(i);
        await wait(420);
        await t.press(i, 520);
        ok('a hold, too', (await lives()) === 3 && (await t.st(i)) === 0);
        await wait(420);
        await t.press(i);
        await wait(420);
        await t.tool('[data-m=pepper]');
        await t.press(i);
        await wait(60);
        ok(
          `the Pepper tool clears it: ${await t.msg()}`,
          (await lives()) === 3 && (await t.st(i)) === 0 && /Tap again/.test(await t.msg()),
        );
        await t.press(i);
        await wait(60);
        ok('and a double tap is no guess', (await lives()) === 3 && (await t.st(i)) === 0);
        await t.tool('[data-m=cross]');
        await wait(420);
      }
      await t.press(H);
      await wait(420);
      await t.press(H);
      await wait(420);
      await t.press(H);
      await wait(60);
      await t.press(H);
      ok('then a double tap places her', (await t.st(H)) === 2);
      const A = await t.at(a),
        Y = await t.at(y),
        st = () => t.js(() => E.G.st.join('')),
        was = await st(),
        pinch = async (first, tool) => {
          if (tool) await t.tool(`[data-m=${tool}]`);
          let p = { ...A, id: 0 },
            q = { ...Y, id: 1 };
          await t.touch('touchStart', p);
          if (first) {
            p = { ...p, x: p.x + 60 };
            await t.touch('touchMove', p);
          }
          await t.touch('touchStart', p, q);
          for (let k = 1; k < 5; k++) {
            p = { ...p, y: p.y + 14 };
            q = { ...q, y: q.y - 14 };
            await t.touch('touchMove', p, q);
          }
          await t.touch('touchEnd');
          await wait(80);
        };
      await pinch();
      ok('a pinch leaves nothing', (await st()) === was);
      await pinch(true);
      ok('also when one finger is quicker', (await st()) === was);
      await pinch(false, 'pepper');
      ok('and never guesses', (await st()) === was && (await lives()) === 3);
      await t.tool('[data-m=cross]');
      await wait(300);
      await t.press(y);
      ok('and the next tap counts', (await t.st(y)) === 1);
      for (const [q, k] of [
        ['#hint', 'hints'],
        ['#find', 'finds'],
      ]) {
        const b = await t.$(q),
          left = await t.js(k => E.S[k], k),
          P = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        await t.touch('touchStart', P);
        await wait(80);
        ok(`${q} waits for the finger to lift`, (await t.js(k => E.S[k], k)) === left && !(await t.js(() => E.G.hint)));
        await t.touch('touchMove', { x: P.x, y: P.y - 120 });
        await t.touch('touchEnd');
        await wait(900);
        ok(
          'and sliding off calls it off',
          (await t.js(k => E.S[k], k)) === left && (await t.js(() => E.G.found)) === 1 && !(await t.js(() => E.G.hint)),
        );
      }
      ok(`no errors ${t.errs}`, !t.errs.length);
      await t.c.close();
    }
    // Losing, a new try, and boards of every size
    t = await phone(402, 874, {});
    g = await t.play(() => E.play(9000));
    await t.tool('[data-m=pepper]');
    for (const i of g.free.slice(0, 3)) {
      await t.press(i);
      await wait(1000);
    }
    await wait(2000);
    let e = await t.poster();
    await t.pic('lose');
    ok(`three wrong guesses lose: ${e?.word}`, /No lives left/.test(e?.word) && e.buttons.includes('Home'));
    await t.p.click('button:text-is("Try again")');
    await wait(1300);
    ok('try again starts clean', await t.js(() => ui.cur.id === 'play' && E.G.treats === 3 && !E.G.st.some(Boolean)));
    for (const n of [5, 6, 7, 8, 9, 10, 11]) {
      const lv = await t.js(sized, [n, 0]);
      if (lv < 0) {
        ok(`a board of ${n} by ${n}`, false);
        continue;
      }
      g = await t.play(i => E.play(i), lv);
      await t.press(g.free.at(-1));
      await t.press(g.homes[n - 1], 520);
      ok(
        `${n} by ${n}: taps and holds land on the right square`,
        (await t.st(g.free.at(-1))) === 1 && (await t.st(g.homes[n - 1])) === 2,
      );
    }
    ok(`no errors ${t.errs}`, !t.errs.length);
    await t.c.close();
    t = await phone(402, 874, { lvl: 0, stars: {}, set: { fill: false, near: false } });
    g = await t.play(() => E.play(0));
    const c0 = await t.js(() => [...document.querySelectorAll('.r>.c')].findIndex(e => e.matches('.want')));
    await t.pic('lesson');
    ok(`the first board teaches: ${await t.msg()}`, c0 >= 0 && g.homes.includes(c0));
    await t.press(g.free[0]);
    ok('and listens only to its own square', await t.js(() => !E.G.st.some(Boolean)));
    await t.press(c0);
    await wait(100);
    ok(`then: ${await t.msg()}`, /Once more/.test(await t.msg()));
    await t.press(c0, 520);
    await wait(80);
    ok(`then: ${await t.msg()}`, /Found her.*each row/.test(await t.msg()));
    const y0 = (c0 / 5) | 0;
    for (let x = 0; x < 5; x++)
      if (y0 * 5 + x !== c0) {
        await t.press(y0 * 5 + x);
        await wait(320);
      }
    await wait(700);
    ok(`then: ${await t.msg()}`, /each column/.test(await t.msg()));
    await t.tool('#lead1');
    await wait(350);
    ok(`then: ${await t.msg()}`, /never touch/.test(await t.msg()));
    await t.tool('#lead1');
    await wait(350);
    ok(`then: ${await t.msg()}`, /only one free square/.test(await t.msg()));
    const c2 = await t.js(() =>
      [...document.querySelectorAll('.r>.c')].findIndex((e, i) => !e.matches('.dim') && !E.G.st[i]),
    );
    await t.press(c2, 520);
    await wait(200);
    const wrong = await t.js(() => {
      const g = E.G;
      return g.st.findIndex((v, i) => v !== 2 && parseInt(g.s[(i / g.n) | 0], 36) !== i % g.n);
    });
    await t.press(wrong, 520);
    await wait(150);
    ok(`a wrong guess costs nothing here: ${await t.msg()}`, (await t.js(() => E.G.treats)) === 3);
    for (const i of g.homes)
      if ((await t.st(i)) !== 2) {
        await t.press(i, 520);
        await wait(250);
      }
    await wait(2200);
    e = await t.poster();
    await t.pic('first-win');
    ok(`the first win: ${e?.word}`, /^(You did it|You found them all|Perfect paws)$/.test(e?.word));
    await t.c.close();
    t = await phone(402, 874, {}, { reducedMotion: 'reduce' });
    g = await t.play(() => E.play(9000));
    await t.press(g.homes[0], 520);
    ok(
      'with reduced motion nothing moves',
      await t.js(
        () =>
          !document
            .getAnimations()
            .filter(a => a.playState === 'running' && document.querySelector('#play').contains(a.effect.target)).length,
      ),
    );
    await t.c.close();
  };
  const posters = async () => {
    const finish = async (t, g, slip) => {
      await t.tool('[data-m=pepper]');
      if (slip) {
        await t.press(g.free[0]);
        await wait(1000);
      }
      for (const i of g.homes) await t.press(i);
      await wait(slip ? 1500 : 2300);
      return t.poster();
    };
    const stars = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i, 3]));
    let t = await phone(402, 874, { lvl: 30, stars }),
      g = await t.play(() => E.play(30)),
      e = await finish(t, g);
    await t.pic('win');
    ok(
      `a win without a slip: ${e?.word}. ${e?.note}`,
      e?.word === 'Perfect paws' &&
        e.buttons.includes('Play level 32') &&
        e.buttons.includes('Share') &&
        e.buttons.includes('Home'),
    );
    await t.p.click('text=Play level 32');
    await wait(1300);
    ok('on to the next level', await t.js(() => ui.cur.id === 'play' && E.G.id === 31));
    g = await t.play(() => {});
    e = await finish(t, g, true);
    await t.pic('win-slip');
    ok(`a win with a slip: ${e?.word}. ${e?.note}`, e?.word === 'Found them' && !/No slips/.test(e.all));
    const said = await t.js(async () => {
      let s = '';
      Object.defineProperty(navigator, 'share', {
        value: async d => {
          s = d.text;
        },
        configurable: true,
      });
      [...ui.cur.querySelectorAll('button')].find(b => b.textContent.trim() === 'Share').click();
      await new Promise(r => setTimeout(r, 500));
      return s;
    });
    ok(
      `sharing says how it went, never where she was: ${said.split('\n')[0]}`,
      /level 32: \d+:\d\d/.test(said) && !/[Rr]ow|column|⬛|🟨/.test(said),
    );
    ok(`no errors ${t.errs}`, !t.errs.length);
    await t.js(() => (E.playDaily ? E.playDaily() : E.play(E.dayKey(), 'd')));
    g = await t.play(() => {});
    e = await finish(t, g);
    await t.pic('daily');
    ok(`the daily: ${e?.word}. ${e?.note}`, !!e?.word && e.buttons.some(x => /Play level/.test(x)));
    await t.c.close();
    t = await phone(402, 874, { lvl: 30, stars, join: { lvl: false, rare: 0, day: '' } }, { api: true });
    g = await t.play(() => E.play(30));
    e = await finish(t, g);
    await t.p.click('text=Play level 32');
    await wait(1300);
    const all = await t.js(() => ui.cur.innerText);
    await t.pic('guard');
    ok(`after a level she asks to save the game: ${all.split('\n')[0]}`, /Save your game/i.test(all));
    await t.p.click('text=Not now');
    await wait(1300);
    ok('and Not now goes on to the next level', await t.js(() => ui.cur.id === 'play' && E.G.id === 31));
    g = await t.play(() => {});
    await finish(t, g);
    await t.p.click('text=Play level 33');
    await wait(1300);
    ok('she asks only once', await t.js(() => ui.cur.id === 'play' && E.G.id === 32));
    await t.c.close();
    t = await phone(402, 874, {});
    g = await t.play(() => E.rush());
    await t.pic('rush');
    ok('a rush counts down', /^\d:\d\d$/.test((await t.$('#time')).t) && !(await t.$('#hint')).on);
    await t.tool('[data-m=pepper]');
    for (const i of g.homes) await t.press(i);
    await wait(1500);
    ok(
      'a finished board brings the next',
      (await t.js(() => E.R?.n === 1 && !E.G.st.some(Boolean))) && /1 done/.test((await t.$('#name')).t),
    );
    g = await t.play(() => {});
    await t.tool('[data-m=pepper]');
    await t.press(g.free[0]);
    await wait(2200);
    e = await t.poster();
    await t.pic('rush-end');
    ok(`one wrong guess ends it: ${e?.word}. ${e?.note}`, /board/.test(e?.note) && e.buttons.includes('Rush again'));
    ok(`no errors ${t.errs}`, !t.errs.length);
    await t.c.close();
  };
  const sizes = async () => {
    for (const big of [false, true])
      for (const [w, h] of [
        [280, 653],
        [320, 568],
        [375, 667],
        [402, 874],
        [430, 932],
        [844, 390],
        [768, 1024],
        [1024, 1366],
        [1440, 900],
        [280, 480],
        [568, 320],
        [500, 480],
        [1400, 1400],
      ]) {
        const n = `${w}x${h}${big ? ' at 200 %' : ''}`,
          t = await phone(w, h, { lvl: 9000 }),
          bad = [];
        const look = async what => {
          const r = await t.js(() => {
            const out = [],
              W = innerWidth,
              H = innerHeight,
              sheet = !document.querySelector('#sheet').hidden,
              seen = s =>
                [...document.querySelectorAll(s)].filter(
                  e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden',
                );
            for (const e of sheet
              ? seen('#panel :is(button,h2,p,figcaption)')
              : seen(
                  '.scr:not([hidden]) :is(button,#msg,#found,#name,#time,.slab b,.slab i,.extras>*,.treats,.treats .what,.treats :is(b,small,button))',
                )) {
              const r = e.getBoundingClientRect(),
                id = `${e.id || e.className || e.tagName} "${e.textContent.trim().slice(0, 18)}"`;
              if (r.left < -1 || r.right > W + 1 || (!sheet && (r.top < -1 || r.bottom > H + 1)))
                out.push(`${id} is outside`);
              if (e.clientWidth && !e.matches('.poster') && e.scrollWidth > e.clientWidth + 1)
                out.push(`${id} is cut off ${e.scrollWidth}>${e.clientWidth}`);
              if (e.matches('.slab i') && r.bottom > e.closest('.slab').getBoundingClientRect().bottom + 2)
                out.push(`${id} runs under the buttons`);
              if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5))
                out.push(`${id} is small ${r.width | 0}x${r.height | 0}`);
              if (parseFloat(getComputedStyle(e).fontSize) < 15) out.push(`${id} is under 15 px`);
            }
            const T = document.querySelector('.count'),
              q = s => document.querySelector(s).getBoundingClientRect();
            if (!sheet && ui.cur.id === 'play' && T.clientHeight) {
              const c = q('.count');
              if (q('#msg').bottom > c.bottom + 1 || q('#found').top < c.top - 1)
                out.push('the words don’t fit above the board');
            }
            if (document.documentElement.scrollWidth > W) out.push('scrolls sideways');
            return out;
          });
          if (r.length) bad.push(`${what}: ${r.join('; ')}`);
          await t.pic(`${what}-${w}x${h}${big ? '-big' : ''}`);
        };
        if (big) {
          await t.p.addStyleTag({ content: 'html{font-size:200%}' });
          await t.js(() => ui.text());
        }
        const g = await t.play(() => E.play(8999));
        await t.js(h => {
          E.guess(h[0]);
          E.guess(h[1]);
          const m = document.querySelector('#msg');
          m.textContent = 'She isn’t napping there. No found Pepper rules it out yet, so a hint may help.';
          m.className = 'loud long';
        }, g.homes);
        await wait(150);
        await look('board');
        const B = await t.js(() => document.querySelector('#board').clientWidth),
          side = w >= h,
          least = side
            ? Math.min(h - 2, w - Math.max(236, Math.min(560, w * 0.33)) - 2)
            : (big ? Math.min(w, h * 0.39) : Math.min(w, h - 325)) - 2;
        ok(`${n}: the board is ${B} wide`, B >= least);
        await t.p.tap('#pause');
        await wait(450);
        await look('pause');
        await t.p.tap('[data-a=look]');
        await wait(350);
        await look('styles');
        await t.p.tap('[data-a=ok]');
        await wait(350);
        await t.p.tap('[data-a=how]');
        await wait(350);
        await look('how');
        await t.js(() => ui.closeSheet());
        await wait(350);
        await t.js(() =>
          E.emit('win', {
            mode: 'd',
            id: '2026-12-27',
            ms: 3723000,
            stars: 3,
            perfect: true,
            best: true,
            pic: 3,
            earn: '7 days in a row! Pepper brought extra hints and a find.',
            seventh: true,
            points: 20,
            worth: 40,
            treats: 75,
            bowl: 9,
          }),
        );
        await wait(2100);
        await look('win');
        await t.js(() => {
          ui.cur.querySelector('.go, .main')?.blur;
          E.emit('adopt', {});
        });
        ok(`${n}: everything fits ${bad.join(' | ')}`, !bad.length);
        ok(`${n}: no errors ${t.errs}`, !t.errs.length);
        await t.c.close();
      }
  };
  for (const [k, f] of Object.entries({ rules, posters, sizes }))
    if (!ONLY || ONLY === k)
      try {
        await f();
      } catch (e) {
        ok(`${k}: ${e.message.split('\n').slice(0, 3).join(' ')}`, false);
      }
  await b.close();
  web.close();
  console.log(fails ? `play FAILS ${fails}` : 'play all passed');
  process.exit(fails ? 1 : 0);
})();
