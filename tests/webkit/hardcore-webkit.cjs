// Hardcore in WebKit, the engine Safari uses: a run and the list on several sizes. Needs Ubuntu's webkit2gtk-driver and xvfb.
// OUT=/tmp/v node site/build.mjs && xvfb-run -a -s "-screen 0 1500x1200x24" node tests/webkit/hardcore-webkit.cjs /tmp/v     SHOTS=folder keeps pictures
const { SPOTS, framedPhone, bareCopy } = require('../lib/framed-phone.cjs'),
  { report } = require('../lib/report.cjs'),
  { playing } = require('../lib/saves.cjs'),
  { startStand } = require('../lib/stand.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { startWebKit } = require('../lib/webkit.cjs'),
  { ok, stopped, end } = report('hardcore-webkit');
const base = playing();
/** What has to fit on a screen. */
const WORDS = 'button,.slab b,.slab i,.rule b,#sure b,#sure p,.sum p,#word,.says,#score,.rec,.tag,.lane b,small';
(async () => {
  const stand = await startStand(bareCopy(process.argv[2])),
    webkit = await startWebKit({ width: 1450, height: 1150 }),
    { js, until, on, open, press, put, look } = framedPhone(webkit, stand.url),
    pic = webkit.picture;
  const fits = async t => {
    await nap(500);
    await pic(t);
    const bad = await look(WORDS);
    ok(`${t} fits`, !bad.length, bad);
  };
  try {
    for (const [w, h] of [
      [390, 760],
      [320, 568],
      [844, 390],
      [768, 1000],
      [1280, 800],
    ]) {
      const t = `hc-${w}x${h}`,
        board = k => until(`pd.E.G?.mode === 'h' && pd.E.G.id.endsWith('.${k}') && !pd.E.G.won`).then(() => nap(700)),
        yes = async () => {
          await nap(330);
          await press('[data-sure=yes]');
        },
        sure = async i => {
          await put(i);
          await yes();
        },
        miss = async () => {
          const s = await js(SPOTS),
            N = await js('pd.E.G.n');
          return [...Array(N * N).keys()].find(i => !s.includes(i));
        };
      await open(w, h, base);
      await js(`pd.ui.go('hardcore'); 0`);
      await on('hardcore');
      await nap(500);
      await fits(t + '-start');
      await press('#hardcore .acts .go');
      await board(0);
      await put(await miss());
      ok(`${t} a double tap only asks`, await js(`!document.querySelector('#sure').hidden && !pd.E.G.lost`));
      await fits(t + '-ask');
      await press('[data-sure=no]');
      ok(`${t} and takes it back`, await js(`document.querySelector('#sure').hidden && !pd.E.G.lost && !pd.E.G.found`));
      for (const i of await js(SPOTS)) await sure(i);
      await on('end');
      await nap(900);
      await fits(t + '-cleared');
      await press('#end .acts .go');
      await board(1);
      await sure(await miss());
      await on('fallen');
      await nap(500);
      await fits(t + '-fallen');
      ok(`${t} the run ends after one`, (await js(`document.querySelector('#fallen .k').textContent`)) === '1');
      await js(`pd.ui.go('table', 'hard'); 0`);
      await on('table');
      await nap(700);
      await fits(t + '-list');
      ok(`${t} no errors`, !(await js('errs')).length, await js('errs'));
    }
  } catch (e) {
    stopped('the test', e);
    await pic('wk-failed').catch(() => {});
  }
  await webkit.stop();
  stand.stop();
  end();
})();
