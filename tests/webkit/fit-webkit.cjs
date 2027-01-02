// The same checks as fit.cjs in WebKit, the engine of Safari and of every browser on an iPhone. Needs Ubuntu's webkit2gtk-driver and xvfb.
// xvfb-run -a -s "-screen 0 1500x1500x24" node tests/webkit/fit-webkit.cjs
//   ROUTES=home0,play   SIZES=390x844   TEXT=1 or 2   SHOTS=dir (of what is wrong; SHOTS_ALL=1: of all)   as in fit.cjs
const paths = require('../paths.cjs'),
  { SHOTS } = require('../lib/pictures.cjs'),
  { PAST_HELLO } = require('../lib/saves.cjs'),
  { serve } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { startWebKit } = require('../lib/webkit.cjs'),
  { look, GAME_ROUTES, MEANT, SHEETS, SERVER } = require('../browser/fit.cjs');
const SIZES = (process.env.SIZES || '320x568,375x667,390x844,430x932,844x390,768x1024')
    .split(',')
    .map(s => s.split('x').map(Number)),
  TEXTS = (process.env.TEXT || '1,2').split(',').map(Number),
  list = process.env.ROUTES?.split(',') || Object.keys(GAME_ROUTES);
/** What the build tells the page on the site, and a server that only knows the leaderboard. */
const HEAD = '<meta name="pd-api" content="api/board"><meta name="pd-duel" content="1">',
  api = address =>
    /board/.test(address)
      ? { body: SERVER }
      : { status: 503, body: { error: 'Pepper’s server is napping. Try again soon.' } };
/** What the screens are opened with, in the order the code below takes them. */
const MODULES = ['engine', 'ui', 'collection', 'account'].map(name => paths.url(name));
const save = JSON.stringify({
  ...PAST_HELLO,
  lvl: 160,
  me: { name: 'MidnightMochi7' },
  acct: { on: true, email: 'mochi.midnight@example.com', points: 12345, levels: 160, rank: 1234 },
});
(async () => {
  const web = await serve({ head: HEAD, api }),
    webkit = await startWebKit({ width: 1490, height: 1490 }),
    { wait: run } = webkit;
  let bad = 0,
    states = 0;
  const found = new Map(),
    notes = [];
  const code = `const f = document.getElementById('f').contentWindow; f.eval(args[0]); return await f.__do(args[1]);`; // runs in the frame, which is as large as the phone
  try {
    for (const text of TEXTS)
      for (const [w, h] of SIZES) {
        const at = `${w}x${h}${text > 1 ? ' large text' : ''}`;
        await webkit.goto(web.url + 'data/levels.json');
        await run(
          `localStorage.clear(); localStorage.pepperdoku1 = args[0]; document.documentElement.style.background = '#777'; document.body.style.margin = 0; document.body.innerHTML = '<iframe id="f" style="border:0;display:block;width:' + args[1] + 'px;height:' + args[2] + 'px"></iframe>'; await new Promise(r => { const f = document.getElementById('f'); f.onload = r; f.src = '/'; });`,
          save,
          w,
          h,
        );
        await nap(900);
        if (text > 1)
          await run(
            `const f = document.getElementById('f').contentWindow; f.document.documentElement.style.fontSize = '200%'; f.dispatchEvent(new f.Event('resize'));`,
          );
        for (const r of list)
          try {
            const src = GAME_ROUTES[r];
            if (!src) {
              notes.push('no screen called ' + r);
              continue;
            }
            await run(
              code,
              `window.__do = async code => { const [{ E }, ui, c, p] = await Promise.all(${JSON.stringify(MODULES)}.map(m => import(m))), wait = ms => new Promise(f => setTimeout(f, ms)), solution = async () => (window.lv ??= (await (await fetch('${paths.url('levels')}')).json()).journey)[E.G.id].s; ui.closeSheet(); if (E.G) E.quit(); ui.home(0); await Promise.race([(0, eval)('(E, ui, cards, people, wait, solution) => { ' + code + ' }')(E, ui, c.cards, p.people, wait, solution), wait(9000)]); }`,
              /^ui\.home\(0\);/.test(src) ? src : 'return ' + src,
            );
            await nap(900);
            const o = await run(code, `window.__do = async () => (${look})()`, ''),
              out = o.out;
            states++;
            const want = MEANT[r] || (/^home/.test(r) ? 'home' : r);
            if ((o.at !== want && r !== 'gift') || (SHEETS.has(r) && !o.sheet))
              out.push(['wrong screen', o.at || 'none', 'not ' + want]);
            for (const [k, what, more] of out) {
              const id = `${r} | ${k} | ${/target|reach/.test(k) ? what.replace(/\d+/g, 'N') : what}`;
              if (!found.has(id)) found.set(id, []);
              const l = found.get(id);
              if (!l.some(x => x[0] === at)) l.push([at, more]);
            }
            if (SHOTS && (out.length || process.env.SHOTS_ALL))
              await webkit.picture(`${r}-${w}x${h}${text > 1 ? '-large' : ''}`); // the whole window; the phone is its top left corner
          } catch (e) {
            notes.push(`${r} at ${at}: ${e.message}`);
          }
      }
  } catch (e) {
    notes.push(e.message);
  } finally {
    await webkit.stop();
    web.close();
  }
  let last = '';
  for (const [id, l] of [...found].sort(
    (a, b) => list.indexOf(a[0].split(' | ')[0]) - list.indexOf(b[0].split(' | ')[0]),
  )) {
    const [r, k, what] = id.split(' | ');
    bad++;
    if (r !== last) console.log('\n' + (last = r));
    console.log(
      `  ${k.padEnd(13)} ${what}   ${l.length}: ${l
        .slice(0, 4)
        .map(([a, m]) => a + (m ? ` (${m})` : ''))
        .join(', ')}`,
    );
  }
  if (notes.length) console.log('\nCould not be opened\n  ' + [...new Set(notes)].join('\n  '));
  console.log(`\nWebKit: ${states} states. ${bad ? 'FAILS ' + bad : 'Everything fits.'}`);
  process.exit(bad || notes.length || !states ? 1 : 0);
})();
