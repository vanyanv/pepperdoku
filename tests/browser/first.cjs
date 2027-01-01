// The first steps: the lesson on level 1, what waits until later, free hints, the present after level 3, and that nobody who played before loses anything.
// node tests/browser/first.cjs     PORT=8176. ONLY=lesson,skip,steps,old runs some of it. SHOTS=folder keeps pictures. Browser: Chrome.
const { chromium } = require('playwright'),
  fs = require('fs'),
  { serve, boot } = require('../lib/serve.cjs'),
  D = process.env.SHOTS,
  ONLY = process.env.ONLY?.split(',');
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0;
const ok = (n, c, more = '') => {
    if (!c) fails++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(more));
  },
  wait = ms => new Promise(r => setTimeout(r, ms));
let b, web;
const phone = async (state, size = [390, 844]) => {
  const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true }),
    p = await c.newPage();
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  if (state)
    await p.addInitScript(s => {
      localStorage.pepperdoku1 ||= s;
    }, JSON.stringify(state));
  await p.goto(web.url);
  await wait(500);
  await p.evaluate(boot);
  await wait(700);
  p.look = n => (D ? p.screenshot({ path: `${D}/${n}.png` }) : 0);
  p.msg = () => p.evaluate(() => document.querySelector('#msg').textContent);
  p.seen = s =>
    p.evaluate(s => {
      const e = document.querySelector(s);
      return !!e && !e.hidden && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden';
    }, s);
  p.sq = i =>
    p.evaluate(i => {
      const r = document.querySelectorAll('.r>.c')[i].getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, i);
  p.one = async i => p.touchscreen.tap(...(await p.sq(i)));
  p.twice = async i => {
    await p.one(i);
    await wait(70);
    await p.one(i);
    await wait(450);
  };
  p.homes = () =>
    p.evaluate(() => {
      const g = E.G;
      return [...String(g.s)].map((c, y) => y * g.n + parseInt(c, 36));
    });
  p.st = i => p.evaluate(i => E.G.st[i], i);
  p.win = async () => {
    await p.evaluate(() => {
      const g = E.G;
      [...String(g.s)].forEach((c, y) => E.guess(y * g.n + parseInt(c, 36), false, true));
    });
    await wait(2400);
  };
  p.end = () => p.evaluate(() => document.querySelector('#end').innerText.replace(/\s+/g, ' '));
  p.tabs = () =>
    p.evaluate(() =>
      [...document.querySelectorAll('#index button')]
        .filter(b => !b.hidden && b.getBoundingClientRect().width > 0 && getComputedStyle(b).visibility !== 'hidden')
        .map(b => b.textContent.trim()),
    );
  p.done = async n => {
    ok(`${n}: no errors`, !p.errs.length, p.errs);
    await c.close();
  };
  return p;
};
/** A new player after n levels. */
const at = (n, more) => ({
  seen: '99.0.0',
  intro: true,
  tut: true,
  lvl: n,
  stars: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 3])),
  hints: 0,
  finds: 2,
  set: { fill: true },
  ...more,
});
const PARTS = {
  async lesson() {
    const p = await phone();
    await p.look('hello');
    await p.tap('#hello button:has-text("Play")');
    await wait(1300);
    const homes = await p.homes();
    let t = await p.msg();
    ok('one idea first, with its reason', /This color has one square/.test(t), t);
    await p.look('lesson1');
    ok(
      'no clock, no tools, no other button than the lesson’s',
      !(await p.seen('#time')) &&
        (await p.evaluate(() => getComputedStyle(document.querySelector('#mode')).opacity === '0')) &&
        /I know how to play/.test(await p.textContent('#lead')),
      await p.textContent('#lead'),
    );
    const a = await p.evaluate(() => [...document.querySelectorAll('.r>.c')].findIndex(e => e.matches('.want'))),
      y = Math.floor(a / 5) * 5;
    await p.one((a + 7) % 25);
    await wait(200);
    ok(
      'another square does nothing, and she still says what to do',
      !(await p.evaluate(() => E.G.st.some(Boolean))) && /bright square/.test(await p.msg()),
      await p.msg(),
    );
    await p.twice(a);
    await wait(300);
    t = await p.msg();
    ok('found her: the row', /each row/.test(t) && (await p.st(a)) === 2, t);
    await p.look('lesson2');
    for (let i = y; i < y + 5; i++)
      if (i !== a) {
        await p.one(i);
        await wait(330);
      }
    await wait(600);
    t = await p.msg();
    ok('her row crossed: the column', /each column/.test(t), t);
    await p.tap('#lead1');
    await wait(400);
    t = await p.msg();
    ok('then who can’t touch', /never touch/.test(t), t);
    await p.look('lesson4');
    await p.tap('#lead1');
    await wait(400);
    t = await p.msg();
    ok('then the next color', /one free square/.test(t), t);
    for (let i = 0; i < 25; i++)
      if (!homes.includes(i) && !(await p.st(i))) {
        await p.twice(i);
        break;
      }
    ok('a wrong guess costs no life here', (await p.evaluate(() => E.G.treats)) === 3);
    const right = homes.filter(i => i !== a).at(-1);
    await p.twice(right);
    ok('any right square counts, not only the one she meant', (await p.st(right)) === 2, await p.msg());
    for (const i of homes) if ((await p.st(i)) !== 2) await p.twice(i);
    await wait(2400);
    t = await p.end();
    ok('the first win is calm: one way on', /Play level 2/.test(t) && !/Share|points|0:/.test(t), t);
    await p.look('win1');
    await p.done('lesson');
  },
  async skip() {
    const p = await phone();
    await p.tap('#hello button:has-text("Play")');
    await wait(1300);
    await p.tap('#lead1');
    await wait(400);
    ok(
      'somebody who knows the game goes straight on',
      !(await p.evaluate(() => document.querySelector('#play').classList.contains('taught'))) &&
        !/tap it twice/.test(await p.msg()),
      await p.msg(),
    );
    const h = await p.homes();
    await p.twice(h[0]);
    ok('and may start anywhere', (await p.st(h[0])) === 2);
    for (const i of h.slice(1)) await p.twice(i);
    await wait(2200);
    ok('and wins', /Play level 2/.test(await p.end()), await p.end());
    await p.done('skip');
  },
  async steps() {
    let p = await phone(at(0));
    const tabs = async n => {
      await p.evaluate(n => {
        E.S.lvl = n;
        ui.home(0);
      }, n);
      await wait(500);
      return p.tabs();
    };
    ok('at first only the level', !(await tabs(1)).length, await p.tabs());
    await p.done('home');
    for (const [n, want] of [
      [3, 'Level Cards'],
      [5, 'Level Daily Cards'],
      [8, 'Level Daily Cards Outfits'],
      [10, 'Level Daily Cards Outfits Friends'],
      [12, 'Level Daily Modes Cards Outfits Friends'],
    ]) {
      p = await phone(at(n));
      const t = (await p.tabs()).join(' ');
      ok(`after level ${n}: ${want}`, t === want, t);
      await p.look(`home${n}`);
      await p.done(`home ${n}`);
    }
    p = await phone(at(1));
    await p.evaluate(() => E.play());
    await wait(1200);
    ok(
      'level 2: the way to ask how, no clock, no Maybe, no Find',
      (await p.seen('#ask')) &&
        !(await p.seen('#time')) &&
        !(await p.seen('[data-m=maybe]')) &&
        !(await p.seen('#find')),
    );
    await p.tap('#hint');
    await wait(700);
    ok('a hint is free, also with none left', await p.evaluate(() => !!E.G.hint && E.S.hints === 0), await p.msg());
    await p.look('hint');
    await p.tap('#doit');
    await wait(500);
    await p.tap('#ask');
    await wait(500);
    ok('how to play is one tap away', /How to play/.test(await p.innerText('#panel')));
    await p.look('how');
    await p.done('level 2');
    p = await phone(at(2));
    await p.evaluate(() => E.play());
    await wait(1200);
    await p.win();
    let t = await p.end();
    ok('after level 3 a present', /left you something/.test(t) && /See what/.test(t), t);
    await p.tap('#end button:has-text("See what")');
    await wait(1300);
    t = await p.evaluate(() => ui.cur.innerText);
    ok('her first pack, and one button', /Your first pack/.test(t) && /Open it/.test(t), t);
    await p.look('present');
    await p.done('present');
    p = await phone(at(7));
    await p.evaluate(() => E.play());
    await wait(1200);
    ok(
      'level 8: clock, Maybe and Find are there',
      (await p.seen('#time')) && (await p.seen('[data-m=maybe]')) && (await p.seen('#find')) && !(await p.seen('#ask')),
    );
    await p.look('level8');
    await p.win();
    t = await p.end();
    ok('the new page says so', /New: her outfits/.test(t), t);
    await p.done('level 8');
  },
  async old() {
    const p = await phone({ ...at(2), intro: undefined, hints: 5 });
    ok('who played before keeps every page', (await p.tabs()).length === 6, await p.tabs());
    await p.evaluate(() => E.play());
    await wait(1200);
    ok(
      'and every tool',
      (await p.seen('#time')) && (await p.seen('[data-m=maybe]')) && (await p.seen('#find')) && !(await p.seen('#ask')),
    );
    await p.tap('#hint');
    await wait(500);
    await p.tap('#doit');
    await wait(500);
    ok('and pays for hints as before', (await p.evaluate(() => E.S.hints)) === 4, await p.evaluate(() => E.S.hints));
    await p.done('old');
  },
};
(async () => {
  web = serve(+process.env.PORT || 8176);
  b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  await Promise.all(
    Object.keys(PARTS)
      .filter(k => !ONLY || ONLY.includes(k))
      .map(k => PARTS[k]().catch(e => ok(`${k} went through`, false, e.message.slice(0, 300)))),
  );
  await b.close();
  web.close();
  console.log(fails ? `first: FAILS ${fails}` : 'first: all passed');
  process.exit(fails ? 1 : 0);
})();
