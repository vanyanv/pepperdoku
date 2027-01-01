// The win opens out of the square of the last Pepper: on every size and in every mode, by hand or by a hint, ended by a tap, and not at all with less motion. Then the treat row, the strip over the board and a waiting button.
// node tests/browser/moment.cjs     PORT=8143
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { serve, save, boot } = require('../lib/serve.cjs'),
  nap = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (n, c, x) => {
  if (!c) fails++;
  console.log(c ? 'ok  ' : 'FAIL', n, c || x === undefined ? '' : JSON.stringify(x));
};
(async () => {
  const web = serve(+process.env.PORT || 8143),
    b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const FEW = { jar: { on: true, was: 5, days: {} } },
    NEARLY = { jar: { on: true, was: 13, days: {} } }; // treats before the win: a row with room, and one that fills up
  const open = async (o = {}, s = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...o }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(
      s => {
        localStorage.pepperdoku1 ||= s;
      },
      save({
        lvl: 40,
        naps: 300,
        set: { sound: false },
        stars: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i, 3])),
        ...s,
      }),
    );
    await p.goto(web.url);
    await nap(700);
    await p.evaluate(boot);
    await p.waitForFunction(() => ui.moves.on || ui.calm.matches);
    await nap(500);
    /** Everything found but one, in row k. */
    p.all = async (k = 2) => {
      await p.waitForFunction(() => E.G && !E.G.won && ui.cur.id === 'play');
      await nap(500);
      await p.evaluate(async k => {
        const { colOf } = await import('/rules/board-logic.js'),
          n = E.G.n,
          l = Array.from({ length: n }, (_, y) => y * n + colOf(E.G.s, y));
        window.last = l.splice(k, 1)[0];
        for (const i of l) {
          E.guess(i, true);
          await new Promise(r => setTimeout(r, 90));
        }
      }, k);
      await nap(900);
    };
    /** The last one, and what is there ms after it. Everything is read inside the page, by its own clock. */
    p.win = (ms = 560, how = 'E.guess(last,true)') =>
      p.evaluate(
        async ([ms, how]) => {
          const t = performance.now(),
            wait = ms => new Promise(r => setTimeout(r, ms));
          (0, eval)(how);
          let at = 0,
            scraps = 0;
          while (performance.now() - t < ms) {
            scraps ||= document.querySelectorAll('.scraps:not([hidden]) i').length;
            if (!at && ui.cur.id === 'end') at = performance.now() - t;
            await wait(8);
          }
          return {
            at: Math.round(at),
            door:
              !!document.querySelector('.door') &&
              getComputedStyle(document.querySelector('.door')).visibility === 'visible',
            board: !document.querySelector('#play').hidden,
            scraps,
            on: ui.cur.id,
            rest: !!document.querySelector('#end.rest'),
          };
        },
        [ms, how],
      );
    p.done = () =>
      p.evaluate(() => ({
        door: getComputedStyle(document.querySelector('.door')).visibility === 'visible',
        rest: !!document.querySelector('#end.rest'),
        board: !document.querySelector('#play').hidden,
        left: [...document.querySelectorAll('#end,#end .poster,#end .cat,#end .fit')].filter(
          e => e.style.background || /origin/.test(e.getAttribute('style') || ''),
        ).length,
        due: !!document.querySelector('.due,.fishes'),
      }));
    return p;
  };
  const still = d => !d.door && d.rest && !d.board && !d.left && !d.due;
  try {
    const level = async (p, n) => {
      await p.evaluate(async n => {
        if (n === 12) {
          E.S.lvl = 1549;
          return E.play(1549);
        }
        for (let i = 0; i < 900; i++)
          if (E.levelInfo(i).n === n) {
            E.S.lvl = i;
            return E.play(i);
          }
      }, n);
      await p.waitForFunction(n => E.G?.n === n, n);
    };
    const sizes = [
      [390, 844, [5, 7, 9, 12]],
      [320, 568, [8]],
      [844, 390, [7, 12]],
      [1280, 800, [11]],
    ];
    for (const [width, height, l] of sizes) {
      const p = await open({ viewport: { width, height } });
      for (const n of l) {
        await level(p, n);
        await p.all();
        const w = await p.win(),
          t = `${width}x${height}, ${n} by ${n}`;
        ok(
          `${t}: her square opens over the board, without confetti`,
          w.on === 'end' && w.door && w.board && !w.scraps,
          w,
        );
        ok(`${t}: half a second after her`, w.at >= 380 && w.at < 560, w.at);
        await nap(1700);
        const d = await p.done();
        ok(`${t}: then everything lies still, and nothing is left over`, still(d), d);
      }
      ok(`${width}x${height}: no errors`, !p.errs.length, p.errs);
      await p.context().close();
    }
    for (const [width, height] of [
      [375, 667],
      [360, 640],
      [320, 568],
      [390, 844],
    ])
      for (const wear of ['none', 'pirate', 'frostqueen']) {
        // every digit shows: nothing of her lies over it, from the moment both have landed
        const p = await open(
          { viewport: { width, height } },
          {
            ...FEW,
            ...(wear === 'none'
              ? {}
              : {
                  picks: { wear, card: '' },
                  packs: { seed: 'abcdef0123456789', keys: '', free: 0, log: '', more: 'pirate frostqueen' },
                }),
          },
        );
        await p.evaluate('E.play(21)');
        await p.all();
        const see = () =>
          p.evaluate(async () => {
            // where the picture of her has something in it, against where the ink of the digits is
            const f = document.querySelector('#end .fit'),
              t = f.getBoundingClientRect(),
              c = document.querySelector('#end .cat img'),
              front = getComputedStyle(f).zIndex > 0,
              r = c.getBoundingClientRect(),
              k = document.createElement('canvas');
            k.width = 100;
            k.height = Math.round((100 * r.height) / r.width);
            await c.decode();
            const x = k.getContext('2d');
            x.drawImage(c, 0, 0, k.width, k.height);
            const d = x.getImageData(0, 0, k.width, k.height).data;
            let over = 0;
            for (let y = 0; y < k.height; y++)
              for (let i = 0; i < 100; i++)
                if (d[(y * 100 + i) * 4 + 3] > 40) {
                  const X = r.left + ((i + 0.5) * r.width) / 100,
                    Y = r.top + ((y + 0.5) * r.width) / 100;
                  if (X > t.left && X < t.right && Y > t.top && Y < t.bottom - 6) over += (r.width / 100) ** 2;
                }
            const eyes = document.querySelector('#end .pep') ? r.top + r.height * 0.33 : r.top + r.height * 0.2;
            return {
              front,
              over: Math.round((100 * over) / (t.width * t.height)),
              high: Math.round(t.height),
              eyes: Math.round(eyes - t.bottom),
              worn: ui.worn(),
            };
          });
        await p.win(1000);
        const a = await see();
        await nap(1900);
        const z = await see(),
          tall = height > 800 && wear === 'none';
        /* there the tips of her ears reach into digits as high as her head */ ok(
          `${width}x${height}, ${wear}: the time is whole, as it opens and at rest`,
          z.worn === wear && [a, z].every(v => v.high >= 40 && v.eyes > 0 && (v.front || v.over <= (tall ? 25 : 2))),
          [a, z],
        );
        await p.context().close();
      }
    {
      const p = await open();
      for (const [name, go] of [
        ['daily', 'E.playDaily()'],
        ['endless', 'E.playEndless()'],
      ]) {
        await p.evaluate(go);
        await p.all(1);
        const w = await p.win();
        ok(`${name}: opens too`, w.door && w.on === 'end', w);
        await nap(2200);
        const d = await p.done();
        ok(`${name}: rests`, still(d), d);
      }
      await p.evaluate('E.play(5)');
      await p.all();
      await p.evaluate(async () => {
        for (let i = 0; i < 40; i++) {
          E.G.used.hints = 0;
          E.S.hints = 5;
          if (E.hint()?.kind === 'place') return;
          E.doHint();
          await new Promise(r => setTimeout(r, 60));
        }
      });
      /* hints that only cross out come first */ const h = await p.win(560, 'E.doHint()');
      ok('a hint that places her opens it, too', h.door && h.on === 'end', h);
      await nap(1700);
      ok('no errors', !p.errs.length, p.errs);
      await p.context().close();
    }
    {
      // taps
      const p = await open(),
        end = () => p.evaluate(() => ui.cur.id),
        at = async s => {
          const r = await p.locator(s).boundingBox();
          return [r.x + r.width / 2, r.y + r.height / 2];
        };
      await level(p, 7);
      await p.all();
      await p.win(760);
      await p.touchscreen.tap(195, 300);
      let d = await p.done();
      ok('a tap on the poster ends it at once', d.rest && !d.door && !d.due, d);
      await nap(500);
      ok('and does only that', (await end()) === 'end');
      const go = await at('#end .acts .go');
      await p.touchscreen.tap(...go);
      await nap(900);
      ok('the next tap plays', (await end()) === 'play');
      await p.all();
      await p.win(880);
      await p.touchscreen.tap(...go);
      await nap(900);
      ok('a tap on Play goes on, also while treats still fly', (await end()) === 'play');
      await p.all();
      await p.win(430);
      await p.touchscreen.tap(195, 420);
      await nap(120);
      d = await p.done();
      ok('a tap on the board before that: the poster is there, at rest', (await end()) === 'end' && !d.door, d);
      await nap(600);
      ok('and it stays', (await end()) === 'end');
      await p.evaluate(() => E.play(9));
      await p.all();
      await p.win(640);
      await p.keyboard.press('Shift');
      d = await p.done();
      ok('a key ends it', d.rest && !d.door, d);
      ok('no errors', !p.errs.length, p.errs);
      await p.context().close();
    }
    {
      // treats
      const p = await open({}, FEW);
      await level(p, 7);
      await p.all();
      await p.win(600);
      const q = '.cell.new',
        row = () =>
          p.evaluate(q => [...document.querySelectorAll('#end ' + q)].map(e => getComputedStyle(e).backgroundColor), q),
        a = await row();
      await nap(1500);
      const z = await row();
      ok('the places of new treats are empty until one lands', a.length > 0 && a.every((v, i) => v !== z[i]), [a, z]);
      ok('a row with room has nothing lit', !(await p.evaluate("!!document.querySelector('#end .treats.ready')")));
      await p.context().close();
      {
        const p = await open({}, NEARLY);
        await level(p, 7);
        await p.all();
        await p.win(600);
        const lit = () =>
            p.evaluate(() => {
              const r = document.querySelector('#end .treats');
              return [
                r.matches('.ready'),
                ...[...r.querySelectorAll('small,[data-open]')].map(e => +getComputedStyle(e).opacity),
              ];
            }),
          a = await lit();
        await nap(1700);
        const z = await lit();
        ok(
          'a row that fills up lights its words and Open, once the last treat is in',
          a[0] && a.length === 3 && !a[1] && !a[2] && z[1] === 1 && z[2] === 1,
          [a, z],
        );
        await p.context().close();
      }
    }
    {
      // the strip
      const p = await open();
      await p.evaluate('E.play(5)');
      await nap(1500);
      ok(
        'a new line comes up into the strip',
        await p.evaluate(async () => {
          E.hint();
          await new Promise(r => setTimeout(r, 60));
          return document.querySelector('#msg').getAnimations().length === 1;
        }),
      );
      const dots = calm =>
        p.evaluate(() => {
          const b = document.createElement('button');
          b.className = 'btn go busy';
          b.textContent = 'Getting it';
          document.querySelector('#app').append(b);
          const c = getComputedStyle(b, '::before'),
            r = [c.animationName, c.display];
          b.remove();
          return r;
        });
      ok('a waiting button: a dot walks', (await dots()).join() === 'walk,block', await dots());
      await p.context().close();
    }
    for (const [width, height] of [
      [320, 568],
      [390, 844],
    ]) {
      // the heart that is lost
      const p = await open({ viewport: { width, height } }, FEW);
      await level(p, 7);
      await nap(1800);
      const h = await p.evaluate(async () => {
        const { colOf } = await import('/rules/board-logic.js'),
          top = document.querySelector('#say').getBoundingClientRect().top;
        let low = 0;
        E.guess(colOf(E.G.s, 0) ? 0 : 1, true);
        for (let k = 0; k < 60; k++) {
          await new Promise(requestAnimationFrame);
          for (const e of document.querySelectorAll('.torn'))
            if (+getComputedStyle(e).opacity > 0.15) low = Math.max(low, e.getBoundingClientRect().bottom);
        }
        return [low, top];
      });
      ok(`${width}x${height}: the lost heart is gone before it comes to the words`, h[0] > 0 && h[0] <= h[1], h);
      await p.context().close();
    }
    {
      // less motion
      const p = await open({ reducedMotion: 'reduce' }, FEW);
      await level(p, 7);
      await p.all();
      const w = await p.win(120);
      ok('less motion: the poster is there at once, and nothing flies', w.on === 'end' && w.at < 100 && !w.door, w);
      await nap(400);
      ok(
        'with every treat in its place',
        await p.evaluate(
          () => !document.querySelector('.due,.fishes') && document.querySelectorAll('#end .cell.new').length > 0,
        ),
      );
      ok('no errors', !p.errs.length, p.errs);
      await p.context().close();
    }
  } catch (e) {
    fails++;
    console.log('FAIL', e.message.split('\n')[0]);
  }
  await b.close();
  web.close();
  console.log(fails ? `moment FAILS ${fails}` : 'moment all passed');
  process.exit(fails ? 1 : 0);
})();
