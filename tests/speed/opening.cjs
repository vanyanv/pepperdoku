// How long does a torn pack keep somebody waiting? From the last bit of the seam until the cards rise, and until every card is the living one.
// node tests/speed/opening.cjs      PACKS=0,3   places in PACKS      AHEAD=1500   ms the pack is on the screen before it is opened
//   NET=4g|slow|none      how fast its pictures come      FAIL=900   fails when somebody waits longer, in ms
// There is no graphics chip here, so drawing is far slower than on a phone. Compare two copies, one after the other, and take no number for a real one.
const { launch } = require('../lib/browser.cjs'),
  { serve } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs');

const PACKS = (process.env.PACKS || '0,3').split(',').map(Number),
  AHEAD = +(process.env.AHEAD ?? 1500),
  MOST = +process.env.FAIL || 0,
  NETS = { '4g': [9e6, 60], slow: [1.6e6, 150], none: null },
  NET = NETS[process.env.NET || '4g'];
const SAVE = {
  seen: '99.0.0',
  age: { ok: true, under: 0 },
  join: { lvl: true, rare: 0, day: '' },
  lvl: 140,
  set: { sound: false },
};

/** Runs in the frame. Resolves to [ms until the cards rise, ms until all are living ones, longest time without a frame meanwhile] */
const watchOpening = () =>
  new Promise(done => {
    const bar = document.querySelector('#bar'),
      deck = document.querySelector('#deck');
    let tornAt = 0,
      risenAt = 0,
      last = performance.now(),
      longest = 0;
    bar.querySelector('button').click();
    const look = now => {
      if (!tornAt && !bar.querySelector('button')) tornAt = now;
      if (tornAt && !risenAt) longest = Math.max(longest, now - last);
      last = now;
      if (!risenAt && deck.children.length) risenAt = now;
      const isDone = risenAt && !deck.querySelector('img');
      if (isDone || (tornAt && now - tornAt > 25000))
        return done([risenAt - tornAt, now - tornAt, longest].map(Math.round));
      return requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

(async () => {
  const server = await serve(),
    browser = await launch({
      bundled: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
  let isBad = false;
  for (const pack of PACKS) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }),
      page = await context.newPage(),
      line = await context.newCDPSession(page);
    await context.addInitScript(save => {
      if (window === top) localStorage.pepperdoku1 ??= save;
    }, JSON.stringify(SAVE));
    await page.goto(server.url);
    await nap(2500);
    if (NET) {
      await line.send('Network.enable');
      await line.send('Network.emulateNetworkConditions', {
        offline: false,
        downloadThroughput: NET[0] / 8,
        uploadThroughput: NET[0] / 8,
        latency: NET[1],
      });
    }
    await page.evaluate(async pack => {
      const { E } = await import(MODULES.engine),
        ui = await import(MODULES.ui);
      Object.assign(E.S.jar, { on: true, was: 99999, days: {} });
      Object.assign(E.S.packs, { seed: '00000000000000ab', keys: '', free: 0, log: '' });
      ui.go('packs', pack);
    }, pack);
    await page.waitForSelector('#open iframe', { state: 'attached' });
    await nap(AHEAD);
    await page.click('#packs .acts button');
    const frame = page.frames().find(each => /open(ing)?\//.test(each.url()));
    await frame.waitForSelector('#bar button', { timeout: 20000 });
    const [risen, all, longest] = await frame.evaluate(watchOpening);
    isBad ||= risen < 0 || (MOST && risen > MOST);
    console.log(
      `pack ${pack}: the cards rise after ${risen} ms, all five live after ${all} ms, longest time without a frame ${longest} ms`,
    );
    await context.close();
  }
  await browser.close();
  process.exit(isBad ? 1 : 0);
})().catch(error => {
  console.log(error);
  process.exit(1);
});
