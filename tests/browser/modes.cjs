// The Modes page and how Pepper brings each mode up after a win. node modes.cjs. Browser: Chrome.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  { serve, save, boot } = require('../lib/serve.cjs');
let fails = 0;
const ok = (n, c, more = '') => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(more));
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const web = serve(+process.env.PORT || 8163),
    b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  /** duel: with 1v1 in the build, as on the site. */
  const phone = async (o, duel = true) => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
        p = await c.newPage();
      p.errs = [];
      p.on('pageerror', e => p.errs.push(e.message));
      await p.addInitScript(s => {
        localStorage.pepperdoku1 ||= s;
      }, save(o));
      if (duel)
        await p.addInitScript(() =>
          new MutationObserver((_, x) => {
            if (document.head) {
              x.disconnect();
              const m = document.createElement('meta');
              m.name = 'pd-duel';
              m.content = '1';
              document.head.append(m);
            }
          }).observe(document, { childList: true, subtree: true }),
        );
      await p.goto(web.url);
      await wait(400);
      await p.evaluate(boot);
      await wait(700);
      p.cur = () => p.evaluate(() => (E.G && !document.querySelector('#play').hidden ? `play ${E.G.mode}` : ui.cur.id));
      p.band = async id => {
        await p.evaluate(() => ui.home(2));
        await wait(900);
        await p.tap('.bd.' + id);
        await wait(1100);
      };
      p.win = async i => {
        await p.evaluate(i => E.play(i), i);
        await wait(900);
        await p.evaluate(async () => {
          const g = E.G;
          for (let r = 0; r < g.n; r++) {
            E.guess(r * g.n + parseInt(g.s[r], 36));
            await new Promise(f => setTimeout(f, 60));
          }
        });
        await p.waitForFunction(() => ui.cur.id === 'end', null, { timeout: 9000 });
        await wait(500);
        return p.evaluate(() => [...document.querySelectorAll('.extras button')].map(e => e.textContent));
      };
      p.met = () => p.evaluate(() => ({ ...E.S.met }));
      return p;
    },
    end = async (p, n) => {
      ok(`${n}: no errors on the page`, !p.errs.length, p.errs);
      await p.context().close();
    },
    NEW = {
      rush: 'New for you: Rush',
      endless: 'Endless has any size',
      duel: '1v1: same board',
      hard: 'Hardcore, one life',
    },
    says = (l, id) => l.some(t => t.includes(NEW[id])),
    none = l => !Object.keys(NEW).some(id => says(l, id));
  try {
    /* ---------- the page ---------- */
    let p = await phone({ lvl: 40, join: { lvl: true, rare: 9, day: '' } });
    await p.evaluate(() => ui.home(2));
    await wait(800);
    ok(
      'four bands, and nothing else to press',
      (await p.evaluate(() =>
        [...document.querySelectorAll('.p-modes button')].map(b => b.querySelector('b').textContent).join(),
      )) === 'Rush,Endless,1v1,Hardcore',
    );
    ok(
      'the tab says Modes',
      (await p.evaluate(() => document.querySelectorAll('#index button')[2].textContent.trim())) === 'Modes',
    );
    ok(
      'the keyboard reaches the bands here only',
      (await p.evaluate(async () => {
        const t = () => [...document.querySelectorAll('.bd')].map(b => b.tabIndex).join(),
          a = t();
        ui.home(1);
        await new Promise(r => setTimeout(r, 900));
        return [a, t()].join(' ');
      })) === '0,0,0,0 -1,-1,-1,-1',
    );
    await p.band('rush');
    ok(
      'the first Rush says what it is',
      (await p.cur()) === 'end' && /3:00/.test(await p.innerText('.scr:not([hidden]):not(#home)')),
      await p.cur(),
    );
    await p.getByRole('button', { name: 'Not now' }).tap();
    await wait(900);
    ok(
      'Not now leads back to Modes, nothing was started',
      (await p.cur()) === 'home' &&
        (await p.evaluate(() => document.querySelector('.p-modes').classList.contains('on') && E.S.rush.runs === 0)),
    );
    await p.band('rush');
    await p.getByRole('button', { name: 'Start', exact: true }).tap();
    await wait(1200);
    ok('Start starts it', (await p.cur()) === 'play x', await p.cur());
    await p.evaluate(() => {
      E.quit();
    });
    await p.band('rush');
    ok('the next one starts at once', (await p.cur()) === 'play x', await p.cur());
    await p.evaluate(() => {
      E.quit();
    });
    await p.band('endless');
    ok('Endless opens', (await p.cur()) === 'endless', await p.cur());
    ok('and is known from then on', (await p.met()).endless === 9);
    await p.goBack().catch(() => {});
    await wait(900);
    ok(
      'back leads to Modes',
      (await p.cur()) === 'home' &&
        (await p.evaluate(() => document.querySelector('.p-modes').classList.contains('on'))),
      await p.cur(),
    );
    await p.evaluate(() => E.playEndless());
    await p.waitForFunction(() => E.G && E.G.mode === 'e');
    await wait(900);
    await p.evaluate(() => {
      const g = E.G;
      for (let i = 0; i < g.n * g.n; i++)
        if (parseInt(g.s[(i / g.n) | 0], 36) !== i % g.n) {
          E.cross(i);
          break;
        }
    });
    await p.evaluate(() => ui.home(0));
    await wait(700);
    await p.evaluate(() => ui.home(2));
    await wait(700);
    ok(
      'a board that waits is on its band',
      /waiting/.test(await p.innerText('.bd.endless')),
      await p.innerText('.bd.endless'),
    );
    await p.band('duel');
    ok('1v1 opens', (await p.cur()) === 'rivals', await p.cur());
    ok('and is known, too', (await p.met()).duel === 9);
    await p.evaluate(() => ui.cur.back?.());
    await end(p, 'page');
    p = await phone({ lvl: 40, rush: { best: 6, runs: 3 }, endless: { n: 8, tier: 2, won: 12 } }, false);
    ok(
      'without 1v1 in the build three bands, with what was done',
      (await p.evaluate(() =>
        [...document.querySelectorAll('.bd:not([hidden]) small')].map(b => b.textContent).join(),
      )) === 'Your best: 6 boards,12 boards done,One wrong guess ends it',
    );
    ok(
      'Endless left More',
      !(
        await p.evaluate(async () => {
          document.querySelector('#more, #moreTab')?.click();
          await new Promise(r => setTimeout(r, 600));
          return document.querySelector('#sheet').innerText;
        })
      ).includes('Endless'),
    );
    await end(p, 'two bands');
    p = await phone({
      lvl: 60,
      age: { ok: false, under: Date.now() - 864e5 },
      rush: { best: 6, runs: 3 },
      endless: { n: 8, tier: 2, won: 12 },
    });
    ok('no 1v1 for a child', !(await p.isVisible('.bd.duel')) && (await p.locator('.bd:not([hidden])').count()) === 3);
    {
      const l = await p.win(60);
      ok('nor a word of it after a win', none(l), l);
    }
    await end(p, 'child');
    /* ---------- after a win ---------- */
    p = await phone({ lvl: 10 });
    let l = await p.win(10);
    ok('level 11: nothing yet', none(l), l);
    l = await p.win(11);
    ok('level 12: Rush', says(l, 'rush'), l);
    let m = await p.met();
    ok('counted once, today', m.rush === 1 && m.day, m);
    l = await p.win(12);
    ok('one a day', none(l), l);
    await p.evaluate(() => {
      E.S.met.day = '2020-01-01';
    });
    l = await p.win(12);
    ok('not on a level that was solved before', none(l), l);
    l = await p.win(13);
    ok('a second time on another day', says(l, 'rush'), l);
    await p.evaluate(() => {
      E.S.met.day = '';
    });
    l = await p.win(14);
    ok('and never a third', none(l), l);
    await p.evaluate(() => {
      E.S.met.day = '';
      E.S.met.rush = 1;
    });
    l = await p.win(15);
    await p.locator('.scr:not([hidden]):not([inert]) .extras button', { hasText: 'Rush' }).last().tap();
    await wait(900);
    ok(
      'the button leads to the first Rush',
      (await p.cur()) === 'end' && (await p.getByRole('button', { name: 'Start', exact: true }).isVisible()),
      await p.cur(),
    );
    await end(p, 'Rush');
    p = await phone({ lvl: 60 });
    l = await p.win(60);
    ok('far along: one after the other, Rush first', says(l, 'rush'), l);
    await p.evaluate(() => {
      E.S.met.day = '';
    });
    l = await p.win(61);
    ok('then Endless', says(l, 'endless'), l);
    await p.evaluate(() => {
      E.S.met.day = '';
    });
    l = await p.win(62);
    ok('then 1v1', says(l, 'duel'), l);
    await end(p, 'far along');
    p = await phone({
      lvl: 60,
      rush: { best: 2, runs: 1 },
      endless: { n: 8, tier: 2, won: 1 },
      met: { day: '', rush: 0, endless: 0, duel: 9 },
    });
    l = await p.win(60);
    ok('nothing for a player who has tried them all', none(l), l);
    await p.evaluate(() => E.reset?.());
    await end(p, 'tried');
    const tried = {
        rush: { best: 2, runs: 1 },
        endless: { n: 8, tier: 2, won: 1 },
        met: { day: '', rush: 0, endless: 0, duel: 9, hard: 0 },
      },
      three = i => ({ [i - 1]: 3, [i - 2]: 3 });
    p = await phone({ lvl: 60, ...tried, stars: three(60) });
    l = await p.win(60);
    ok('three perfect boards in a row: Hardcore', says(l, 'hard'), l);
    await p.locator('.scr:not([hidden]):not([inert]) .extras button', { hasText: 'Hardcore' }).last().tap();
    await wait(900);
    ok('its button leads there', (await p.cur()) === 'hardcore', await p.cur());
    ok('and it is known, too', (await p.met()).hard === 9);
    await end(p, 'hardcore');
    p = await phone({ lvl: 60, ...tried, stars: { 59: 3, 58: 2 } });
    l = await p.win(60);
    ok('not after two', none(l), l);
    await end(p, 'two');
    p = await phone({ lvl: 20, ...tried, stars: three(20) });
    l = await p.win(20);
    ok('and not before level 35', none(l), l);
    await end(p, 'early');
  } catch (e) {
    fails++;
    console.log('FAIL', e.stack);
  }
  await b.close();
  web.close();
  console.log(fails ? `${fails} failed` : 'all good');
  process.exit(fails ? 1 : 0);
})();
