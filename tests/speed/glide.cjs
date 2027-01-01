// Which motion does the browser run by itself, and which does the page have to run? On an iPhone that is the difference between 120 and 60 pictures a second:
// Safari shows what the page draws at 60, but what the browser moves alone at 120 (webkit.org/blog/18684). It moves transform, translate, rotate, scale, opacity, filter and offset,
// and only with an easing it knows: linear, ease..., cubic-bezier. One with linear(...) or steps(...) goes to the page, up to Safari 27.3 at least.
// node tests/speed/glide.cjs      ONLY=home,board,...   PAGE='pack|card'   the parts and names of fps.cjs      JOBS=4   pages at the same time      ALL=1   prints what is fine, too      GAME=folder
// It runs the game as Safari gets it: see PLAIN in moves.js. Fails for motion that covers ground and isn't in FINE below. It counts no milliseconds, so other programs on the machine don't matter. About a minute.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { PARTS, full, server, nap, SAVE } = require('./fps.cjs');
const ONLY = process.env.ONLY?.split(','),
  PAGE = process.env.PAGE && new RegExp(process.env.PAGE),
  JOBS = +process.env.JOBS || 4;
/** Jumps on purpose: a blink, a stamp, a clock hand. `selector property`. */
const FINE = /^$/;
const watch = () => {
  const seen = new WeakSet(),
    GOOD = new Set(
      'transform translate rotate scale opacity filter backdropFilter webkitBackdropFilter offsetPath offsetDistance offsetPosition offsetAnchor offsetRotate'.split(
        ' ',
      ),
    ),
    raw = window.requestAnimationFrame.bind(window);
  window.pdSafari = true;
  window.G = { slow: new Map(), raf: new Map(), all: 0 };
  const name = e => {
    if (!e) return '?';
    const own = e.id
        ? '#' + e.id
        : e.tagName.toLowerCase() +
          [...e.classList]
            .slice(0, 2)
            .map(c => '.' + c)
            .join(''),
      up = e.id ? null : e.parentElement?.closest('[id]');
    return (up ? '#' + up.id + ' ' : '') + own;
  };
  const look = () => {
    for (const a of document.getAnimations()) {
      if (seen.has(a)) continue;
      seen.add(a);
      const f = a.effect,
        k = f?.getKeyframes?.() || [];
      if (!k.length) continue;
      G.all++;
      const props = [...new Set(k.flatMap(Object.keys))].filter(
          p => !/^(offset|computedOffset|easing|composite)$/.test(p),
        ),
        bad = props.filter(p => !GOOD.has(p) && new Set(k.map(x => x[p])).size > 1),
        ease = [f.getTiming().easing, ...k.slice(0, -1).map(x => x.easing)]
          .filter(x => /^(linear\(|steps|step-)/.test(x))
          .map(x => x.split('(')[0] + '(');
      if (bad.length || ease.length) {
        const key = `${name(f.target)}${f.pseudoElement || ''}  ${bad.join() || props.join()}${ease.length ? '  ' + [...new Set(ease)] : ''}  ${a.animationName || (a.transitionProperty ? 'transition' : 'js')}`;
        G.slow.set(key, (G.slow.get(key) || 0) + 1);
      }
    }
    raw(look);
  };
  raw(look);
  window.requestAnimationFrame = f => {
    const at = (new Error().stack.split('\n')[2] || '').replace(/.*\/([\w/]+\.js:\d+).*/, '$1');
    G.raf.set(at, (G.raf.get(at) || 0) + 1);
    return raw(f);
  };
};
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({
      args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
      ...(process.env.CHROME && { executablePath: process.env.CHROME }),
    }),
    todo = [],
    out = [];
  for (const part in PARTS)
    if (!ONLY || ONLY.includes(part))
      for (const n in PARTS[part]) if (!PAGE || PAGE.test(n)) todo.push([n, PARTS[part][n]]);
  await Promise.all(
    Array.from({ length: Math.min(JOBS, todo.length) }, async () => {
      const c = await b.newContext({
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 1,
          isMobile: true,
          hasTouch: true,
        }),
        p = await c.newPage(),
        d = await c.newCDPSession(p);
      await c.addInitScript(s => {
        if (top === window && !localStorage.pepperdoku1) localStorage.pepperdoku1 = s;
      }, JSON.stringify(SAVE));
      await c.addInitScript(watch);
      await p.goto(`http://localhost:${server.address().port}/`);
      await nap(1000);
      await full(p);
      await nap(2500);
      for (let t; (t = todo.shift());) {
        const [n, [code, , wait = 1700, first]] = t,
          run = c =>
            typeof c === 'string'
              ? p.evaluate(c => {
                  (0, eval)(c);
                }, c)
              : c(p, d, true);
        await p.evaluate(async () => {
          E.S.acct.on = true;
          ui.closeSheet();
          if (ui.cur.id === 'open') {
            ui.goBack();
            await nap(600);
          }
          if (E.G) E.quit();
          ui.home(0);
        });
        await nap(900);
        if (first) {
          await run(first);
          await nap(1800);
        }
        await p.evaluate(() => {
          G.slow.clear();
          G.raf.clear();
          G.all = 0;
        });
        await run(code);
        await nap(wait);
        out.push({ n, ...(await p.evaluate(() => ({ slow: [...G.slow], raf: [...G.raf], all: G.all }))) });
      }
      await c.close();
    }),
  );
  await b.close();
  server.close();
  const what = new Map();
  for (const o of out)
    for (const [k, x] of o.slow) {
      const w = what.get(k) || what.set(k, { x: 0, on: [] }).get(k);
      w.x += x;
      w.on.push(o.n);
    }
  const bad = [...what].filter(([k]) => process.env.ALL || !FINE.test(k)).sort(([a], [b]) => a.localeCompare(b));
  for (const [k, w] of bad)
    console.log(
      `${k}   x${w.x}   on ${w.on.slice(0, 4).join(', ')}${w.on.length > 4 ? ` and ${w.on.length - 4} more` : ''}`,
    );
  console.log('\nThe page itself draws, more than 20 times:');
  for (const o of out) {
    const l = o.raf.filter(([, x]) => x > 20);
    if (l.length) console.log(`  ${o.n}: ${l.map(([k, x]) => `${k} x${x}`).join(', ')}`);
  }
  const all = out.reduce((n, o) => n + o.all, 0);
  console.log(`\n${out.length} screens, ${all} animations, ${bad.length} kinds the page has to run`);
  process.exit(bad.length ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
