// Sharing cards, outfits and whole packs, and what every shared link opens: for somebody new, for somebody who plays, in the middle of a board, and with nonsense in the address.
// node tests/browser/share-cards.cjs [built folder]     Without a folder it builds the game first. PORT=8361, SHOTS=folder keeps pictures, PART=send, land or look runs one part.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright'),
  { spawn } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const PORT = +process.env.PORT || 8361,
  URL_ = `http://127.0.0.1:${PORT}/`,
  D = process.env.SHOTS,
  PART = process.env.PART;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0,
  checks = 0;
const ok = (n, c, more = '') => {
    checks++;
    if (!c) {
      fails++;
      console.log('FAIL', n, typeof more === 'string' ? more : JSON.stringify(more));
    } else if (process.env.LOUD) console.log('ok  ', n);
  },
  nap = ms => new Promise(r => setTimeout(r, ms));
const key = (n = 0) => {
  const d = new Date(Date.now() + n * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const READ = {
  seen: '99.0.0',
  age: { ok: true, under: 0 },
  join: { lvl: true, rare: 0, day: '' },
  lvl: 140,
  naps: 3,
  stars: Object.fromEntries(Array.from({ length: 140 }, (_, i) => [i, 3])),
  best: { 41: 58000 },
  set: { sound: false },
};

/** What the share sheet of a phone gets, and the clipboard. how: 'files', 'text', 'none' or 'closed'. */
const STUB = how => {
  window.sent = [];
  window.copied = [];
  window.boom = () => {
    window.ran = true;
  };
  const def = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true }),
    pic = async f => {
      const i = await createImageBitmap(f),
        b = new Uint8Array(await f.arrayBuffer());
      let s = '';
      for (const x of b) s += String.fromCharCode(x);
      return { w: i.width, h: i.height, data: btoa(s) };
    };
  def('clipboard', {
    writeText: async t => {
      window.copied.push(t);
    },
  });
  if (how === 'none') {
    def('share', undefined);
    def('canShare', undefined);
    return;
  }
  def('canShare', d => how !== 'text' || !d?.files);
  def('share', async d => {
    window.sent.push({ text: d.text, pic: d.files ? await pic(d.files[0]) : null });
    if (how === 'closed') throw new DOMException('no', 'AbortError');
  });
};

(async () => {
  const K = await import('../../game/rules/packs.js'),
    { LIST, item, kin, SHELF, ALBUM } = await import('../../game/data/pieces.js');
  /** A save that owns everything, or whatever the first packs of a kind brought. */
  const all = (() => {
    const C = { list: LIST, seed: '00000000000000aa', from: -1, keys: '', most: 1e9, free: 0 },
      b = K.collection({ ...C, log: '' });
    let log = '';
    const step = s => {
      const r = K.step(b, C, s);
      if (r) log += s;
      return r;
    };
    for (let i = 0; i < 900; i++) step('abcdefg'[i % 7]);
    for (let i = 0; i < 4000 && LIST.some(t => !b.own[t.id]); i++) {
      for (const t of LIST) if (!b.own[t.id]) step(K.makingStep(LIST, t)) || step(K.starStep(LIST, t));
      step('e');
    }
    return { jar: { on: true, was: 9999999, days: {} }, packs: { seed: C.seed, keys: '', free: 0, log } };
  })();
  const seedFor = (p, test) => {
    for (let i = 1; i < 60000; i++) {
      const seed = i.toString(16).padStart(16, '0'),
        C = { list: LIST, seed, from: -1, keys: '', most: 999, free: 0 },
        r = K.step(K.collection({ ...C, log: '' }), C, K.openStep(K.PACKS[p].id));
      if (r && test(r.got.map(g => g.item)))
        return {
          jar: { on: true, was: 99999, days: {} },
          packs: { seed, keys: '', free: 0, log: '' },
          got: r.got.map(g => g.item),
        };
    }
    throw Error('no such pack');
  };

  const stand = spawn(
    process.execPath,
    [path.join(__dirname, '../lib/stand.mjs'), PORT, ...(process.argv[2] ? [process.argv[2]] : [])],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  await new Promise((yes, no) => {
    stand.stdout.on('data', t => /Ready at/.test(t) && yes());
    stand.on('exit', () => no(Error('the server stopped')));
  });
  const b = await chromium.launch({
      executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    }),
    errs = [];
  const open = async (save, at = '', { how = 'files', w = 390, h = 844, dark, tx, calm, ...o } = {}) => {
    const c = await b.newContext({
        viewport: { width: w, height: h },
        hasTouch: true,
        colorScheme: dark ? 'dark' : 'light',
        reducedMotion: calm ? 'reduce' : 'no-preference',
        serviceWorkers: 'block',
        ...o,
      }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => {
      p.errs.push(e.message);
      errs.push(e.message);
    });
    if (save?.packs) await p.route('**/api/**', r => r.abort()); // the server deals the packs of a real player, and would count these again
    await p.addInitScript(`(${STUB})(${JSON.stringify(how)})`);
    await p.addInitScript(
      ([s, tx]) => {
        if (!sessionStorage.x) {
          sessionStorage.x = 1;
          if (s) localStorage.pepperdoku1 = s;
        }
        if (tx)
          addEventListener('DOMContentLoaded', () => {
            document.documentElement.style.fontSize = 16 * tx + 'px';
          });
      },
      [save && JSON.stringify(dark ? { ...save, set: { ...save.set, night: 'on' } } : save), tx],
    );
    await p.goto(URL_ + at);
    await p.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    p.cur = () => p.evaluate(() => pd.ui.cur.id);
    p.txt = (s = '') =>
      p.evaluate(
        s => (document.querySelector('#' + pd.ui.cur.id + ' ' + s) || {}).innerText?.replace(/\s+/g, ' ') || '',
        s,
      );
    p.until = async (id, ms = 7000) => {
      for (const t = Date.now(); Date.now() - t < ms; await nap(40))
        if ((await p.cur()) === id) {
          await nap(450);
          return true;
        }
      return false;
    };
    p.go = (...a) =>
      p.evaluate(a => {
        pd.ui.go(...a);
      }, a);
    p.acts = () =>
      p.evaluate(() => [...pd.ui.cur.querySelectorAll('.acts:not([inert]) button')].map(b => b.innerText.trim()));
    p.press = async t => {
      await p
        .locator(`#${await p.cur()} .acts button`, { hasText: t })
        .first()
        .click();
    };
    p.shot = async n => {
      if (D) await p.screenshot({ path: `${D}/${n}.png` });
    };
    p.share = async n => {
      await p.evaluate(() => {
        window.sent = [];
      });
      await p.press('Share');
      await p.waitForFunction(() => window.sent.length, null, { timeout: 9000 });
      const s = await p.evaluate(() => window.sent[0]);
      if (D && s.pic) fs.writeFileSync(`${D}/sent-${n}.jpg`, Buffer.from(s.pic.data, 'base64'));
      await nap(150);
      return s;
    };
    p.end = () => c.close();
    return p;
  };
  const link = s => /\S*\/s\/(\S+)$/.exec(s.text)?.[1];
  /** What is cut off, too small or under something else. */
  /** Measures once the screen has arrived: on a busy machine that takes longer. What never ends, like the rays, doesn't count. */
  const seen = async p => {
    await p
      .waitForFunction(
        () =>
          !document.getAnimations().some(a => {
            const t = a.effect?.getComputedTiming(),
              e = a.effect?.target;
            return (
              a.playState === 'running' &&
              t.endTime < 5000 &&
              e &&
              (e === pd.ui.cur || e.parentElement === pd.ui.cur || e.contains(pd.ui.cur))
            );
          }),
        null,
        { timeout: 6000 },
      )
      .catch(() => {});
    return p.evaluate(LOOK);
  };
  const LOOK = () => {
    const out = [],
      s = pd.ui.cur,
      sheet = document.querySelector('#sheet:not([hidden])'),
      W = innerWidth,
      H = innerHeight,
      S = sheet || s,
      name = e => e.innerText?.trim().slice(0, 20);
    if (document.documentElement.scrollWidth > W) out.push('page wider');
    for (const e of S.querySelectorAll('button')) {
      const r = e.getBoundingClientRect();
      if (!r.width || e.matches('.out,.poster') || getComputedStyle(e).visibility === 'hidden') continue;
      if (r.width < 43.5 || r.height < 43.5) out.push(`small ${name(e)} ${r.width | 0}x${r.height | 0}`);
      if (
        !sheet &&
        !e.closest('.rail,.pg,.suits') &&
        (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)
      )
        out.push('outside ' + name(e));
    }
    for (const e of S.querySelectorAll('.slab b,.slab i,.acts button,.row span,.place span,p')) {
      const c = getComputedStyle(e);
      if (!e.getBoundingClientRect().width || !e.innerText?.trim()) continue;
      if (parseFloat(c.fontSize) < 14.9) out.push(`tiny ${name(e)} ${c.fontSize}`);
      if (e.scrollWidth > e.clientWidth + 3 && c.display !== 'inline')
        out.push(`wide ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
    }
    const go = S.querySelector('.acts .go');
    if (go)
      for (const e of S.querySelectorAll('.acts button:not(.go):not(.ar)'))
        if (e.getBoundingClientRect().width > go.getBoundingClientRect().width)
          out.push('the main button is smaller than ' + name(e));
    const i = s.querySelector('.slab i'),
      a = s.querySelector('.acts');
    if (i && a && !pd.ui.land.matches && i.getBoundingClientRect().bottom > a.getBoundingClientRect().top + 1)
      out.push('note under the buttons');
    return out;
  };

  /* ---------- sending ---------- */
  async function send() {
    let p = await open({ ...READ, ...all });
    const wears = id =>
      p.evaluate(id => {
        pd.cards.setWear(id);
      }, id);
    await p.go('one', 'snow');
    await p.until('one');
    let s = await p.share('card');
    console.log('  card   ', s.text);
    ok(
      'card: words, picture and link',
      /“First snow”.*Regular card, from the Snowed In pack\./.test(s.text) &&
        link(s) === 'snow' &&
        s.pic?.w === 1080 &&
        s.pic.h === 1350,
      s.text,
    );
    for (const id of ['northern', 'g_queen']) {
      await p.go('one', id);
      await p.until('one');
      s = await p.share(id);
      ok(`card ${id}`, link(s) === id && s.pic, s.text);
    }
    for (const id of ['babymoon', 'lizzy']) {
      await p.go('one', id);
      await p.until('one');
      s = await p.share('family-' + id);
      if (id === 'lizzy') console.log('  family ', s.text);
      ok(
        `family ${id}: no name, nowhere`,
        s.text.startsWith('I found one of Pepper’s family in PepperDoku') &&
          link(s) === 'secret' &&
          !new RegExp(`${id}|${item(id).name}`, 'i').test(s.text) &&
          s.pic,
        s.text,
      );
    }
    await wears('none');
    await p.go('one', 'frostqueen');
    await p.until('one');
    s = await p.share('outfit-off');
    console.log('  outfit ', s.text);
    ok('outfit: not worn, not said', !/wearing/.test(s.text) && link(s) === 'frostqueen' && s.pic, s.text);
    await wears('frostqueen');
    await p.go('one', 'frostqueen');
    s = await p.share('outfit-on');
    console.log('  worn   ', s.text);
    ok('outfit: worn, and said', /Pepper’s wearing it/.test(s.text), s.text);
    await p.go('wardrobe', 'pirate');
    await p.until('wardrobe');
    await nap(500);
    await p.shot('wardrobe-390');
    s = await p.share('wardrobe');
    ok('wardrobe: hers can be shared', link(s) === 'pirate' && !/wearing/.test(s.text) && s.pic, s.text);
    await p.press('Wear it');
    await p.until('end');
    await p.shot('dressed-390');
    ok('All dressed: Show me comes first', (await p.acts()).join() === 'Show me,Change,Share', await p.acts());
    s = await p.share('dressed');
    ok('All dressed: she wears it', /Pirate captain!.*wearing it/.test(s.text) && link(s) === 'pirate', s.text);
    await p.go('wardrobe', 'none');
    await p.until('wardrobe');
    ok('wardrobe: nothing to share without an outfit', !(await p.acts()).includes('Share'), await p.acts());
    for (const n of ALBUM) {
      await p.go('album', n);
      await p.until('album');
      await p.shot(`set-${n}-390`);
      s = await p.share('set-' + n);
      console.log('  pack   ', s.text);
      const to = item(link(s)),
        family = !SHELF.includes(n); // no pack of its own, and the link doesn’t say who they are
      ok(
        `album: the whole pack ${n}`,
        (family
          ? /^All \d+ cards of Pepper’s family are mine/.test(s.text) && link(s) === 'secret'
          : /^All \d+ cards of the .* pack are mine/.test(s.text) && to?.pack === n && !kin(to)) && s.pic,
        s.text,
      );
    }
    await p.end();
    // the pack result
    const T = [
      ['regular', l => l.every(t => t.rung < 2)],
      ['family', l => l.some(kin) && !l.some(t => t.outfit)],
      ['outfit', l => l.at(-1).outfit && !l.some(t => kin(t) || t.rung === 6)],
      ['legendary', l => l.some(t => t.rung === 4) && !l.some(t => t.outfit || kin(t))],
    ];
    for (const [n, test] of T) {
      const pk = 3,
        { got, ...save } = seedFor(pk, test);
      p = await open({ ...READ, ...save });
      await p.go('packs', pk);
      await p.until('packs');
      await nap(400);
      await p.press('Open');
      await p.until('open', 3000);
      await p.evaluate(() => pd.ui.goBack());
      ok(`haul ${n}`, await p.until('haul'), await p.cur());
      await nap(600);
      await p.shot('haul-' + n);
      ok(
        `haul ${n}: opening another one comes first`,
        (await p.acts())[0] !== 'Share' && (await p.acts()).includes('Share') && (await p.acts()).length === 3,
        await p.acts(),
      );
      s = await p.share('haul-' + n);
      console.log('  haul   ', s.text);
      const best = got.reduce((b, t) => (t.rung >= b.rung ? t : b));
      ok(
        `haul ${n}: the best new one`,
        kin(best)
          ? link(s) === 'secret' && !s.text.includes(best.name)
          : link(s) === best.id && s.text.includes(best.name),
        [s.text, got.map(t => t.id)],
      );
      await p.end();
    }
    // no share sheet, and one that is closed
    p = await open({ ...READ, ...all }, '', { how: 'none', w: 1280, h: 800, hasTouch: false });
    await p.go('one', 'snow');
    await p.until('one');
    await p.press('Share');
    await nap(1800);
    ok(
      'computer: the sheet has the words and the picture',
      /First snow.*\/s\/snow/.test(await p.evaluate(() => document.querySelector('.sh-words').textContent)) &&
        (await p.isVisible('.sh-pic img')),
    );
    await p.shot('menu-1280');
    await p.end();
    p = await open({ ...READ, ...all }, '', { how: 'closed' });
    await p.go('one', 'snow');
    await p.until('one');
    await p.share('closed');
    ok(
      'closed: nothing is said and nothing copied',
      await p.evaluate(() => !window.copied.length && document.querySelector('#toast').style.visibility !== 'visible'),
    );
    await p.end();
  }

  /* ---------- landing ---------- */
  async function land() {
    const T = key(),
      Y = key(-1);
    // somebody new
    for (const [to, says] of [
      ['snow', /First snow.*Pepper hides on every board/],
      ['frostqueen', /Frost queen.*Pepper hides/],
      ['secret', /one of Pepper’s family.*Pepper hides/],
      ['babymoon', /one of Pepper’s family.*Pepper hides/],
      [`daily.${T}.102`, /found her in 1:42 on today’s board/],
      ['level.342.68', /solved level 342 in 1:08/],
      ['rush.12', /12 boards in one Rush/],
      ['hardcore.7', /7 boards with one life/],
      ['endless', /any size/],
      ['duel', /same board/],
      ['week', /points/],
      ['month', /points/],
    ]) {
      const p = await open(null, '#see=' + to);
      ok(`new, ${to}: the shared screen`, await p.until('shared'), await p.cur());
      const t = await p.txt();
      ok(`new, ${to}: says it`, says.test(t) && !/Moon nap/.test(t), t);
      ok(`new, ${to}: one way on, to her first nap`, (await p.acts()).join() === 'Play', await p.acts());
      ok(`new, ${to}: the address is clean`, !new URL(p.url()).hash, p.url());
      if (['snow', `daily.${T}.102`].includes(to)) {
        await p.press('Play');
        ok(
          `new, ${to}: the first lesson starts`,
          (await p.until('play')) &&
            (await p.evaluate(() => pd.E.G.mode === 'j' && pd.E.G.id === 0 && pd.E.S.seen === pd.E.VERSION)),
          await p.cur(),
        );
      }
      if (to === 'secret') {
        await p.evaluate(() => pd.ui.goBack());
        ok('new, going back leads to the hello', await p.until('hello'), await p.cur());
      }
      ok(`new, ${to}: no errors`, !p.errs.length, p.errs);
      await p.end();
    }
    {
      const p = await open(null);
      ok('new, no link: hello', await p.until('hello'));
      await p.end();
    }
    for (const to of [
      'play',
      'trail',
      't_summit' /* nobody can win these yet */,
      'nobody',
      'none',
      'friend',
      'rush.0',
      'rush.1e9',
      'level.0.5',
      'level.12.-4',
      'level',
      'daily.2026-13-40.5',
      'daily.2020-01-01.5',
      'daily.2099-01-01.5',
      `daily.${T}.0`,
      `daily.${T}.5.5`,
      'hardcore.99999',
      'snow.5',
      '__proto__',
      'constructor',
      'toString.1',
      '<img src=x onerror=boom()>',
      '%3Cscript%3Eboom()%3C/script%3E',
      'daily.<b>.1',
      '"><svg onload=boom()>',
      'x'.repeat(5000),
    ]) {
      const n = await open(null, '#see=' + to),
        p = await open(READ, '#see=' + to);
      ok(
        `nonsense, new: ${to.slice(0, 40)}`,
        (await n.until('hello')) && !n.errs.length && !new URL(n.url()).hash && !(await n.evaluate(() => window.ran)),
        [await n.cur(), n.errs],
      );
      await nap(300);
      ok(
        `nonsense, playing: ${to.slice(0, 40)}`,
        (await p.cur()) === 'home' && !p.errs.length && !new URL(p.url()).hash && !(await p.evaluate(() => window.ran)),
        [await p.cur(), p.errs],
      );
      await n.end();
      await p.end();
    }
    // somebody who plays
    const plays = async (to, says, press, then, save = {}, check) => {
      const p = await open({ ...READ, ...save }, '#see=' + to);
      if (!(await p.until('shared'))) {
        ok(`${to}: the shared screen`, false, await p.cur());
        return p.end();
      }
      const t = await p.txt();
      ok(`${to}: says it`, says.test(t), t);
      await p.press(press);
      ok(`${to}: ${press} leads to ${then}`, await p.until(then), await p.cur());
      if (check)
        ok(
          `${to}: exactly that`,
          await p.evaluate(check),
          await p.evaluate(() => JSON.stringify([pd.E.G?.mode, pd.E.G?.id])),
        );
      ok(`${to}: no errors`, !p.errs.length, p.errs);
      await p.end();
    };
    await plays('snow', /First snow.*don’t have her yet/, 'Find it in packs', 'packs');
    await plays('snow', /You have her too/, 'See it in my cards', 'one', all);
    await plays('frostqueen', /don’t have it yet/, 'Try it on', 'wardrobe');
    await plays('frostqueen', /You have it too/, 'My card', 'one', all);
    await plays('secret', /They hide in every pack/, 'Open a pack', 'packs');
    await plays('lizzy', /one of Pepper’s family(?!.*Lizzy)/, 'Open a pack', 'packs', all);
    await plays(
      `daily.${T}.102`,
      /found her in 1:42 on today’s board. Can you beat it/,
      'Play today’s',
      'play',
      {},
      () => pd.E.G.mode === 'd',
    );
    await plays('daily', /today’s board/, 'Play today’s', 'play', {}, () => pd.E.G.mode === 'd');
    await plays(
      'daily.2026-12-01.65',
      /1:05 on the board of December 1/,
      'Play that day',
      'play',
      {},
      () => pd.E.G.mode === 'l' && pd.E.G.id === '2026-12-01',
    );
    const done = ms => ({ daily: { [T]: { ms, stars: 3, hints: 0, finds: 0, added: 0 } } });
    await plays(
      `daily.${T}.102`,
      /You win.*You found her in 1:20.*took 1:42, 22 seconds more/,
      'Leaderboard',
      'table',
      done(80400),
    );
    await plays(`daily.${T}.102`, /Not this time.*3:00.*took 1:42, 1:18 less/, 'Play level 141', 'play', done(180000));
    await plays(`daily.${T}.102`, /A tie.*1:42, too/, 'Play level 141', 'play', done(102700));
    await plays(`daily.${Y}.102`, /found her in 1:20.*took 1:42/, 'Calendar', 'month', {
      late: { [Y]: { ms: 80000, stars: 3 } },
    });
    await plays(`daily.${key(1)}.50`, /Tomorrow.*midnight/, 'Play level 141', 'play');
    await plays(
      'level.42.68',
      /solved level 42 in 1:08.*Your best is 0:58, 10 seconds less/,
      'Play level 42',
      'play',
      {},
      () => pd.E.G.mode === 'j' && pd.E.G.id === 41,
    );
    await plays('level.141.68', /Can you beat it/, 'Play level 141', 'play', {}, () => pd.E.G.id === 140);
    await plays(
      'level.342.68',
      /Everybody starts at level 1.*You’re at 141/,
      'Play level 141',
      'play',
      {},
      () => pd.E.G.id === 140,
    );
    await plays(
      'rush.12',
      /12 boards in one Rush.*Your best is 6/,
      'Start Rush',
      'play',
      { rush: { best: 6, runs: 3 } },
      () => pd.E.G.mode === 'x',
    );
    await plays('rush.12', /Three minutes/, 'Start Rush', 'end');
    await plays('hardcore.7', /7 boards with one life/, 'Try Hardcore', 'hardcore');
    await plays('endless', /never the same/, 'Pick a board', 'endless');
    await plays('duel', /same moment/, 'Who’s up', 'rivals');
    await plays('week', /ahead this week/, 'Leaderboard', 'table');
    await plays('month', /points/, 'Leaderboard', 'table');
    const kid = { age: { ok: false, under: Date.now() - 1e6 } };
    for (const to of ['duel', 'week', 'month']) {
      const p = await open({ ...READ, ...kid }, '#see=' + to);
      await nap(1500);
      ok(`under 13, ${to}: nothing with friends`, (await p.cur()) === 'home', await p.cur());
      await p.end();
    }
    {
      const p = await open({ ...READ, ...kid }, `#see=daily.${T}.102`);
      await p.until('shared');
      ok(
        'under 13, the daily: somebody, not a friend',
        /Somebody found her/.test(await p.txt()) && !/friend/i.test(await p.txt()),
        await p.txt(),
      );
      await p.end();
    }
    {
      const p = await open(READ, '#friend=ABCDE12345');
      await nap(2500);
      ok(
        'a friend’s link in capitals is understood',
        /doesn’t work any more/.test(await p.textContent('#toast')) && !new URL(p.url()).hash,
        await p.textContent('#toast'),
      );
      await p.end();
    } // the server answers: it doesn't know that code

    // the game is open already
    let p = await open(READ);
    await nap(1200);
    const to = h =>
      p.evaluate(h => {
        location.hash = h;
      }, h);
    await p.evaluate(() => {
      window.same = 1;
    });
    const alive = () => p.evaluate(() => window.same === 1).catch(() => false);
    await to('see=snow');
    ok('open: a card', (await p.until('shared')) && /First snow/.test(await p.txt()));
    await p.goBack();
    await nap(600);
    ok('open: the back button leads home', (await p.cur()) === 'home' && (await alive()), await p.cur());
    await to('see=rush.9');
    ok('open: another one', (await p.until('shared')) && /9 boards/.test(await p.txt()));
    await to('see=rush.8');
    await nap(700);
    ok('open: one over the other', /8 boards/.test(await p.txt()), await p.txt());
    await p.evaluate(() => pd.ui.home(0));
    await p.until('home');
    await to('foo');
    await nap(700);
    ok(
      'open: a strange hash at home does nothing',
      (await p.cur()) === 'home' && (await alive()) && !new URL(p.url()).hash,
      await p.cur(),
    );
    await p.go('album');
    await p.until('album');
    await to('what=ever');
    await nap(700);
    ok(
      'open: and it isn’t the back button',
      (await p.cur()) === 'album' && (await alive()) && !new URL(p.url()).hash,
      await p.cur(),
    );
    await p.goBack();
    await nap(600);
    ok('open: that still works', (await p.cur()) === 'home' && (await alive()), await p.cur());
    // in the middle of a board
    await p.evaluate(() => {
      pd.E.play(140);
    });
    await p.until('play');
    await to('see=snow');
    await nap(1200);
    ok(
      'board: it stays',
      (await p.cur()) === 'play' &&
        (await p.evaluate(() => !!pd.E.G && !pd.E.over && document.querySelector('#sheet').hidden)) &&
        /opens when/.test(await p.textContent('#toast')),
      await p.cur(),
    );
    await to('nonsense');
    await nap(400);
    ok('board: nonsense is no way back', (await p.cur()) === 'play');
    await to('see=snow');
    await nap(300);
    await p.evaluate(() => {
      pd.E.quit();
      pd.ui.home(0);
    });
    ok('board: afterwards it comes', (await p.until('shared')) && /First snow/.test(await p.txt()), await p.cur());
    await p.evaluate(() => pd.ui.home(0));
    await p.until('home');
    await nap(700);
    ok('board: and only once', (await p.cur()) === 'home');
    ok('open: no errors', !p.errs.length, p.errs);
    await p.end();
    // while a pack is opened
    const { got, ...rich } = seedFor(3, () => true);
    p = await open({ ...READ, ...rich });
    await p.go('packs', 3);
    await p.until('packs');
    await p.press('Open');
    await p.until('open', 3000);
    await p.evaluate(() => {
      location.hash = 'see=rush.9';
    });
    await nap(900);
    ok('pack: the opening stays', /^(open|haul)$/.test(await p.cur()), await p.cur());
    await p.evaluate(() => pd.ui.cur.id === 'open' && pd.ui.goBack());
    await p.until('haul');
    await nap(900);
    ok('pack: and so does what was in it', (await p.cur()) === 'haul', await p.cur());
    await p.evaluate(() => pd.ui.home(3));
    ok('pack: then it comes', await p.until('shared'));
    await p.end();
    // by keyboard, and without a line
    p = await open(READ, '#see=rush.9', { hasTouch: false, w: 1280, h: 800 });
    await p.until('shared');
    ok(
      'keyboard: the title has the focus',
      await p.evaluate(() => document.activeElement?.closest('#shared .slab') != null),
    );
    for (let i = 0; i < 6 && !(await p.evaluate(() => document.activeElement?.matches('#shared .acts .go'))); i++)
      await p.keyboard.press('Tab');
    ok('keyboard: Tab finds the button', await p.evaluate(() => document.activeElement?.matches('#shared .acts .go')));
    await p.keyboard.press('Escape');
    ok('keyboard: Escape leads home', await p.until('home'));
    await p.end();
    p = await open(READ, '', { serviceWorkers: 'allow' });
    await p.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated', null, {
      timeout: 30000,
    });
    await nap(3000);
    await p.context().setOffline(true);
    await p.evaluate(() => {
      location.hash = 'see=snow';
    });
    ok('offline: a card', (await p.until('shared')) && /First snow/.test(await p.txt()), await p.cur());
    await p.evaluate(() => pd.ui.home(0));
    await p.until('home');
    await p.goto(URL_ + '#see=rush.9');
    await p.reload().catch(() => {});
    await nap(500);
    await p.evaluate(() => {
      location.hash = 'see=rush.9';
    });
    ok('offline: a run, after a new start', await p.until('shared'), await p.cur());
    await p.end();
    // the pages in between
    for (const [a, want] of [
      ['s/snow', /First snow/],
      [`s/daily#${T}.102`, /1:42/],
      ['s/level#342.68', /1:08/],
      ['s/rush#12', /12 boards/],
      ['s/secret', /one of Pepper’s family/],
    ]) {
      p = await open(READ);
      await p.goto(URL_ + a);
      await p.waitForFunction(() => window.pd);
      ok(`${a} opens it`, (await p.until('shared')) && want.test(await p.txt()), await p.txt());
      await p.end();
    }
  }

  /* ---------- how it looks ---------- */
  async function look() {
    const some = ([w, h, t]) =>
      !process.env.SIZE || process.env.SIZE.split(',').includes(`${w}x${h}${t ? 'x' + t : ''}`); // SIZE=390x844,320x568x2 looks at those only
    const SIZES = [
        [390, 844],
        [320, 568],
        [1280, 800],
        [844, 390],
        [568, 320],
        [390, 844, 2],
        [320, 568, 2],
        [280, 653],
      ],
      TO = {
        card: ['snow'],
        long: ['w_wheel', all],
        owned: ['northern', all],
        outfit: ['icedragon'],
        outfitmine: ['pirate', all],
        secret: ['secret'],
        daily: [`daily.${key()}.102`],
        past: ['daily.2026-12-01.3725'],
        beaten: [`daily.${key()}.102`, { daily: { [key()]: { ms: 80000, stars: 3, added: 0 } } }],
        level: ['level.342.68'],
        rush: ['rush.12'],
        hard: ['hardcore.7'],
        endless: ['endless'],
        duel: ['duel'],
        week: ['week'],
        newcard: ['frostqueen', null],
        newdaily: [`daily.${key()}.102`, null],
        newlevel: ['level.342.68', null],
      };
    for (const [w, h, tx] of SIZES.filter(some))
      for (const dark of tx || w === 280 ? [false] : [false, true])
        for (const [n, [to, save = {}]] of Object.entries(TO)) {
          const at = `${n}-${w}x${h}${tx ? 'x' + tx : ''}${dark ? '-night' : ''}`,
            p = await open(save && { ...READ, ...save }, '#see=' + to, { w, h, tx, dark, calm: tx > 0 });
          if (!(await p.until('shared'))) {
            ok(at, false, await p.cur());
            await p.end();
            continue;
          }
          await nap(500);
          const bad = await seen(p);
          ok(at, !bad.length && !p.errs.length, [...bad, ...p.errs]);
          await p.shot(at);
          await p.end();
        }
    // the screens that got one more button
    for (const [w, h, tx] of [
      [390, 844],
      [320, 568],
      [1280, 800],
      [844, 390],
      [320, 568, 2],
    ].filter(some)) {
      const p = await open({ ...READ, ...all }, '', { w, h, tx }),
        at = `${w}x${h}${tx ? 'x2' : ''}`,
        see = async n => {
          await nap(500);
          const bad = await seen(p);
          ok(`${n} ${at}`, !bad.length, bad);
          await p.shot(`${n}-${at}`);
        };
      await p.go('one', 'snow');
      await p.until('one');
      await see('b-one');
      await p.go('wardrobe', 'pirate');
      await p.until('wardrobe');
      await see('b-wardrobe');
      await p.press('Wear it');
      await p.until('end');
      await see('b-dressed');
      await p.go('wardrobe', 'pirate');
      await p.until('wardrobe');
      await see('b-wearing');
      for (const k of [0, ALBUM.at(-1)]) {
        await p.go('album', k);
        await p.until('album');
        await see('b-set' + k);
      }
      await p.end();
      const { got, ...rich } = seedFor(3, l => l.some(t => t.rung === 1));
      rich.packs.free = 12;
      const q = await open({ ...READ, ...rich }, '', { w, h, tx });
      await q.go('packs', 3);
      await q.until('packs');
      await q.press('Open');
      await q.until('open', 3000);
      await q.evaluate(() => pd.ui.cur.id === 'open' && pd.ui.goBack());
      await q.until('haul');
      await nap(600);
      const bad = await seen(q);
      ok(`b-haul ${at}`, !bad.length, bad);
      await q.shot(`b-haul-${at}`);
      await q.end();
    }
  }
  try {
    for (const [n, f] of Object.entries({ send, land, look }))
      if (!PART || PART.split(',').includes(n)) {
        console.log(n);
        await f();
      }
  } catch (e) {
    for (const c of b.contexts())
      for (const p of c.pages()) {
        console.log(
          await p.evaluate(() => pd.ui.cur.id + ': ' + pd.ui.cur.innerText.replace(/\s+/g, ' ')).catch(() => ''),
        );
        if (D) await p.screenshot({ path: D + '/fail.png' }).catch(() => {});
      }
    ok('to the end', false, e.stack.split('\n').slice(0, 4).join(' '));
  }
  ok('nothing in an address ran as code', !errs.length, errs.slice(0, 3));
  await b.close();
  stand.removeAllListeners('exit');
  stand.kill();
  console.log(`${checks - fails} of ${checks} right`);
  process.exit(fails ? 1 : 0);
})();
