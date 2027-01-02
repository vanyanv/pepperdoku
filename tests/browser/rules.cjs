// What every mode says about itself, what help costs on the Daily, the clock between two Hardcore boards, and fast taps.
// node tests/browser/rules.cjs     ONLY=words,daily,clock,taps runs some of it. SHOTS=folder keeps pictures.
const fs = require('fs'),
  paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { openPhone } = require('../lib/phone.cjs'),
  { picture } = require('../lib/pictures.cjs'),
  { report, runParts } = require('../lib/report.cjs'),
  { save } = require('../lib/saves.cjs'),
  { serve } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { ok, stopped, end } = report('rules');
let b, web;
const phone = async (o, { api: napping, ...context } = {}) => {
  const p = await openPhone(b, web.url, { save: save(o), settle: [400, 800], napping, context });
  p.look = name => picture(p, name);
  p.on2 = (id, ms = 9000) => p.waitForFunction(id => ui.cur.id === id, id, { timeout: ms, polling: 10 });
  p.text = s => p.evaluate(s => document.querySelector(s).innerText, s);
  p.solve = () =>
    p.evaluate(async () => {
      const g = E.G;
      for (let r = 0; r < g.n; r++) {
        E.guess(r * g.n + parseInt(g.s[r], 36));
        await new Promise(f => setTimeout(f, 60));
      }
    });
  p.slip = () =>
    p.evaluate(() => {
      const g = E.G;
      for (let i = 0; i < g.st.length; i++)
        if (parseInt(g.s[(i / g.n) | 0], 36) !== i % g.n && !g.bad[i] && !g.st[i]) {
          E.guess(i);
          break;
        }
      return document.querySelector('#msg').textContent;
    });
  p.mid = s =>
    p.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, s);
  p.done = async n => {
    ok(`${n}: no errors`, !p.errs.length, p.errs);
    await p.context().close();
  };
  return p;
};
const today = new Date(),
  day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
  { n, r, t } = JSON.parse(fs.readFileSync(paths.file('levels'))).daily[0],
  DAILY = { lvl: 40, dealt: { [day]: { n, r, t } } };
const hard = p =>
  p.evaluate(async () => {
    const m = await ui.go('hardcore');
    return !!m;
  });
const PARTS = {
  async words() {
    const p = await phone({ lvl: 40 }),
      rules = async n => {
        await p.tap('#pause');
        await nap(450);
        await p.tap('[data-a=how]');
        await nap(450);
        const t = await p.text('#panel');
        await p.look(`how-${n}`);
        await p.tap('[data-a=ok]');
        await nap(300);
        if (await p.isVisible('#panel [data-a=go]')) await p.tap('#panel [data-a=go]');
        await nap(300);
        return t;
      };
    await p.evaluate(() => E.play(40));
    await nap(1200);
    let t = await rules('level');
    ok('a level: three lives', /How to play/.test(t) && /one of your three lives/.test(t), t);
    t = await p.slip();
    ok(
      'its first wrong guess says why, or points to a hint',
      /A hint shows the next sure square|already has its Pepper|never touch|no free square/.test(t),
      t,
    );
    await nap(400);
    await p.slip();
    await nap(400);
    t = await p.slip();
    ok('its last one doesn’t', /No lives left/.test(t) && !/hint/.test(t), t);
    await nap(1500);
    await p.evaluate(() => E.rush());
    await nap(1300);
    t = await rules('rush');
    ok(
      'Rush: its own rules',
      /How Rush works/i.test(t) &&
        /3 minutes/.test(t) &&
        /One wrong guess ends the run/.test(t) &&
        !/three lives|costs a life/.test(t),
      t,
    );
    await p.tap('[data-m=pepper]');
    await nap(200);
    t = await p.text('#msg');
    ok('and its Pepper button says so', /costs the run/.test(t), t);
    t = await p.slip();
    ok('its wrong guess names no hint', /That ends the run/.test(t) && !/hint/.test(t), t);
    await nap(400);
    await p.look('slip-rush');
    await nap(2000);
    await hard(p);
    await nap(900);
    await p.tap('#hardcore .acts .go');
    await nap(1500);
    t = await rules('hardcore');
    ok(
      'Hardcore: its own rules',
      /How Hardcore works/i.test(t) && /one wrong guess ends the run/.test(t) && !/three lives/.test(t),
      t,
    );
    t = await p.slip();
    ok('its wrong guess names no hint', /That ends the run/.test(t) && !/hint/.test(t), t);
    await p.on2('fallen');
    ok('nor does the page after it', !/hint/i.test(await p.text('#fallen')));
    await p.evaluate(() => {
      ui.home(0);
    });
    await nap(600);
    await p.evaluate(async () => (await ui.lazy('play')).how());
    await nap(400);
    t = await p.text('#panel');
    ok('away from a board it tells of both', /three lives/.test(t) && /Rush and Hardcore give you only one/.test(t), t);
    await p.done('words');
    const q = await phone({ lvl: 40 });
    await q.evaluate(() => ui.home(2));
    await nap(700);
    await q.tap('.bd.rush');
    await nap(900);
    await q.look('rush-first');
    ok('before the very first Rush: the same rules', /Each one adds 5 seconds/.test(await q.text('#end')));
    await q.done('first Rush');
  },
  async daily() {
    const p = await phone(DAILY, { api: true });
    await p.evaluate(() => E.playDaily());
    await nap(1300);
    await p.look('daily-0');
    ok('the price is on the button', /adds 2 min/.test(await p.text('#hint')), await p.text('#hint'));
    await p.tap('#pause');
    await nap(400);
    await p.tap('[data-a=how]');
    await nap(400);
    ok(
      'the Daily: its own rules, with what help costs',
      /How the Daily works/i.test(await p.text('#panel')) &&
        /three lives and 2 minutes\. A hint costs 2 minutes, too, and Find Pepper 4\./.test(await p.text('#panel')),
      await p.text('#panel'),
    );
    await p.evaluate(() => ui.closeSheet());
    await nap(300);
    await p.tap('#hint');
    await nap(500);
    await p.look('daily-hint');
    ok('a hint is on the clock at once', /^2:0\d$/.test(await p.text('#time')), await p.text('#time'));
    await p.tap('#nohint');
    await nap(300);
    ok('closing it changes nothing', /^2:0\d$/.test(await p.text('#time')));
    await p.evaluate(() => {
      E.saveNow();
      ui.home(1);
    });
    await nap(700);
    await p.evaluate(() => E.playDaily());
    await nap(1200);
    ok('it is still there after a visit to Home', /^2:/.test(await p.text('#time')), await p.text('#time'));
    let s = await p.slip();
    ok('a wrong guess says what it added', /2 minutes added/.test(s), s);
    await nap(400);
    await p.look('daily-slip');
    ok('and it is on the clock', /^4:/.test(await p.text('#time')), await p.text('#time'));
    await p.solve();
    await p.on2('end');
    await nap(900);
    await p.look('daily-win');
    s = await p.text('#end');
    ok(
      'the poster shows the time that counts',
      /^4:\d\d/.test(await p.getAttribute('#end .poster', 'aria-label')) && /0:\d\d played, 4:00 added/.test(s),
      s,
    );
    ok('and it is kept', await p.evaluate(d => E.S.daily[d].added === 240000 && E.S.daily[d].ms < 60000, day));
    await p.evaluate(() => {
      E.quit();
      ui.go('month');
    });
    await nap(900);
    s = await p.getAttribute(`[data-day="${day}"]`, 'aria-label');
    ok('the calendar says the same', /found in 4:\d\d, 4:00 of it/.test(s), s);
    await p.look('daily-month');
    await p.evaluate(() => E.playDaily());
    await nap(1200);
    s = await p.text('#time');
    await p.slip();
    await nap(200);
    ok('a second go is free', /^0:/.test(s) && /^0:/.test(await p.text('#time')), s);
    await p.done('daily');
    const q = await phone({ ...DAILY, daily: { [day]: { ms: 14000, stars: 2, hints: 1, finds: 0 } } }, { api: true });
    await q.evaluate(() => ui.go('month'));
    await nap(900);
    s = await q.getAttribute(`[data-day="${day}"]`, 'aria-label');
    ok('a day from before counts its hint, too', /found in 2:14/.test(s), s);
    await q.done('old day');
  },
  async clock() {
    // 38.6 seconds: rounded, they were 39
    const p = await phone({ lvl: 40 });
    await hard(p);
    await nap(900);
    await p.tap('#hardcore .acts .go');
    await nap(1300);
    await p.evaluate(async () => {
      const g = E.G;
      for (let r = 0; r < g.n - 1; r++) {
        E.guess(r * g.n + parseInt(g.s[r], 36));
        await new Promise(f => setTimeout(f, 60));
      }
      g.zero -= 38600 - E.elapsed();
      E.guess((g.n - 1) * g.n + parseInt(g.s[g.n - 1], 36));
    });
    await nap(200);
    const board = await p.text('#time');
    await p.on2('end');
    await nap(900);
    const between = (await p.text('#end')).match(/([\d:]+) so far/)?.[1];
    await p.look('hardcore-between');
    await p.tap('#end .acts .go');
    await p.waitForFunction(() => ui.cur.id === 'play' && E.G && !E.G.won);
    const next = await p.text('#time');
    ok('the board, the poster and the next board agree', board === '0:38' && between === '0:38' && next === '0:38', [
      board,
      between,
      next,
    ]);
    await p.done('clock');
  },
  async taps() {
    await Promise.all(
      [0, 60, 120, 210].map(async d => {
        const p = await phone({ lvl: 40 }),
          playing = () => p.evaluate(() => ui.cur.id === 'play' && E.G?.mode === 'h' && !E.G.won);
        await hard(p);
        await nap(900);
        const start = await p.mid('#hardcore .acts .go');
        await p.evaluate(() => ui.home(2));
        await nap(900);
        await p.tap('.bd.hard');
        await p.on2('hardcore');
        await nap(d);
        await p.touchscreen.tap(...start);
        await nap(1400);
        ok(`Start, ${d} ms after its page came`, await playing());
        if (!(await playing())) return p.done(`${d} ms`);
        await p.solve();
        await nap(550);
        await p.touchscreen.tap(195, 300);
        await nap(d);
        await p.touchscreen.tap(...start);
        await nap(1500);
        ok(`Keep going, ${d} ms after a tap that brought it up`, await playing());
        await p.evaluate(() => {
          E.quit();
          E.play(40);
        });
        await nap(1300);
        const h = await p.mid('#hint'),
          y = await p.evaluate(() => {
            const r = document.querySelector('#doit').getBoundingClientRect();
            return [r.x + r.width * 0.2, r.y + r.height / 2];
          });
        /* not where Hint was: that is a double tap on Hint */ await p.touchscreen.tap(...h);
        await nap(d);
        await p.touchscreen.tap(...y);
        await nap(400);
        ok(`Do it, ${d} ms after Hint`, await p.evaluate(() => !E.G.hint && E.G.st.some(Boolean)));
        await p.evaluate(() => {
          E.quit();
          E.play(40);
        });
        await nap(1300);
        if (d < 200) {
          await p.touchscreen.tap(...h);
          await nap(d);
          await p.touchscreen.tap(...h);
          await nap(400);
          ok(`a double tap on Hint, ${d} ms apart, only opens it`, await p.evaluate(() => !!E.G.hint));
        }
        await p.done(`${d} ms`);
      }),
    );
  },
};
(async () => {
  web = await serve();
  b = await launch();
  await runParts(PARTS, { stopped, together: true });
  await b.close();
  web.close();
  end();
})();
