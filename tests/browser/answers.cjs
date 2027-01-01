// How the board answers a touch: why a guess was wrong and how long that stays, what it cost in every mode, hints, silent touches, Undo, and the last board after a loss.
// node tests/browser/answers.cjs   (SHOTS=folder keeps pictures, U=address a server that is already running)
const { chromium } = require('playwright'),
  fs = require('fs'),
  { serve, save, boot } = require('../lib/serve.cjs'),
  D = process.env.SHOTS;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0;
const ok = (n, c, more = '') => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(more));
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(+process.env.PORT || 8213),
    b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const phone = async (o, { w = 390, h = 844, big, ...how } = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, ...how }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(
      s => {
        localStorage.pepperdoku1 ||= s;
      },
      save({ set: { near: false, fill: false }, ...o }),
    );
    await p.goto(web.url);
    await wait(300);
    await p.evaluate(boot);
    if (big) {
      await p.addStyleTag({ content: 'html{font-size:200%}' });
      await p.evaluate(() => ui.text());
    }
    p.look = n => (D ? p.screenshot({ path: `${D}/${n}.png` }) : 0);
    p.play = async (f, a) => {
      await p.evaluate(f, a);
      await p.waitForFunction(() => E.G && ui.cur.id === 'play' && !document.querySelector('#play').inert, null, {
        timeout: 9000,
      });
      await wait(700);
    };
    p.press = async i => {
      const q = await p.evaluate(i => {
        const r = document.querySelector('#board').getBoundingClientRect(),
          n = E.G.n;
        return [r.x + (((i % n) + 0.5) * r.width) / n, r.y + ((((i / n) | 0) + 0.5) * r.height) / n];
      }, i);
      await p.touchscreen.tap(...q);
    };
    p.twice = async i => {
      await p.press(i);
      await p.press(i);
    };
    p.home = y => p.evaluate(y => y * E.G.n + parseInt(E.G.s[y], 36), y);
    p.wrong = rule =>
      p.evaluate(
        rule =>
          [...E.G.st.keys()]
            .filter(
              i =>
                E.G.st[i] !== 2 &&
                !E.G.bad[i] &&
                parseInt(E.G.s[(i / E.G.n) | 0], 36) !== i % E.G.n &&
                E.why(i).rule === rule,
            )
            .at(-1),
        rule,
      );
    p.msg = () => p.evaluate(() => document.querySelector('#msg').textContent);
    p.now = () =>
      p.evaluate(() => {
        const s = q => document.querySelector(q),
          on = e => !!e && getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).display !== 'none',
          r = s('#cost b').getBoundingClientRect(),
          b = s('#board').getBoundingClientRect();
        return {
          tag: on(s('#cost')) ? s('#cost').textContent : '',
          inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1,
          frame: on(s('#mark')),
          pale: document.querySelectorAll('#cells .dim').length,
          strip: s('#say').className,
          msg: s('#msg').textContent,
          hits: E.G.treats,
        };
      });
    p.done = async n => {
      ok(`${n}: no errors`, !p.errs.length, p.errs);
      await c.close();
    };
    return p;
  };
  // A mistake says why, and its reason waits to be read
  let p = await phone({ lvl: 15 }),
    x;
  await p.play(() => E.play(15));
  for (const y of [0, 1]) {
    await p.twice(await p.home(y));
    await wait(450);
  }
  await wait(700);
  await p.twice(27);
  await wait(500);
  x = await p.now();
  await p.look('mistake');
  ok(
    'the plan’s square: the framed row would have no free square',
    x.msg === 'Not here. The framed row would have no free square left.' &&
      x.frame &&
      x.pale > 30 &&
      x.strip === 'wrong',
    x,
  );
  ok('what it cost stands beside it', x.tag === 'Mistake. 2 lives left' && x.inside, x);
  await wait(3500);
  x = await p.now();
  ok('all of it is still there after four seconds', x.frame && x.tag && x.pale > 30 && /framed row/.test(x.msg), x);
  await p.press(0);
  await wait(200);
  x = await p.now();
  ok(
    'and gone with the next touch, which counts',
    !x.frame &&
      !x.tag &&
      !x.pale &&
      x.msg === '5 still napping.' &&
      x.strip === '' &&
      (await p.evaluate(() => E.G.st[0])) === 1,
    x,
  );
  await wait(500);
  // Touches that change nothing
  await p.press(27);
  await wait(80);
  ok('a tap on a mistake answers', (await p.msg()) === 'She isn’t here. You tried this one.', await p.msg());
  await p.press(await p.home(0));
  await wait(80);
  ok('a tap on Pepper, too', (await p.msg()) === 'Pepper is already here.');
  ok('and neither changes anything', await p.evaluate(() => E.G.treats === 2 && E.G.found === 2));
  await wait(800);
  await p.press(40);
  await wait(420);
  await p.press(40);
  await wait(80);
  ok(
    'a slow double tap says how',
    (await p.evaluate(() => E.G.st[40])) === 0 && /tap twice faster/.test(await p.msg()),
    await p.msg(),
  );
  // A hint is the next touch, also with the key
  {
    const q = await phone({ lvl: 15 });
    await q.play(() => E.play(15));
    await q.evaluate(i => E.guess(i, false, true), await q.home(0));
    await wait(400);
    for (const [n, f] of [
      ['the button', () => q.tap('#hint')],
      ['the H key', () => q.keyboard.press('h')],
      ['the game itself', () => q.evaluate(() => E.hint())],
    ]) {
      await q.evaluate(i => E.guess(i, false, true), await q.wrong('col'));
      await wait(400);
      const was = await q.now();
      await f();
      await wait(400);
      const y = await q.now();
      ok(
        `a hint by ${n} takes the mistake's frame and tag away`,
        was.tag && !y.tag && !y.frame && (await q.evaluate(() => !!E.G.hint && !document.querySelector('#cells .bad'))),
        [was, y],
      );
      await q.evaluate(() => {
        E.closeHint();
        E.G.treats = 3;
      });
      await wait(300);
    }
    await q.done('hint after a mistake');
  }
  // Undo
  await p.evaluate(() => {
    while (E.canUndo) E.undo();
    E.stroke(() => {
      for (const i of [35, 36, 37, 38]) E.cross(i);
    });
  });
  await wait(400);
  await p.tap('#undo');
  await wait(60);
  x = await p.now();
  await p.look('undo');
  ok('Undo counts what it took back and frames it', x.msg === 'Took back 4 crosses.' && x.frame, x);
  await wait(1100);
  ok('the frames fade', !(await p.now()).frame);
  await p.evaluate(() => {
    while (E.canUndo) E.undo();
  });
  await p.tap('#undo', { force: true });
  await wait(80);
  ok('nothing to undo is said', (await p.msg()) === 'Nothing to undo.');
  // Hints
  const button = () => p.evaluate(() => document.querySelector('#doit').textContent);
  for (const y of [0, 1])
    if ((await p.evaluate(i => E.G.st[i], await p.home(y))) !== 2) {
      await p.evaluate(i => E.guess(i, false, true), await p.home(y));
      await wait(300);
    }
  await p.tap('#hint');
  await wait(300);
  ok('a reminder: Cross them off', (await button()) === 'Cross them off' && /This one is free/.test(await p.msg()));
  const paint = await p.evaluate(() => {
    const e = document.querySelector('#cells .tgt'),
      s = getComputedStyle(e),
      a = getComputedStyle(e, '::after');
    return [s.backgroundColor, s.outlineColor, a.backgroundColor];
  });
  ok(
    'white squares, black X, black frame',
    paint[0] === 'rgb(255, 255, 255)' && paint[1] === 'rgb(15, 13, 14)' && paint[2] === 'rgb(15, 13, 14)',
    paint,
  );
  for (let k = 0; k < 4 && (await button()) !== 'Place her'; k++) {
    await p.evaluate(() => E.doHint());
    await wait(300);
    await p.tap('#hint');
    await wait(400);
  }
  await p.look('hint');
  ok(
    'only one square is free: Place her',
    (await button()) === 'Place her' &&
      /Only one square is still free in this row, so Pepper goes here/.test(await p.msg()),
    [await button(), await p.msg()],
  );
  await p.tap('#doit');
  await wait(500);
  ok('and it does', (await p.evaluate(() => E.G.found)) === 3);
  // The loss
  for (let k = 0; k < 2; k++) {
    await p.evaluate(i => E.guess(i, false, true), await p.wrong('col'));
    await wait(500);
  }
  await wait(2300);
  await p.look('loss');
  x = await p.evaluate(() => {
    const s = ui.cur,
      l = s.querySelector('.lastb'),
      a = l?.getBoundingClientRect(),
      b = s.querySelector('.slab').getBoundingClientRect();
    return {
      big: s.querySelector('.fit').textContent,
      word: s.querySelector('.slab b').textContent,
      note: s.querySelector('.slab i').textContent,
      last: l?.innerText,
      label: l?.getAttribute('aria-label'),
      fits: a?.top > 60 && a.bottom <= b.top + 1,
      buttons: [...s.querySelectorAll('.acts button')].map(
        b => b.textContent + (b.classList.contains('go') ? '*' : ''),
      ),
    };
  });
  ok(
    'the loss: the count, the last board and why',
    x.big === '3 of 7' &&
      x.word === 'No lives left' &&
      x.note === 'You found 3 of 7. Try again: same board, turned around.' &&
      /Your last guess/i.test(x.last) &&
      /This column already had its Pepper/.test(x.last) &&
      /row \d, column \d/.test(x.label) &&
      x.fits,
    x,
  );
  ok('Try again, Home', x.buttons.join() === 'Try again*,Home', x.buttons);
  await p.done('a level');
  // What it costs in the other modes, on every size
  p = await phone({ lvl: 40 });
  await p.play(() => E.rush());
  await p.evaluate(i => E.guess(i, false, true), await p.wrong('none'));
  await wait(300);
  x = await p.now();
  ok('Rush has one life', x.tag === 'Mistake. The run is over' && !/hint/i.test(x.msg), x);
  await p.look('rush');
  await p.done('Rush');
  p = await phone({ lvl: 40 });
  await p.play(() => E.brave({ id: 'x.0', n: 5, r: 'aabbcaabbcaddbcaddeeadeee', zero: performance.now() }));
  await p.evaluate(i => E.guess(i, false, true), await p.wrong('none'));
  await wait(200);
  x = await p.now();
  ok('Hardcore, too', x.tag === 'Mistake. The run is over', x);
  await p.look('hardcore');
  await p.done('Hardcore');
  p = await phone({ lvl: 40 });
  await p.play(() => E.race({ round: 1, n: 5, r: 'aabbcaabbcaddbcaddeeadeee', zero: performance.now() }));
  await p.evaluate(i => E.guess(i, false, true), await p.wrong('none'));
  await wait(200);
  x = await p.now();
  ok('1v1 has none, and no help', x.tag === 'Mistake. 10 seconds' && !x.frame, x);
  await p.look('race');
  await wait(10300);
  x = await p.now();
  ok('after ten seconds it is gone', !x.tag, x);
  await p.done('1v1');
  for (const [w, h, big] of [
    [280, 653],
    [320, 568],
    [844, 390],
    [390, 844, true],
    [320, 568, true],
    [844, 390, true],
  ]) {
    const n = `${w}x${h}${big ? ' at 200 %' : ''}`;
    p = await phone({ lvl: 9000 }, { w, h, big });
    await p.play(() => E.play(9000));
    const bad = [];
    for (const i of await p.evaluate(() => {
      const n = E.G.n;
      return [0, n - 1, n * n - n, n * n - 1, (n >> 1) * n + (n >> 1)];
    })) {
      await p.evaluate(() => {
        E.G.treats = 3;
      });
      await wait(320);
      if ((await p.evaluate(i => E.guess(i, false, true), i)) !== 'slip') continue;
      await wait(250);
      const x = await p.now();
      if (!x.inside || !x.tag) bad.push(i, x);
    }
    ok(`${n}: the tag stays on the board, in every corner`, !bad.length, bad);
    await p.evaluate(() => {
      E.G.treats = 1;
    });
    await wait(320);
    await p.evaluate(i => E.guess(i, false, true), (await p.wrong('none')) ?? (await p.wrong('row')));
    await wait(2600);
    await p.look(`loss-${w}x${h}${big ? '-big' : ''}`);
    x = await p.evaluate(() => {
      const l = document.querySelector('#end .lastb')?.getBoundingClientRect(),
        f = document.querySelector('#end .fit span').getBoundingClientRect();
      return [l?.top, f.bottom, l?.right, innerWidth, l?.bottom, innerHeight];
    });
    ok(
      `${n}: “Your last guess” is whole`,
      await p.evaluate(() => {
        const e = document.querySelector('#end .lastb b'),
          r = document.createRange();
        r.selectNodeContents(e);
        const t = r.getBoundingClientRect(),
          b = document.querySelector('#end .lastb').getBoundingClientRect();
        return (
          t.width > 20 &&
          e.scrollWidth <= e.clientWidth + 1 &&
          t.left >= b.left &&
          t.right <= b.right &&
          t.top >= b.top &&
          t.bottom <= b.bottom
        );
      }),
    );
    ok(`${n}: the last board stands under the number`, x[0] >= x[1] - 4 && x[2] < x[3] && x[4] <= x[5] + 1, x);
    await p.done(n);
  }
  {
    // the tag never lies on what is framed. First every place there is, by arithmetic: each square with each row, column and color, on every size of board
    p = await phone({ lvl: 9000 });
    const l = await p.evaluate(async () => {
      const { beside } = await import('./board/board-answers.js'),
        out = [],
        turn = performance.now();
      let k = 0;
      for (const n of [12, 9, 7, 5]) {
        let lv;
        for (let i = 0; i < 9000 && !lv; i++) if (E.levelInfo(i).n === n) lv = await E.peek(i);
        for (let i = 9000; i < 20000 && !lv; i++) if (E.levelInfo(i)?.n === n) lv = await E.peek(i);
        const r =
            lv?.r ||
            Array.from({ length: n * n }, (_, i) =>
              String.fromCharCode(97 + Math.min(n - 1, ((i / n) | 0) + (i % n > n / 2 ? 1 : 0))),
            ).join(''),
          all = [...Array(n * n).keys()],
          sets = [...Array(n).keys()]
            .flatMap(q => [all.filter(i => ((i / n) | 0) === q), all.filter(i => i % n === q)])
            .concat([...new Set(r)].map(c => all.filter(i => r[i] === c)).filter(s => s.length <= (n * n) / 3));
        for (const B of [276, 316, 390, 640])
          for (const i of all)
            for (const s of sets) {
              k++;
              const at = beside(n, i, ['Mistake.', '2 lives left'], true, s, [], B);
              if (!at || at.over > 0) out.push([n, B, i, s[0], s[1]]);
            }
      }
      return {
        k,
        out: out.length,
        some: out.slice(0, 5),
        ms: Math.round(((performance.now() - turn) / k) * 100) / 100,
      };
    });
    ok(`the tag has a free place beside every framed row, column and color (${l.k} cases)`, l.k > 20000 && !l.out, l);
    await p.done('places');
  }
  for (const [w, h] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    // and then on the screen: a wrong guess on every square of 12 by 12, and the tag as it is drawn
    p = await phone({ lvl: 9000 }, { w, h, reducedMotion: 'reduce' });
    await p.play(() => E.play(1549));
    const r = await p.evaluate(async () => {
      const $ = s => document.querySelector(s),
        nap = ms => new Promise(f => setTimeout(f, ms)),
        n = E.G.n,
        bad = [];
      let k = 0;
      for (let i = 0; i < n * n; i++) {
        if (parseInt(E.G.s[(i / n) | 0], 36) === i % n) continue;
        E.G.treats = 3;
        E.G.bad[i] = 0;
        const { cells } = E.why(i);
        if (E.guess(i, false, true) !== 'slip') continue;
        await nap(110);
        k++;
        const t = $('#cost b').getBoundingClientRect(),
          b = $('#board').getBoundingClientRect(),
          hit = (cells.length ? cells : [i]).some(c => {
            const e = $('#cells').children[(c / n) | 0].children[c % n].getBoundingClientRect();
            return t.left < e.right - 1 && t.right > e.left + 1 && t.top < e.bottom - 1 && t.bottom > e.top + 1;
          });
        if (hit || t.left < b.left - 1 || t.right > b.right + 1 || t.top < b.top - 1 || t.bottom > b.bottom + 1)
          bad.push(i);
      }
      return { n, k, bad };
    });
    ok(
      `${w}x${h}: a mistake on each square of 12 by 12, and the tag is never on what is framed`,
      r.n === 12 && r.k > 100 && !r.bad.length,
      r,
    );
    await p.done(`${w}x${h}, 12 by 12`);
  }
  await b.close();
  web.close();
  console.log(fails ? `FAILS ${fails}` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
