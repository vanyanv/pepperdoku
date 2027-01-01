const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
const LV = JSON.parse(fs.readFileSync(require('path').join(__dirname, '../../game/levels.json')));
const URL = process.env.U || 'http://localhost:8123/';
let fails = 0;
exports.LV = LV;
exports.ok = (n, c) => {
  if (!c) fails++;
  console.log(c ? 'ok  ' : 'FAIL', n);
};
exports.run = async (name, fn) => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const open = async (state, o = {}) => {
    const c = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      deviceScaleFactor: 1.5,
      ...o,
    });
    if (!o.mail) {
      if (state === undefined) state = {};
      if (typeof state === 'object') state = { seen: '99.0.0', age: { ok: true, under: 0 }, ...state };
    }
    /* no letter from Pepper and no age question, unless the test is about it */ const p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    if (state !== undefined)
      await p.addInitScript(
        s => {
          if (!sessionStorage.x) {
            sessionStorage.x = 1;
            localStorage.setItem('pepperdoku1', s);
          }
        },
        typeof state === 'string' ? state : JSON.stringify(state),
      );
    if (o.pre) await o.pre(p);
    await p.goto(URL);
    await p.waitForTimeout(500);
    p.sv = () =>
      p.evaluate(() => {
        dispatchEvent(new Event('pagehide'));
        return JSON.parse(localStorage.pepperdoku1);
      });
    p.at = async (n, i) => {
      const r = await p.locator('#board').boundingBox(),
        q = r.width * 0.032,
        u = (r.width - 2 * q) / n;
      return [r.x + q + ((i % n) + 0.5) * u, r.y + q + (((i / n) | 0) + 0.5) * u];
    };
    p.dbl = async (n, i) => {
      const [x, y] = await p.at(n, i);
      await p.mouse.click(x, y);
      await p.mouse.click(x, y);
      await p.waitForTimeout(60);
    };
    p.one = async (n, i) => {
      const [x, y] = await p.at(n, i);
      await p.mouse.click(x, y);
      await p.waitForTimeout(400);
    };
    p.solve = async lv => {
      for (let y = 0; y < lv.n; y++) await p.dbl(lv.n, y * lv.n + +lv.s[y]);
    };
    return p;
  };
  try {
    await fn(open);
  } catch (e) {
    fails++;
    console.log('FAIL', name, e.message.split('\n')[0]);
  }
  await b.close();
  console.log(name, fails ? 'FAILS ' + fails : 'all passed');
  process.exit(fails ? 1 : 0);
};
