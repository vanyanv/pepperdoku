// How long after a tap does the first picture of the answer show? Taps every button a player can see, on every screen, on a slow phone. One that takes longer than MOST ms is named.
// node tests/speed/taps.cjs      SCR='packs|home 3'   screens whose name has that in it      MOST=48   VIEW=phone,desk      GAME=folder      ALL=1 prints every button
// From the finger going down, up or the click of it until the page's thread is through with the picture after it. The drawing itself isn't in it: there is no graphics chip here. A button over MOST gets another try, the better one counts.
// Two or three seconds a button, so ask for a few screens at a time. On a computer that does nothing else.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { full, server, nap, VIEWS, SAVE } = require('./fps.cjs');
const SCR = process.env.SCR && new RegExp(process.env.SCR),
  MOST = +process.env.MOST || 48,
  own = `Object.fromEntries(LIST.filter((t,i)=>i%2).map(t=>[t.id,1]))`;
const SCREENS = {
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['home ' + i, `ui.home(${i})`])),
  menu: `document.querySelector('#more').click()`,
  board: `E.play(150)`,
  pause: `E.play(150).then(()=>nap(900)).then(()=>document.querySelector('#pause').click())`,
  end: `(async()=>{await E.play(0);await nap(800);const s=LV[0];for(let y=0;y<s.length;y++)E.guess(y*s.length+ +s[y]);await nap(3000)})()`,
  packs: `ui.go('packs')`,
  'one pack': `ui.go('packs',3)`,
  treats: `ui.go('treats')`,
  stars: `ui.go('stars')`,
  album: `ui.go('album')`,
  'album pack': `ui.go('album',0)`,
  card: `ui.go('one','globe')`,
  'film card': `ui.go('one','sin_wheel')`,
  friend: `ui.go('theirs',{name:'SofaPirate',has:${own}})`,
  wardrobe: `ui.go('wardrobe')`,
  outfit: `ui.go('wardrobe','samurai')`,
  ...Object.fromEntries(
    'table who stats paws records poster asks account nick levels month endless pictures settings privacy news rivals modes'
      .split(' ')
      .map(n => [n, `ui.go('${n}')`]),
  ),
};
/** These leave the page, or end the player we test with. */
const NOT = /share|copy|save|delete|sign out|log out|reload|start over/i;
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({
      args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
      ...(process.env.CHROME && { executablePath: process.env.CHROME }),
    }),
    rows = [];
  for (const view of (process.env.VIEW || 'phone').split(',')) {
    const V = VIEWS[view],
      [width, height] = V.size,
      c = await b.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
        isMobile: V.touch,
        hasTouch: V.touch,
      }),
      p = await c.newPage(),
      d = await c.newCDPSession(p);
    p.on('dialog', x => x.dismiss());
    await c.addInitScript(s => {
      if (top === window && !localStorage.pepperdoku1) localStorage.pepperdoku1 = s;
      window.TAPS = [];
      for (const n of ['pointerdown', 'pointerup', 'click'])
        addEventListener(
          n,
          e => {
            if (!e.isTrusted) return;
            const at = performance.now();
            requestAnimationFrame(() => {
              const c = new MessageChannel();
              c.port1.onmessage = () =>
                TAPS.push([n, Math.round(performance.now() - e.timeStamp), Math.round(at - e.timeStamp)]);
              c.port2.postMessage(0);
            });
          },
          { capture: true, passive: true },
        );
    }, JSON.stringify(SAVE));
    await c.addInitScript(() => {
      for (const P of [self.WebGL2RenderingContext, self.WebGLRenderingContext])
        if (P)
          P.prototype.drawArrays =
            P.prototype.drawElements =
            P.prototype.drawArraysInstanced =
            P.prototype.finish =
              () => {};
    }); // see fps.cjs: no graphics chip here
    await p.goto(`http://localhost:${server.address().port}/`);
    await nap(1000);
    await full(p);
    await nap(3000);
    const open = async code => {
      await d.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await p.evaluate(async () => {
        E.S.acct.on = true;
        ui.closeSheet();
        document.querySelectorAll('dialog[open]').forEach(d => d.close());
        if (ui.cur.id === 'open') {
          ui.goBack();
          await nap(600);
        }
        if (E.G) E.quit();
        ui.home(0);
      });
      await nap(350);
      await p.evaluate(c => (0, eval)(c), code);
      await nap(700);
    };
    const list = () =>
      p.evaluate(() => {
        const top = [...document.querySelectorAll('dialog[open],#panel')]
            .filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden')
            .at(-1),
          seen = new Set(),
          l = [];
        for (const e of document.querySelectorAll('button,[role=button],[role=tab],.kard')) {
          const r = e.getBoundingClientRect(),
            x = r.x + r.width / 2,
            y = r.y + r.height / 2;
          if (r.width < 8 || x < 0 || y < 0 || x > innerWidth || y > innerHeight || e.disabled) continue;
          const h = document.elementFromPoint(x, y);
          if (!h || !(e.contains(h) || h.contains(e))) continue;
          const cls =
            (e.dataset.id ? 'row' : '') +
            (e.className.split?.(' ')[0] || '') +
            (e.parentElement.id || e.parentElement.className || '');
          const n = [...l].filter(o => o.cls === cls).length;
          if (n >= (cls.includes('kard') || /grid|list|rows/.test(cls) ? 1 : 6)) continue;
          l.push({
            x,
            y,
            cls,
            name: (e.getAttribute('aria-label') || e.textContent || e.id || cls)
              .trim()
              .replace(/\s+/g, ' ')
              .slice(0, 34),
          });
        }
        return l;
      });
    for (const s in SCREENS) {
      if (SCR && !SCR.test(s)) continue;
      await open(SCREENS[s]);
      const l = (await list()).filter(o => !NOT.test(o.name));
      let fresh = true;
      for (const o of l) {
        let best = null;
        for (let i = 0; i < 2; i++) {
          if (!fresh) await open(SCREENS[s]);
          fresh = false;
          await p.evaluate(() => {
            TAPS.length = 0;
          });
          await d.send('Emulation.setCPUThrottlingRate', { rate: V.slow });
          await nap(200);
          if (V.touch) await p.touchscreen.tap(o.x, o.y);
          else await p.mouse.click(o.x, o.y);
          await nap(450);
          const t = (await p.evaluate(() => TAPS)).sort((a, b) => b[1] - a[1])[0] || ['', 0, 0];
          if (!best || t[1] < best[1]) best = t;
          if (best[1] <= MOST) break;
        }
        rows.push([view, s, o.name, ...best]);
        if (best[1] > MOST || process.env.ALL)
          console.log(
            `${best[1] > MOST ? 'SLOW' : 'ok  '} ${view} ${s.padEnd(10)} ${o.name.padEnd(35)} ${String(best[1]).padStart(4)} ms   ${best[0]}, waited ${best[2]} for its turn`,
          );
      }
    }
    await c.close();
  }
  await b.close();
  server.close();
  const v = rows.map(r => r[4]).sort((a, b) => a - b),
    slow = rows.filter(r => r[4] > MOST);
  console.log(
    `\n${rows.length} buttons. Half answer within ${v[v.length >> 1]} ms, 95 of 100 within ${v[(v.length * 0.95) | 0]} ms, the slowest ${v.at(-1)} ms. ${slow.length} over ${MOST} ms`,
  );
  process.exit(slow.length ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
