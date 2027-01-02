// Opens every screen at many sizes and looks for what doesn't fit: sideways scroll, text that is cut off or covered, buttons under
// other buttons or out of reach, targets under 44 px and text under 15 px.
// Usage: node tests/browser/fit.cjs [address]      Without an address it serves the game itself. The prototype: an address that ends with play.html
//   ROUTES=home,play   only these        SIZES=280x653,844x390   only these        TEXT=1 or TEXT=2   only normal or twice as large text
//   OUT=1   as somebody without an account        SAVE='{"lvl":4321}'   other things in the saved game
//   SHOTS=dir          pictures of the states where something is wrong (SHOTS_ALL=1: of all)        JSON=file   everything as data
// With the game's own files on the address (not a build), it opens the screens through ui.js. A build on this computer hands them over as window.pd (main.js).
const fs = require('fs'),
  path = require('path'),
  paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { SHOTS } = require('../lib/pictures.cjs'),
  { serve } = require('../lib/serve.cjs');
const GIVEN = process.argv[2] || process.env.U || '',
  PROTO = /play\.html/.test(GIVEN);
const SIZES = (
  process.env.SIZES ||
  '280x653,320x480,320x568,360x640,375x667,390x844,430x932,507x1024,568x320,667x375,844x390,932x430,768x1024,1024x768,1180x820,1440x900,717x512,1920x1080,2560x1440'
)
  .split(',')
  .map(s => s.split('x').map(Number));
const TEXTS = (process.env.TEXT || '1,2').split(',').map(Number);

/* ---------- the screens ---------- */
const PROTO_ROUTES =
  'level,daily,rush,cards,outfits,friends,menu,how,board,big,hint,wrong,pause,style,win,windaily,lose,rushend,packs,odds,deluxe,treats,stars,haul,album,card,locked,mystery,wardrobe,try,table,everyone,friend,me,invite,asks,month,levels,settings,news,letter,update,privacy,age,young,email,code,nick,hi,account,signout,erase,gone,guard,tour,join,gift'.split(
    ',',
  );
// In the page, with { E, ui, cards, people } at hand. Each may be a promise.
const GAME_ROUTES = {
  hard: 'ui.go("table", "hard")',
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => [`home${i}`, `ui.home(${i})`])),
  home5: 'people.refresh().then(() => ui.home(5))', // with the button for the requests
  play: 'E.play(0)',
  big: '(E.S.lvl = 4321, E.play(4321))',
  quilt: '(E.S.lvl = 4549, E.play(4549))',
  daily: 'E.playDaily()',
  rush: 'E.rush()',
  askSent: 'ui.go("asks", "sent")',
  askFriends: 'ui.go("asks", "friends")',
  hint: 'E.play(150).then(() => E.hint())',
  pause: 'E.play(150).then(() => document.querySelector("#pause").click())',
  win: 'E.play(0).then(async () => { const s = await solution(); for (let y = 0; y < s.length; y++) E.guess(y * s.length + +s[y]); await wait(2600); })',
  lose: 'E.play(1).then(async () => { const s = await solution(), n = s.length; for (let y = 0, k = 0; y < n && k < 3; y++) { E.guess(y * n + (+s[y] + 1) % n); k++; await wait(750); } await wait(1500); })',
  menu: 'ui.home(0); document.querySelector("#more").click()',
  ...Object.fromEntries(
    'packs treats stars album wardrobe table stats paws records poster month levels endless pictures settings privacy hidden news update duel hardcore hello age young email code nick hi account who gone guard asks gift review'
      .split(' ')
      .map(v => [v, `ui.go("${v}")`]),
  ),
  ...Object.fromEntries(
    Object.entries({ who: 5, paws: 2, records: 2, sees: 3 }).flatMap(([v, n]) =>
      Array.from({ length: n - 1 }, (_, i) => [
        `${v}${i + 2}`,
        `Promise.resolve(ui.go("${v}")).then(async () => { await wait(300); document.querySelector("#${v} [role=tab]:nth-child(${i + 2})").click(); })`,
      ]),
    ),
  ),
  stranger:
    'ui.lazy("profile").then(async () => ui.go("who", { ...await people.book("WWWWWWWWWWWWWW"), name: "WWWWWWWWWWWWWW" }))',
  card: 'ui.go("one", cards.LIST?.[0]?.id ?? "angel")',
  locked: 'ui.go("one", "dragon")',
  odds: 'Promise.resolve(ui.go("packs", 0)).then(async () => { await wait(300); [...document.querySelectorAll("#packs .acts button")].find(b => /odds/i.test(b.textContent)).click(); })',
};
const MEANT = {
    hard: 'table',
    big: 'play',
    quilt: 'play',
    daily: 'play',
    rush: 'play',
    askSent: 'asks',
    askFriends: 'asks',
    hint: 'play',
    pause: 'play',
    win: 'end',
    lose: 'end',
    menu: 'home',
    stranger: 'who',
    ...Object.fromEntries(
      ['who2', 'who3', 'who4', 'who5', 'paws2', 'records2', 'sees2', 'sees3'].map(v => [v, v.slice(0, -1)]),
    ),
    card: 'one',
    locked: 'one',
    odds: 'packs',
  },
  SHEETS = new Set(['pause', 'menu', 'odds']);
const names = [
    'WWWWWWWWWWWWWW',
    'Mochi',
    'BlanketThief99',
    'Nova',
    'MidnightMochi7',
    'illililiilil',
    'Captain Nap',
    'Ö',
  ],
  person = (name, i) => ({
    rank: i ? i * 137 : 1,
    name,
    days: 12,
    total: 3723000 - i * 9e4,
    helps: i % 3,
    levels: 14999 - i * 1500,
    points: 1234567 - i * 154320,
    me: i === 4,
    fav: 'northern',
    wear: 'astronaut',
  });
const SERVER = {
  ok: true,
  rows: names.map(person),
  me: person(names[4], 4),
  of: 12345,
  friends: names.slice(0, 4).map(person),
  asks: ['Captain Nap', 'WWWWWWWWWWWWWX'],
  sent: ['Ö'],
  takeback: true,
  shy: false,
  code: 'abcdefghij',
  name: names[0],
  how: { perfect: 1234, one: 88, more: 12 },
  naps: 98765,
  points: 1234567,
  levels: 14999,
  rank: 137,
  streak: 365,
  rush: 14,
  cards: 120,
  own: { northern: 1, queen: 2, angel: 9 },
  favs: ['northern', 'queen', 'angel'],
  days: [],
};
const only = process.env.ROUTES?.split(',');

/* ---------- what is wrong with the screen as it is now (runs in the page) ---------- */
function look() {
  const out = [],
    W = innerWidth,
    H = innerHeight,
    app = document.querySelector('#app') || document.body;
  const name = e => {
    const t = (e.getAttribute?.('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : ''}${t ? ` “${t}”` : ''}`;
  };
  const say = (kind, e, more = '') => out.push([kind, typeof e === 'string' ? e : name(e), more]);

  const sheet = document.querySelector('#sheet:not([hidden])'),
    css = new Map(),
    cs = e => css.get(e) || (css.set(e, getComputedStyle(e)), css.get(e));
  const shown = e => {
    if (sheet && !sheet.contains(e)) return false;
    for (let p = e; p && p !== document; p = p.parentElement) {
      const s = cs(p);
      if (
        s.display === 'none' ||
        s.visibility === 'hidden' ||
        +s.opacity === 0 ||
        p.inert ||
        p.hidden ||
        p.getAttribute('aria-hidden') === 'true'
      )
        return false;
    }
    return true;
  };
  const roll = (e, x) => {
    const s = cs(e)[x ? 'overflowX' : 'overflowY'];
    return (
      (s === 'auto' || s === 'scroll') && (x ? e.scrollWidth > e.clientWidth + 1 : e.scrollHeight > e.clientHeight + 1)
    );
  };
  /** What is left of a box inside everything that cuts it, and by how much it is cut on each side where it can't be scrolled to. */
  const cut = (el, b) => {
    let l = 0,
      r = 0,
      t = 0,
      d = 0,
      x = true,
      y = true;
    for (let p = el; p; p = p.parentElement) {
      const s = cs(p),
        root = p === document.documentElement,
        q = root ? { left: 0, top: 0, right: W, bottom: H } : p.getBoundingClientRect();
      if (x && (root || s.overflowX !== 'visible')) {
        if (roll(p, true)) x = false;
        else {
          l = Math.max(l, q.left - b.left);
          r = Math.max(r, b.right - q.right);
        }
      }
      if (y && (root || s.overflowY !== 'visible')) {
        if (roll(p, false)) y = false;
        else {
          t = Math.max(t, q.top - b.top);
          d = Math.max(d, b.bottom - q.bottom);
        }
      }
      if (s.position === 'fixed') {
        if (x) {
          l = Math.max(l, -b.left);
          r = Math.max(r, b.right - W);
        }
        if (y) {
          t = Math.max(t, -b.top);
          d = Math.max(d, b.bottom - H);
        }
        break;
      }
    }
    return { l, r, t, d };
  };

  if (document.documentElement.scrollWidth > W + 1)
    say('sideways', 'the page', `${document.documentElement.scrollWidth} in ${W}`);
  for (const e of app.querySelectorAll('*'))
    if (
      e.scrollWidth > e.clientWidth + 2 &&
      e.clientWidth &&
      roll(e, true) &&
      e.scrollHeight > e.clientHeight + 2 &&
      roll(e, false) &&
      shown(e)
    )
      say('sideways', e, `${e.scrollWidth} in ${e.clientWidth}`);

  const keys = [...app.querySelectorAll('button,a[href],input,select,textarea,[role=button],[tabindex="0"]')].filter(
    e => shown(e) && e.getBoundingClientRect().width > 0,
  );
  const texts = [],
    w = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode,
      e = n.parentElement;
    if (!n.data.trim() || !e || /^(STYLE|SCRIPT|OPTION|TITLE)$/.test(e.tagName) || e.closest('svg,.vh') || !shown(e))
      continue;
    const g = document.createRange();
    g.selectNodeContents(n);
    for (const b of g.getClientRects()) if (b.width > 1 && b.height > 1) texts.push([n, e, b]);
  }
  const seen = new Map(),
    told = new Set(),
    once = (n, k) => (told.has(k + n.data) ? false : told.add(k + n.data));
  for (const [n, e, b] of texts) {
    const s = cs(e),
      f = parseFloat(s.fontSize),
      t = { tagName: 'text', className: e.closest('[class]')?.className || '', textContent: n.data },
      big = e.closest('.fit');
    if (f < 14.9 && !big && once(n, 'small')) say('small text', t, `${f.toFixed(1)} px`);
    if (s.textOverflow === 'ellipsis' && s.overflowX !== 'visible') {
      if (e.scrollWidth > e.clientWidth + 1 && once(n, 'dots')) say('shortened', t, 'ends in …');
      seen.set(n, b);
      continue;
    }
    const own = e.closest('button')?.getBoundingClientRect();
    if (own && !big && (b.left < own.left - 2 || b.right > own.right + 2) && once(n, 'wide'))
      say('wider than its button', t, `${Math.round(Math.max(own.left - b.left, b.right - own.right))} px`);
    if (b.height && !big && once(n, 'broken'))
      for (const m of n.data.matchAll(/[\p{L}\d]{2,}/gu)) {
        const g = document.createRange();
        g.setStart(n, m.index);
        g.setEnd(n, m.index + m[0].length);
        if (new Set([...g.getClientRects()].filter(q => q.width > 1).map(q => Math.round(q.top))).size > 1) {
          say('broken word', t, m[0]);
          break;
        }
      }
    const v = b.height * 0.2,
      c = cut(e, { left: b.left, right: b.right, top: b.top + v, bottom: b.bottom - v }),
      slack = big ? b.width * (n.data.length < 2 ? 0.1 : 0.03) + 4 /* a single letter brings its own margins */ : 2.5; // a line's box is taller than its letters
    seen.set(n, b);
    if (c.l > b.width || c.r > b.width || c.t > b.height || c.d > b.height) {
      const pager = e.closest('.poster');
      if (!pager && once(n, 'gone')) say('out of reach', t, 'can’t be scrolled to');
      seen.delete(n);
      continue;
    } /* only what can be seen can lie under something */
    if (Math.max(c.l, c.r) > slack && once(n, 'cut'))
      say('cut off', t, `${Math.round(Math.max(c.l, c.r))} px at the ${c.l > c.r ? 'left' : 'right'}`);
    else if (Math.max(c.t, c.d) > 2.5 && !big && once(n, 'cut'))
      say('cut off', t, `${Math.round(Math.max(c.t, c.d))} px at the ${c.t > c.d ? 'top' : 'bottom'}`);
  }
  // scrolled into the middle, every button has to be the thing a finger hits, at its center and near its corners
  const isCell = e => e.closest('#cells,#board');
  let cells = 1e3;
  const rolls = [...app.querySelectorAll('*')]
    .filter(e => shown(e) && (roll(e, true) || roll(e, false)))
    .map(e => [e, e.scrollLeft, e.scrollTop]);
  const pinned = h => {
    for (let p = h; p; p = p.parentElement) if (cs(p).position === 'sticky') return true;
    return false;
  }; // a line that stays while its list moves under it
  for (const e of keys) {
    if (isCell(e)) {
      const b = e.getBoundingClientRect();
      cells = Math.min(cells, b.width, b.height);
      continue;
    }
    if (e.closest('.poster') && !e.matches('.on,.on *')) continue; // the other posters are a swipe away
    const inner = rolls.some(([r]) => r !== e && r.contains(e) && r.id !== 'pager');
    if (inner)
      for (const [r] of rolls)
        if (r !== e && r.contains(e) && r.id !== 'pager') {
          const q = r.getBoundingClientRect(),
            a = e.getBoundingClientRect();
          if (roll(r, false)) r.scrollTop += (a.top + a.bottom - q.top - q.bottom) / 2;
          if (roll(r, true)) r.scrollLeft += (a.left + a.right - q.left - q.right) / 2;
        } // only what a finger can scroll: scrollIntoView would push the screens themselves about
    const b = e.getBoundingClientRect(),
      label = e.closest('label')?.getBoundingClientRect(),
      big = label || b;
    const days = e.closest('.cal, .pf-paws'),
      week = days?.clientWidth || 999,
      isPaw = !!days?.matches('.pf-paws'),
      least = isPaw ? 34 : week < 330 ? week / 7 - 4 : 43.5;
    /* seven days side by side can't each have 44 px there, and the paws of a profile are a second way to the calendar: as large as its page lets them */ if (
      big.width < least ||
      big.height < (isPaw ? 24 : 43.5)
    )
      say('small target', e, `${Math.round(big.width)} x ${Math.round(big.height)}`);
    const k = 5,
      spots = [
        [(b.left + b.right) / 2, (b.top + b.bottom) / 2],
        [b.left + k, b.top + k],
        [b.right - k, b.top + k],
        [b.left + k, b.bottom - k],
        [b.right - k, b.bottom - k],
      ],
      over = new Set();
    let off = 0;
    for (const [x, y] of spots) {
      if (x < 0 || y < 0 || x >= W || y >= H) {
        off++;
        continue;
      }
      const h = document.elementFromPoint(x, y);
      if (h && h !== e && !e.contains(h) && !h.contains(e) && !(e.closest('label') && e.closest('label').contains(h))) {
        if (!pinned(h)) over.add(h.closest('button,a,input,select') || h);
      }
    }
    if (e.classList.contains('kard'))
      for (const h of [...over])
        if (
          h.classList?.contains('kard') &&
          h.parentElement === e.parentElement &&
          document.elementFromPoint(...spots[0])?.closest('.kard') === e
        )
          over.delete(h); // a hand of cards, fanned out on purpose
    if (cs(e).pointerEvents === 'none' || e.disabled || e.matches('.poster,.hit') || e.classList.contains('out'))
      continue;
    if (off > 2) say('out of reach', e, `at ${Math.round(b.left)}, ${Math.round(b.top)}`);
    else for (const h of over) say(h.matches('button,a,input,select') ? 'overlap' : 'covered', e, 'under ' + name(h));
  }
  rolls.forEach(([e, l, t]) => {
    e.scrollLeft = l;
    e.scrollTop = t;
  });
  // words that lie under a button they don't belong to
  for (const [n, e, b] of texts)
    if (seen.has(n) && !e.closest('.poster:not(.on)'))
      for (const k of keys) {
        if (k.contains(e) || isCell(k)) continue;
        const q = k.getBoundingClientRect(),
          v = b.height * 0.24,
          x0 = Math.max(b.left, q.left),
          x1 = Math.min(b.right, q.right),
          y0 = Math.max(b.top + v, q.top),
          y1 = Math.min(b.bottom - v, q.bottom);
        if (x1 - x0 > 3 && y1 - y0 > 3) {
          const h = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
          if (
            h &&
            k.contains(h) &&
            !rolls.some(([r]) => r.contains(e) && !r.contains(k)) &&
            !pinned(k) &&
            once(n, 'under')
          )
            say('text under', { tagName: 'text', className: '', textContent: n.data }, name(k));
        }
      }
  return {
    out,
    cells: cells < 1e3 ? Math.round(cells * 10) / 10 : null,
    at: [...document.querySelectorAll('.scr:not([hidden])')]
      .filter(e => sheet || !e.inert)
      .map(e => e.id)
      .join(),
    posters: document.querySelectorAll('.poster').length,
    sheet: !!sheet,
    empty: !app.innerText.trim() && !document.querySelector('iframe'),
  };
}

module.exports = { look, GAME_ROUTES, MEANT, SHEETS, SERVER }; // for fit-webkit.cjs

/* ---------- the run ---------- */
if (require.main === module)
  (async () => {
    const web = GIVEN ? { url: GIVEN, close() {} } : await serve(),
      b = await launch(),
      jobs = SIZES.flatMap(s => TEXTS.map(t => [s, t])),
      found = new Map(),
      notes = [],
      cells = {};
    let states = 0;
    const { VERSION: version } = await import(paths.file('config')),
      direct = !PROTO;
    const levels = direct ? JSON.parse(fs.readFileSync(paths.file('levels'))).journey : [],
      journey = levels.map(l => l.s);
    const routes = PROTO ? PROTO_ROUTES : Object.keys(GAME_ROUTES),
      list = only ? only.filter(r => routes.includes(r) || (notes.push(`no screen called ${r}`) && false)) : routes;
    const save = JSON.stringify({
      seen: version,
      lvl: 160,
      age: { ok: true, under: 0 },
      me: { name: 'MidnightMochi7' },
      acct: {
        on: !process.env.OUT,
        email: process.env.OUT ? '' : 'mochi.midnight@example.com',
        points: 12345,
        levels: 160,
        rank: 1234,
      },
      ...(process.env.SAVE ? JSON.parse(process.env.SAVE) : {}),
    });
    const one = async () => {
      while (jobs.length) {
        const [[w, h], text] = jobs.shift(),
          c = await b.newContext({
            viewport: { width: w, height: h },
            hasTouch: true,
            deviceScaleFactor: 1,
            reducedMotion: 'reduce',
            serviceWorkers: 'block',
          }),
          at = `${w}x${h}${text > 1 ? ' large text' : ''}`;
        await c.addInitScript(
          ([save, text]) => {
            try {
              localStorage.pepperdoku1 ??= save;
            } catch {}
            window.name = 'framed';
            if (text > 1) {
              const go = () => {
                document.documentElement.style.fontSize = text * 100 + '%';
              };
              document.documentElement
                ? go()
                : new MutationObserver((_, o) => {
                    if (document.documentElement) {
                      go();
                      o.disconnect();
                    }
                  }).observe(document, { childList: true });
            }
          },
          [save, text],
        );
        if (direct) {
          // the server, played by a list of names that are as wide as they may be
          await c.route(
            u => u.href.split(/[?#]/)[0] === new URL(web.url).href,
            async r => {
              const a = await r.fetch();
              return r.fulfill({
                response: a,
                body: (await a.text()).replace(
                  '<meta charset="utf-8">',
                  '<meta charset="utf-8"><meta name="pd-api" content="api/board"><meta name="pd-duel" content="1">',
                ),
              });
            },
          );
          await c.route('**/api/**', r =>
            /board/.test(r.request().url())
              ? r.fulfill({
                  contentType: 'application/json',
                  body: JSON.stringify(
                    /"deal"/.test(r.request().postData() || '') ? { ...SERVER, ...levels[40], s: undefined } : SERVER,
                  ),
                })
              : r.fulfill({
                  status: 503,
                  contentType: 'application/json',
                  body: '{"error":"Pepper’s server is napping. Try again soon."}',
                }),
          );
        }
        let p = null;
        const errs = [];
        const open = async hash => {
          if (p) await p.close();
          p = await c.newPage();
          p.on('pageerror', e => errs.push(e.message.split('\n')[0]));
          await p.goto(web.url + (hash ? '#' + hash : ''));
          await p.waitForTimeout(500);
        };
        if (direct) await open();
        for (const r of list)
          try {
            errs.length = 0;
            if (!direct) await open(r);
            else
              await p.evaluate(
                async ([code, s]) => {
                  const [{ E }, ui, c, a] = window.pd
                      ? [pd, pd.ui, pd, pd]
                      : await Promise.all(
                          [MODULES.engine, MODULES.ui, MODULES.collection, MODULES.account].map(m =>
                            import(m).catch(() => ({})),
                          ),
                        ),
                    wait = ms => new Promise(f => setTimeout(f, ms));
                  const solution = async () => s[E.G.id];
                  const cards = c.cards ?? {},
                    people = a.people;
                  ui.closeSheet?.();
                  if (E.G) E.quit();
                  ui.home(0);
                  await Promise.race([
                    (0, eval)(
                      `(E, ui, cards, people, wait, solution) => { ${/^ui\.home\(0\);/.test(code) ? code : 'return ' + code} }`,
                    )(E, ui, cards, people, wait, solution),
                    wait(9000),
                  ]);
                },
                [GAME_ROUTES[r], /solution/.test(GAME_ROUTES[r]) ? journey : null],
              );
            await p.waitForTimeout(direct ? 350 : 500);
            await p.evaluate(() =>
              Promise.race([
                Promise.all(
                  document
                    .getAnimations()
                    .filter(a => a.effect?.getTiming().iterations !== Infinity)
                    .map(a => a.finished.catch(() => {})),
                ),
                new Promise(f => setTimeout(f, 1500)),
              ]),
            );
            const { out, cells: q, empty, at: is, posters, sheet } = await p.evaluate(look);
            states++;
            if (q) cells[`${r} ${at}`] = q;
            if (empty) out.push(['empty', 'the screen', '']);
            if (direct) {
              const want = MEANT[r] || (/^home/.test(r) ? 'home' : r);
              if (r === 'gift' && is === 'home') out.length = 0; /* only there with a free pack waiting */
              else if (is !== want || (want === 'home' && !posters) || (SHEETS.has(r) && !sheet))
                out.push(['wrong screen', is || 'none', `not ${want}${SHEETS.has(r) ? ' with its sheet' : ''}`]);
            }
            for (const e of new Set(errs)) out.push(['error', e, '']);
            const seen = new Set();
            for (let [k, what, more] of out) {
              if (/target|reach/.test(k)) what = what.replace(/\d+/g, 'N');
              /* a row of the same thing is one thing */ const id = `${r} | ${k} | ${what}`;
              if (seen.has(id)) continue;
              seen.add(id);
              if (!found.has(id)) found.set(id, []);
              found.get(id).push([at, more]);
            }
            if (SHOTS && (out.length || process.env.SHOTS_ALL))
              await p.screenshot({ path: path.join(SHOTS, `${r}-${w}x${h}${text > 1 ? '-large' : ''}.png`) });
          } catch (e) {
            notes.push(`${r} at ${at}: ${e.message.split('\n')[0]}`);
            if (direct) await open().catch(() => {});
          }
        await c.close();
      }
    };
    const t0 = Date.now();
    await Promise.all(Array.from({ length: +process.env.JOBS || 4 }, one));
    await b.close();
    web.close();
    const sum = {};
    let last = '';
    for (const [id, l] of [...found].sort(
      (a, b) => list.indexOf(a[0].split(' | ')[0]) - list.indexOf(b[0].split(' | ')[0]) || b[1].length - a[1].length,
    )) {
      const [r, k, what] = id.split(' | ');
      sum[k] = (sum[k] || 0) + 1;
      if (r !== last) console.log(`\n${(last = r)}`);
      console.log(
        `  ${k.padEnd(13)} ${what}   ${l.length} of ${SIZES.length * TEXTS.length}: ${l
          .slice(0, 3)
          .map(([a, m]) => a + (m ? ` (${m})` : ''))
          .join(', ')}${l.length > 3 ? ', …' : ''}`,
      );
    }
    if (notes.length) console.log(`\nCould not be opened\n  ${[...new Set(notes)].slice(0, 30).join('\n  ')}`);
    const least = Object.entries(cells).sort((a, b) => a[1] - b[1])[0];
    if (least) console.log(`\nSmallest square on a board: ${least[1]} px (${least[0]})`);
    console.log(
      `\n${states} states in ${((Date.now() - t0) / 1000).toFixed(0)} s. ${
        found.size
          ? 'FAILS ' +
            Object.entries(sum)
              .map(([k, n]) => `${k} ${n}`)
              .join(', ')
          : 'Everything fits.'
      }`,
    );
    if (process.env.JSON)
      fs.writeFileSync(
        process.env.JSON,
        JSON.stringify(
          [...found].map(([id, l]) => ({ id, at: l })),
          null,
          1,
        ),
      );
    process.exit(found.size || notes.length ? 1 : 0);
  })();
