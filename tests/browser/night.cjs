// Night mode: does it follow the phone, do both switches work, and can every word on every screen be read?
// node tests/browser/night.cjs     PAGE=album   only screens with that in their name     VIEW=phone,small,desk     SHOTS=folder   keeps a picture of every screen     DAY=1   the same by day
// How words are judged: a picture of the screen without its words, and one with. What lies behind a word is the most common color in its box.
// Large words (24 px, or 18.7 px and bold) need 3 to 1, all others 4.5 to 1. Words with an outline are left out: the outline carries them.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  fs = require('fs'),
  { PARTS, full, server, nap, SAVE } = require('../speed/fps.cjs');
const PAGE = process.env.PAGE && new RegExp(process.env.PAGE),
  SHOTS = process.env.SHOTS,
  DAY = !!process.env.DAY,
  SIZES = { phone: [390, 844], small: [360, 640], desk: [1440, 900] };
let bad = 0;
const ok = (t, c) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', t);
};
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const EXTRA = {
  pause: [`E.play(150).then(()=>nap(900)).then(()=>document.querySelector('#pause').click())`, 'play', 2200],
  'board, some found': [
    `(async()=>{await E.play(150);await nap(500);const l=(await fetch('/levels.json').then(r=>r.json())).journey[150],s=String(l.s),n=s.length;for(let y=0;y<3;y++){E.guess(y*n+ +s[y]);await nap(200)}for(let i=0;i<n*n;i++){const r=i/n|0,c=i%n;if(r<3&&+s[r]!==c||r>2&&[0,1,2].some(y=>+s[y]===c))E.cross(i)}})()`,
    'play',
    2200,
  ],
  'table today': [`ui.go('table','day','friends')`, 'table'],
  'table everyone': [`ui.go('table','best','all')`, 'table'],
  'how it counts': [`ui.go('how')`, 'how'],
  'last week': [
    `(async()=>{const t=await import('/screens/leaderboard/leaderboard.js'),j=await fetch('/api/board?by=last&of=friends').then(r=>r.json());j.rows[1].me=true;ui.go('over',{...j,me:{...j.rows[1],before:9}})})()`,
    'over',
    1800,
  ],
  'settings, board': [`ui.go('settings',undefined,1)`, 'settings'],
  'settings, sound': [`ui.go('settings',undefined,2)`, 'settings'],
  'settings, help': [`ui.go('settings',undefined,3)`, 'settings'],
  'table hardcore ': [`ui.go('table','hard')`, 'table'],
  hardcore: [`ui.go('hardcore')`, 'hardcore'],
  'hardcore board': [
    `(async()=>{E.S.hard.run={};await ui.go('hardcore');await nap(700);document.querySelector('#hardcore .acts .go').click();for(let i=0;i<60&&E.G?.mode!=='h';i++)await nap(100);await nap(900);})()`,
    'play',
    3200,
  ],
  'hardcore asks': [
    `(async()=>{E.S.hard.run={};await ui.go('hardcore');await nap(700);document.querySelector('#hardcore .acts .go').click();for(let i=0;i<60&&E.G?.mode!=='h';i++)await nap(100);await nap(900);document.querySelector('[data-m=pepper]').click();const c=document.querySelectorAll('#cells .c')[+String(E.G.s[0])],r=c.getBoundingClientRect(),o={bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,isPrimary:true,button:0,pointerType:'mouse'};c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',o))})()`,
    'play',
    3800,
  ],
  'hardcore over': [
    `(async()=>{E.S.hard.run={};await ui.go('hardcore');await nap(700);document.querySelector('#hardcore .acts .go').click();for(let i=0;i<60&&E.G?.mode!=='h';i++)await nap(100);await nap(900);const w=[...Array(9).keys()].find(i=>i!==parseInt(E.G.s[0],36));E.guess(w,true)})()`,
    'fallen',
    5200,
  ],
  'wrong guess': [`E.play(151).then(()=>nap(500)).then(()=>E.guess(0)||E.guess(1))`, 'play', 1500],
  styles: [
    `E.play(150).then(()=>nap(900)).then(()=>{document.querySelector('#pause').click();document.querySelector('[data-a=look]').click()})`,
    'play',
    2200,
  ],
  ...Object.fromEntries(
    [...'edcba'].map(k => [
      'board style ' + k,
      [
        `E.S.set.look='${k}';E.S.set.own=true;E.play(150).then(()=>nap(300)).then(()=>{for(let i=7;i<18;i++)E.cross(i)})`,
        'play',
        1500,
      ],
    ]),
  ),
};
/** Every visible piece of text: its box, its color and how large it is. */
const words = () => {
  const out = [],
    w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (!n.data.trim()) continue;
    const e = n.parentElement,
      c = getComputedStyle(e);
    if (
      c.visibility !== 'visible' ||
      parseFloat(c.webkitTextStrokeWidth) > 0 ||
      e.closest('.vh,[hidden],.fit,noscript,[inert],[aria-disabled=true],.off')
    )
      continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (b.width < 4 || b.height < 4 || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight)
      continue;
    let cut = false;
    const mx = b.left + b.width / 2,
      my = b.top + b.height / 2;
    for (let q = e; q && !cut; q = q.parentElement)
      if (getComputedStyle(q).overflowX !== 'visible') {
        const k = q.getBoundingClientRect();
        cut = mx < k.left || mx > k.right || my < k.top || my > k.bottom;
      }
    if (cut) continue;
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    if (top && top !== e && !e.contains(top) && !top.contains(e)) continue;
    const px = parseFloat(c.fontSize);
    let o = 1;
    for (let q = e; q; q = q.parentElement) o *= +getComputedStyle(q).opacity;
    if (o < 0.95) continue;
    out.push({
      t: n.data.trim().slice(0, 24),
      at: `${e.tagName.toLowerCase()}.${e.className}<${e.parentElement.className || e.parentElement.id}`.slice(0, 60),
      c: c.color.match(/[\d.]+/g).map(Number),
      big: px >= 24 || (px >= 18.7 && +c.fontWeight >= 700),
      b: [b.left, b.top, b.width, b.height].map(Math.round),
    });
  }
  return out;
};
/** Reads the picture without words in the page itself, so no library is needed. */
const judge = async ({ png, list }) => {
  const i = new Image();
  i.src = 'data:image/png;base64,' + png;
  await i.decode();
  const e = document.createElement('canvas');
  e.width = i.width;
  e.height = i.height;
  const g = e.getContext('2d', { willReadFrequently: true });
  g.drawImage(i, 0, 0);
  const L = c => {
    const [r, g, b] = c.map(v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return list
    .map(w => {
      const d = g.getImageData(...w.b).data,
        n = {};
      for (let k = 0; k < d.length; k += 4) {
        const q = [d[k], d[k + 1], d[k + 2]].map(v => (v >> 3) << 3).join();
        (n[q] ||= [0, 0, 0, 0])[3]++;
        for (let j = 0; j < 3; j++) n[q][j] += d[k + j];
      }
      const m = Object.values(n).sort((a, b) => b[3] - a[3])[0],
        a = L(w.c.slice(0, 3)),
        b = L(m.slice(0, 3).map(v => v / m[3]));
      return {
        ...w,
        k: +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(1),
        on: m
          .slice(0, 3)
          .map(v => Math.round(v / m[3]))
          .join(),
      };
    })
    .filter(w => w.k < (w.big ? 3 : 4.5));
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }),
    URL = `http://localhost:${server.address().port}/`;
  const open = async (view, scheme) => {
    const [width, height] = SIZES[view],
      c = await b.newContext({
        viewport: { width, height },
        colorScheme: scheme,
        isMobile: view !== 'desk',
        hasTouch: view !== 'desk',
        reducedMotion: 'reduce',
      }),
      p = await c.newPage();
    p.on('pageerror', e => ok('no error on the page: ' + e.message, false));
    await c.addInitScript(s => {
      if (top === window && !localStorage.pepperdoku1) localStorage.pepperdoku1 = s;
    }, JSON.stringify(SAVE));
    await p.goto(URL);
    await nap(900);
    await full(p);
    await nap(1200);
    return p;
  };
  if (!PAGE && !DAY) {
    const p = await open('phone', 'light'),
      dark = () =>
        p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() !== '#fff'),
      cloth = () => p.evaluate(() => document.querySelector('#art>path').getAttribute('fill')),
      pick = async v => {
        await p.evaluate(() => ui.go('settings'));
        await nap(700);
        await p.click(`[data-night=${v}]`);
        await nap(100);
      };
    ok('a light phone: day', !(await dark()));
    await p.emulateMedia({ colorScheme: 'dark' });
    await nap(100);
    ok('the phone turns dark: night at once', await dark());
    await pick('off');
    ok('Off wins over the phone', !(await dark()));
    await p.emulateMedia({ colorScheme: 'light' });
    await pick('on');
    ok('On wins over the phone', await dark());
    await p.evaluate(() => E.saveNow());
    await p.reload();
    await nap(1200);
    ok('On is still there after a reload', await dark());
    await full(p);
    await nap(500);
    await pick('phone');
    ok('Like my phone: day again', !(await dark()));
    await p.evaluate(() => E.play(150));
    await nap(1300);
    const day = await cloth();
    await p.click('#pause');
    await nap(500);
    await p.click('[data-a=night]');
    await nap(100);
    ok('the switch in Pause: night', await dark());
    ok('and the board with it', (await cloth()) !== day);
    ok('and it says so', (await p.getAttribute('[data-a=night]', 'aria-checked')) === 'true');
    await p.click('[data-a=night]');
    await nap(100);
    ok(
      'and back, like the phone again',
      !(await dark()) && (await cloth()) === day && (await p.evaluate(() => E.S.set.night)) === 'phone',
    );
    await p.context().close();
  }
  await Promise.all(
    (process.env.VIEW || 'phone,desk').split(',').map(async view => {
      const p = await open(view, DAY ? 'light' : 'dark'),
        all = { ...EXTRA, ...Object.assign({}, ...Object.values(PARTS)) };
      for (const name in all) {
        if ((PAGE && !PAGE.test(name)) || /opening|closed|swipes|, back|board, home|zoom out|card out/.test(name))
          continue;
        const [code, id, wait = 1500, first] = all[name],
          guest = id === 'haul' || /hardcore/.test(name),
          run = c =>
            p.evaluate(c => {
              (0, eval)(c);
            }, c);
        await p.evaluate(async guest => {
          window.was ??= E.S.acct.on;
          E.S.acct.on = guest ? false : was;
          ui.closeSheet();
          if (ui.cur.id === 'open') {
            ui.goBack();
            await nap(600);
          }
          if (E.G) E.quit();
          if (E.S.set.look !== 'q') E.S.set.look = 'q';
          ui.home(0);
        }, guest);
        await nap(350);
        if (first) {
          await run(first);
          await nap(3200);
        }
        await run(code);
        await nap(wait);
        const at = await p.evaluate(() => ui.cur.id);
        if (at !== id) {
          ok(`${view} ${name}: ${at} is there and not ${id}`, false);
          continue;
        }
        const list = await p.evaluate(words);
        if (SHOTS) await p.screenshot({ path: `${SHOTS}/${view}-${name.replace(/\W+/g, '_')}.png` });
        const hide = await p.addStyleTag({
          content: '#app *{color:transparent!important;-webkit-text-stroke-color:transparent!important}',
        });
        await nap(60);
        const png = (await p.screenshot()).toString('base64');
        await hide.evaluate(e => e.remove());
        const low = await p.evaluate(judge, { png, list });
        ok(`${view} ${name}: ${list.length} pieces of text`, !low.length);
        for (const w of low) console.log(`       ${w.k}  "${w.t}"  ${w.at}  on ${w.on}`);
      }
    }),
  );
  await b.close();
  server.close();
  console.log(bad ? `night FAILS ${bad}` : 'night: all passed');
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
