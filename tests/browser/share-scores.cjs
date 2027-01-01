// What is shared of scores and times: the words, the link and the picture of every board, list, race and record, and where the Share button stands.
// OUT=/tmp/v SITE_URL=https://pepperdoku.vercel.app/ node site/build.mjs && node tests/browser/share-scores.cjs /tmp/v     ONLY=boards,first,modes,away,lists,races,poster,young,sizes runs some of it. SHOTS=folder keeps screens and pictures. SAY=1 prints what was shared.
const path = require('path'),
  fs = require('fs'),
  { spawn } = require('child_process'),
  { chromium } = require('playwright'),
  PORT = +process.env.PORT || 8340,
  AT = `http://localhost:${PORT}/`,
  ONLY = process.env.ONLY?.split(','),
  D = process.env.SHOTS;
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0,
  n = 0;
const nap = ms => new Promise(r => setTimeout(r, ms)),
  ok = (t, c, x = '') => {
    n++;
    if (!c) fails++;
    if (!c || process.env.LOUD) console.log(c ? 'ok  ' : 'FAIL', t, c ? '' : JSON.stringify(x));
  };
const post = (p, b, c) =>
    fetch(AT + 'api/' + p, { method: 'POST', headers: { ...(c && { cookie: c }) }, body: JSON.stringify(b) }),
  sql = async (...l) => (await post('seed', l)).json();
async function player(email, name) {
  const pg = (await post('account', { do: 'code', email, over13: true })).headers.get('set-cookie').split(';')[0],
    r = await post('account', { do: 'enter', email, otp: '123456', over13: true }, pg),
    c = r.headers.get('set-cookie').split(';')[0],
    first = await r.json();
  await post('account', { do: 'name', name }, c);
  return {
    email,
    name,
    c,
    rev: first.rev,
    pid: (await sql(`select pid from accounts where email = '${email}'`))[0].pid,
    board: async b => (await post('board', b, c)).json(),
  };
}
const friends = async (a, ...l) => {
  for (const x of l) {
    await a.board({ do: 'ask', name: x.name });
    await x.board({ do: 'answer', name: a.name, yes: true });
  }
};
const DAY = 864e5,
  key = t => new Date(t).toISOString().slice(0, 10),
  today = key(Date.now()),
  before = k => key(Date.parse(today) - k * DAY),
  said = k =>
    new Date(k + 'T12:00').toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      ...(k.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
    }),
  dated = k => said(k) + (k.slice(0, 4) === today.slice(0, 4) ? '' : `, ${k.slice(0, 4)}`), // a day of another year says which
  clean = (ms = 65000) => ({ ms, stars: 3, hints: 0, finds: 0, misses: 0, added: 0 });
const base = {
    seen: '99.0.0',
    age: { ok: true, under: 0 },
    lvl: 41,
    naps: 90,
    stars: Object.fromEntries([...Array(41).keys()].map(i => [i, 3])),
    join: { lvl: true, rare: 3, day: '' },
  },
  inside = (P, pals = 1) => ({
    ...base,
    me: { key: '', name: P.name },
    acct: { on: true, email: P.email, rev: P.rev, near: true, dirty: true, pals },
  });
let b;
async function phone(state, { P, none, w = 390, h = 844, ...o } = {}) {
  const small = w < 800,
    c = await b.newContext({
      viewport: { width: w, height: h },
      hasTouch: small,
      isMobile: small,
      serviceWorkers: 'block',
      timezoneId: 'UTC',
      ...o,
    });
  if (P)
    await c.addCookies([
      { name: 'pd', value: P.c.split('=')[1], domain: 'localhost', path: '/api', httpOnly: true, sameSite: 'Strict' },
    ]);
  await c.addInitScript(
    ([s, none]) => {
      if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = s;
      window.SENT = [];
      window.DRAWN = 0;
      const f = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (...a) {
        DRAWN++;
        return f.apply(this, a);
      };
      // the picture is drawn in a worker where there is one (postcard.js), and by the page only where there isn't. NO_PICTURE: nobody can draw it
      const Hands = window.Worker;
      window.Worker = class extends Hands {
        constructor(url, how) {
          super(url, how);
          this.draws = /drawing/.test(url);
        }
        postMessage(job, ...more) {
          if (!this.draws) return super.postMessage(job, ...more);
          DRAWN++;
          if (!window.NO_PICTURE) return super.postMessage(job, ...more);
          setTimeout(() => this.onmessage({ data: { id: job.id } }));
        }
      };
      const def = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true });
      def('clipboard', {
        writeText: async t => {
          SENT.push({ text: t });
        },
      });
      def('canShare', none ? undefined : () => true);
      def(
        'share',
        none
          ? undefined
          : async d => {
              const u = d.files && new Uint8Array(await d.files[0].arrayBuffer());
              let x = '';
              for (let i = 0; u && i < u.length; i += 8000) x += String.fromCharCode(...u.subarray(i, i + 8000));
              SENT.push({ text: d.text, pic: btoa(x) });
            },
      );
    },
    [JSON.stringify(state), none],
  );
  const p = await c.newPage();
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(AT);
  await p.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
  await nap(1200);
  p.until = (id, t = 15000) => p.waitForFunction(i => pd.ui.cur.id === i, id, { timeout: t });
  p.look = f => (D ? p.screenshot({ path: path.join(D, f + '.png') }) : null);
  p.txt = () => p.evaluate(() => pd.ui.cur.innerText.replace(/\s+/g, ' '));
  p.go = async (...a) => {
    await p.evaluate(a => pd.ui.go(...a), a);
    await p.until(a[0]);
    await nap(900);
  };
  p.button = t =>
    p
      .locator('.scr:not([hidden]):not(.away) .acts button:visible, #panel button:visible')
      .filter({ hasText: t })
      .last();
  p.press = t => p.button(t)[small ? 'tap' : 'click']({ timeout: 6000 });
  p.has = async t => (await p.button(t).count()) > 0;
  p.at = m => p.waitForFunction(m => pd.E.G?.mode === m && !pd.E.G.won && !pd.E.G.lost, m, { timeout: 25000 });
  /** Solves the board that is open. add: milliseconds on its clock. */
  p.win = async ({ slips = 0, hints = 0, add = 0, gap = 60, end = 'end' } = {}) => {
    await p.waitForFunction(() => pd.E.G && !pd.E.G.won);
    await nap(500);
    if (add)
      await p.evaluate(a => {
        pd.E.G.ms += a;
      }, add);
    const S = await p.evaluate(() => [...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36))),
      N = await p.evaluate(() => pd.E.G.st.length),
      bad = [...Array(N).keys()].filter(i => !S.includes(i));
    for (let i = 0; i < slips; i++) {
      await p.evaluate(i => pd.E.guess(i, false, true), bad[i * 5]);
      await nap(400);
    }
    for (let i = 0; i < hints; i++)
      await p.evaluate(() => {
        pd.E.hint();
        pd.E.closeHint();
      });
    for (const [k, i] of S.entries()) {
      await p.evaluate(i => pd.E.G?.st[i] !== 2 && pd.E.guess(i, false, true), i);
      await nap(gap * (k % 2 ? 1.7 : 0.6));
    }
    if (end) {
      await p.until(end);
      await nap(700);
    }
  };
  p.slip = () =>
    p.evaluate(() => {
      const S = [...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36));
      pd.E.guess(
        [...pd.E.G.st.keys()].find(i => !S.includes(i)),
        false,
        true,
      );
    });
  /** Taps Share and answers what was sent. The page may not have drawn anything before the finger came. */
  p.fits = () =>
    p.evaluate(() =>
      [...pd.ui.cur.querySelectorAll(':scope>.acts button')].every(
        (b, i, l) =>
          b.scrollWidth <= b.clientWidth + 1 &&
          b.scrollHeight <= b.clientHeight + 1 &&
          b.offsetWidth <= l[0].offsetWidth + 1,
      ),
    );
  p.shared = async (name, { t = /^Share$/, again } = {}) => {
    await p.look(name);
    ok(`${name}: the buttons fit`, await p.fits());
    const at = await p.evaluate(() => {
      DRAWN = 0;
      return SENT.length;
    });
    await p.press(t);
    await p.waitForFunction(k => SENT.length > k, at, { timeout: 9000 });
    const s = await p.evaluate(() => SENT.at(-1)),
      drawn = await p.evaluate(() => DRAWN);
    if (D && s.pic) fs.writeFileSync(path.join(D, name + '-card.jpg'), Buffer.from(s.pic, 'base64'));
    if (process.env.SAY) console.log(`     ${name}: ${s.text}`);
    ok(`${name}: one picture, drawn for the finger`, drawn === (again ? 0 : 1) && s.pic?.length > 40000, [
      drawn,
      s.pic?.length,
    ]);
    await nap(300);
    return s.text;
  };
  p.done = async t => {
    ok(`${t}: no errors`, !p.errs.length, p.errs);
    await c.close();
  };
  return p;
}
const LINK = 'https://pepperdoku.vercel.app/s/',
  is = (t, got, want) => ok(`${t}: ${want}`, want.test(got), got);
const PARTS = {
  async boards() {
    // levels and endless
    const p = await phone({ ...base, lvl: 42 });
    await p.evaluate(() => pd.E.play());
    await p.win();
    is(
      'clean',
      await p.shared('level'),
      /^PepperDoku level 43: 0:0\d, perfect paws\. (A hard one! )?Can you beat it\? https:\/\/pepperdoku\.vercel\.app\/s\/level#43\.\d$/,
    );
    await p.evaluate(() => pd.E.play());
    await p.win({ slips: 2, add: 3661000 });
    const t = await p.shared('level-slips');
    is('slips are told, and an hour looks like one', t, /level 44: 1:01:0\d with 2 mistakes\./);
    is('so does the link', t, /level#44\.366\d$/);
    ok('the same clock on the poster', /1:01:0\d/.test(await p.txt()), await p.txt());
    ok('no "no hints"', !/no hints/i.test(t));
    await p.evaluate(() => pd.E.play(43));
    await p.win();
    is(
      'again, and faster',
      await p.shared('level-again'),
      /level 44, once more: 0:0\d, perfect paws\. My new best time\./,
    );
    await p.evaluate(() => {
      let i = 100;
      while (!pd.E.isHard(i) || i % 50 > 47) i++;
      pd.E.S.lvl = i;
      return pd.E.play(i);
    });
    await p.win();
    is('a hard one', await p.shared('level-hard'), /A hard one!/);
    await p.evaluate(() => {
      pd.E.S.lvl = 549;
      return pd.E.play(549);
    });
    await p.win();
    is(
      'a Big quilt',
      await p.shared('level-big'),
      /550 levels done! The last one, a Big quilt, took 0:\d\d, perfect paws\./,
    );
    await p.evaluate(() => {
      pd.E.S.lvl = 349;
      delete pd.E.S.stars[349];
      return pd.E.play(349);
    });
    await p.win();
    is(
      'a round number',
      await p.shared('level-round'),
      /^PepperDoku: 350 levels done! The last one took 0:\d\d, perfect paws\..*level#350\.\d+$/,
    );
    await p.evaluate(() => {
      pd.E.S.endless.n = 6;
      return pd.E.playEndless(true);
    });
    await p.win();
    is('endless', await p.shared('endless'), /^PepperDoku Endless, 6 by 6: 0:0\d, perfect paws\. .*\/s\/endless$/);
    await p.done('boards');
  },
  async first() {
    // a daily: the first try counts
    const p = await phone({ ...base, fast: { 8: 58000 }, daily: { [before(1)]: clean(), [before(2)]: clean(70000) } });
    await p.evaluate(() => pd.E.playDaily());
    await p.win({ slips: 1, hints: 1, add: 200000 });
    const day = said(today),
      one = await p.shared('daily');
    is(
      'a daily',
      one,
      new RegExp(
        `^PepperDoku daily, ${day}: 7:2\\d with 1 mistake and 1 hint\\. 3 days in a row\\. Can you beat it\\? .*/s/daily#${today}\\.44\\d$`,
      ),
    );
    await p.evaluate(() => pd.E.playDaily());
    await p.win();
    ok('the replay says which one counts', /Your first try counts: 7:2\d/.test(await p.txt()), await p.txt());
    ok('a clean replay shares the first try', (await p.shared('daily-again')) === one);
    await p.go('month');
    is('the streak', await p.shared('month'), /^3 days in a row in PepperDoku\. .*\/s\/month$/);
    await p.evaluate(() => document.querySelector('#month [data-go="-1"]').click());
    await nap(500);
    is('from another month as well', await p.shared('month-before', { again: true }), /^3 days in a row/);
    await p.evaluate(k => pd.E.playLate(k), before(4));
    await p.win({ hints: 1 });
    is(
      'a past day says which one',
      await p.shared('late'),
      new RegExp(`daily, ${dated(before(4))}: 0:0\\d with 1 hint\\. Can.*daily#${before(4)}\\.\\d$`),
    );
    await p.evaluate(k => pd.E.playLate(k), before(1));
    await p.win();
    is(
      'a day that was played shares its first try',
      await p.shared('late-again'),
      new RegExp(`daily, ${dated(before(1))}: 1:05, perfect paws`),
    );
    await p.go('records');
    is(
      'records',
      await p.shared('records'),
      /^My PepperDoku records: 8 by 8 in 0:58, 41 perfect boards in a row\. Can you beat them\?/,
    );
    await p.done('first');
    const q = await phone({ ...base, daily: {} });
    await q.go('month');
    ok('no streak, no Share', !(await q.has(/^Share$/)));
    await q.done('no streak');
  },
  async modes() {
    // Rush and Hardcore
    const p = await phone({ ...base, rush: { best: 0, runs: 0 } }),
      rush = async k => {
        await p.evaluate(() => pd.E.rush());
        for (let i = 0; i < k; i++) {
          await p.waitForFunction(i => pd.E.R?.n === i && pd.E.G && !pd.E.G.won, i, { timeout: 9000 });
          await p.win({ end: '' });
        }
        await p.waitForFunction(i => pd.E.R?.n === i && pd.E.G && !pd.E.G.won, k, { timeout: 9000 });
        await nap(300);
        await p.slip();
        await p.until('end');
        await nap(700);
      };
    await rush(1);
    is('one board', await p.shared('rush-1'), /^PepperDoku Rush: 1 board\. Can you beat it\? .*rush#1$/);
    await rush(2);
    is('a new best', await p.shared('rush-best'), /Rush: 2 boards in a row, my new best\. .*rush#2$/);
    await p.go('hardcore');
    await p.press('Start');
    await p.at('h');
    await p.win();
    is(
      'between two boards',
      await p.shared('hard-safe'),
      /^PepperDoku Hardcore: 1 board on one life in 0:0\d\. Can you get further\? .*hardcore#1$/,
    );
    await p.press('Keep going');
    await p.at('h');
    await p.win();
    is('the best this week', await p.shared('hard-two'), /: 2 boards on one life in 0:0\d, my best this week\./);
    await p.press('Keep going');
    await p.at('h');
    await nap(500);
    await p.slip();
    await p.until('fallen');
    await nap(800);
    is(
      'the end of a run',
      await p.shared('hard-over'),
      /Hardcore: 2 boards on one life in 0:0\d, my best this week\..*hardcore#2$/,
    );
    await p.press('Start again');
    await p.at('h');
    await nap(500);
    await p.slip();
    await p.until('fallen');
    await nap(700);
    ok('nothing cleared, nothing to share', !(await p.has(/^Share$/)) && (await p.has('Home')));
    await p.done('modes');
  },
  async away() {
    // the server adds the time away, and the game says the same
    const A = await player('a@example.com', 'Moon Whisker'),
      p = await phone(inside(A, 0), { P: A });
    let hold;
    const held = new Promise(r => {
      hold = r;
    });
    await p.route('**/api/board**', async r => {
      if (/"finish"/.test(r.request().postData() || '')) await held;
      r.continue().catch(() => {});
    });
    await p.evaluate(() => pd.E.playDaily());
    await p.at('d');
    await nap(800);
    await p.evaluate(() => pd.E.pause());
    await nap(16000);
    await p.evaluate(() => pd.E.resume());
    await p.win({ gap: 900 });
    const big = () => p.textContent('#end .poster .fit'),
      was = await big();
    await p.look('away-before');
    hold();
    await p
      .waitForFunction(w => document.querySelector('#end .poster .fit').textContent !== w, was, { timeout: 9000 })
      .catch(() => {});
    await nap(400);
    const is2 = await big(),
      [{ total }] = await sql(`select total from scores where pid = '${A.pid}'`),
      m = `${(total / 60000) | 0}:${String(((total / 1000) | 0) % 60).padStart(2, '0')}`;
    ok('the poster follows the server', is2 === m && is2 !== was, [was, is2, m]);
    is('and says why', await p.txt(), /0:\d\d played, 0:\d\d away\./);
    ok(
      'for ears, too',
      (await p.getAttribute('#end .poster', 'aria-label')).startsWith(m),
      await p.getAttribute('#end .poster', 'aria-label'),
    );
    is('so does what is shared', await p.shared('away'), new RegExp(`: ${m}, perfect paws.*\\.${(total / 1000) | 0}$`));
    await p.go('table', 'day', 'all');
    await nap(900);
    ok('and the list', (await p.txt()).includes(m));
    is('shared from there', await p.shared('away-list'), new RegExp(`: ${m}, perfect paws`));
    await p.go('month');
    is('and the calendar', await p.getAttribute('#month .cal .t', 'aria-label'), new RegExp(`found in ${m}`));
    await p.evaluate(() => pd.E.saveNow());
    await nap(2500);
    ok(
      'kept on the account',
      (await sql(`select save->'daily'->'${today}' as d from accounts where pid = '${A.pid}'`))[0].d?.added ===
        total - (await p.evaluate(k => pd.E.S.daily[k].ms, today)),
    );
    await p.done('away');
  },
  async lists() {
    const [A, B, C] = [
      await player('d@example.com', 'Moon Mitten'),
      await player('e@example.com', 'Tuna Tornado'),
      await player('f@example.com', 'Velvet Biscuit'),
    ];
    await friends(A, B, C);
    const no = /Tuna|Velvet/,
      day = said(today),
      mon = key(Date.parse(today) - ((new Date(today).getUTCDay() + 6) % 7) * DAY),
      last = key(Date.parse(mon) - 7 * DAY);
    for (const [x, t, p] of [
      [B, 50000, 500],
      [A, 65000, 340],
      [C, 90000, 120],
    ]) {
      await sql(
        `insert into scores (pid, day, ms, misses, hints, finds, total, at) values ('${x.pid}', '${today}', ${t}, 0, 0, 0, ${t}, now())`,
      );
      for (const m of [mon, last])
        await sql(
          `insert into weeks (monday, pid, points, levels, score, perfect) values ('${m}', '${x.pid}', ${p}, 5, ${p}, 7) on conflict (monday, pid) do update set points = ${p}, score = ${p}, perfect = 7`,
        );
      await sql(`update players set points = ${p}, levels = 5 where pid = '${x.pid}'`);
      await sql(
        `insert into hardcore (id, pid, monday, at, boards, ms, state) values ('h${p}', '${x.pid}', '${mon}', now(), ${(p / 10) | 0}, 754000, 'done')`,
      );
    }
    const state = { ...inside(A, 2), daily: { [today]: clean() } },
      p = await phone(state, { P: A }),
      list = async (k, s = 'friends') => {
        await p.go('table', k, s);
        await nap(900);
      };
    await list('day');
    const t = await p.shared('list-day');
    is(
      'today',
      t,
      new RegExp(
        `^PepperDoku daily, ${day}: 1:05, perfect paws\\. 2nd of 3 friends\\. Can you beat it\\? .*daily#${today}\\.65$`,
      ),
    );
    ok('nobody else by name', !no.test(t));
    await list('best');
    is(
      'this week',
      await p.shared('list-week'),
      /^PepperDoku this week: 340 points, 2nd of 3 friends\. Can you catch me\? .*\/s\/week$/,
    );
    await list('hard');
    is(
      'Hardcore',
      await p.shared('list-hard'),
      /^PepperDoku Hardcore this week: 34 boards on one life in 12:34, 2nd of 3 friends\. .*hardcore#34$/,
    );
    await list('all');
    if (await p.has(/^Share$/))
      is('all time', await p.shared('list-all'), /^PepperDoku so far: [\d,]+ points.*\/s\/week$/);
    else ok('all time has Share', false, await p.txt());
    const over = async () => {
      await p.evaluate(() =>
        pd.people.standings('last', true).then(j => pd.ui.go('over', { ...j, me: j.me || j.rows.find(r => r.me) })),
      );
      await p.until('over');
      await nap(900);
    };
    await over();
    const o = await p.shared('list-over');
    is('last week', o, /: 2nd among my friends, with 340 points\. Join us\? .*\/s\/week$/);
    ok('nobody by name', !no.test(o));
    await list('day');
    await p.evaluate(() => {
      const R = Date,
        a = 864e5;
      window.Date = class extends R {
        constructor(...x) {
          x.length ? super(...x) : super(R.now() + a);
        }
        static now() {
          return R.now() + a;
        }
      };
    });
    is(
      'after midnight it is still that day’s',
      await p.shared('list-midnight'),
      new RegExp(`daily, ${day}: 1:05.*daily#${today}\\.65$`),
    );
    await p.reload();
    await p.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    await nap(1200);
    await sql(
      `update players set odd = 'x' where pid = '${A.pid}'`,
      `update hardcore set odd = 'x' where pid = '${A.pid}'`,
      `update scores set odd = 'x' where pid = '${A.pid}'`,
    );
    for (const k of ['best', 'hard', 'all']) {
      await list(k);
      ok(`held: no Share on ${k}`, !(await p.has(/^Share$/)), await p.txt());
    }
    await list('day');
    const h = await p.shared('list-held');
    is('held: only the time', h, /: 1:05, perfect paws\. Can/);
    await over();
    ok(
      'held: no Share for last week',
      !(await p.has(/^Share$/)) && /double-checking/.test(await p.txt()),
      await p.txt(),
    );
    await p.look('list-over-held');
    await p.done('lists');
    await sql(`update players set odd = null where pid = '${A.pid}'`);
    const q = await phone(state, { P: A });
    await q.route('**/api/board**', async r => {
      await nap(4000);
      r.abort().catch(() => {});
    });
    await q.go('table', 'day', 'friends');
    is('before the list is here', await q.shared('list-loading'), new RegExp(`daily, ${day}: 1:05, perfect paws\\.`));
    await q.done('loading');
    await sql(`update scores set total = 3843000, ms = 3843000, odd = null where pid = '${A.pid}'`);
    const u = await phone({ ...state, daily: { [today]: clean(3843000) } }, { P: A });
    await u.go('table', 'day', 'friends');
    await nap(900);
    is('an hour, in the list', await u.txt(), /1:04:03/);
    await u.go('month');
    is('and in the calendar', await u.getAttribute('#month .cal .t', 'aria-label'), /1:04:03/);
    await u.go('records');
    await u.press('Rush').catch(() => {});
    await u.go('records');
    ok('and in the records', /1:04:03/.test(await u.evaluate(() => document.querySelector('#records').textContent)));
    await u.done('hours');
  },
  async races() {
    // the other one is a friend, never a name
    const A = await player('g@example.com', 'Moon Socks'),
      B = await player('h@example.com', 'Tuna Hat'),
      C = await player('i@example.com', 'Pim');
    await friends(A, B, C);
    const two = { duel: { n: 6, tier: 2 } },
      [a, z] = await Promise.all([phone({ ...inside(A, 2), ...two }, { P: A }), phone(inside(B), { P: B })]),
      solve = async (p, k, gap) => {
        await p.waitForFunction(k => pd.E.G?.mode === 'v' && pd.E.G.id === k && !pd.E.G.won, k, { timeout: 30000 });
        await nap(400);
        const S = await p.evaluate(() => [...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36)));
        for (const i of S) {
          await p.evaluate(i => pd.E.G && pd.E.guess(i, false, true), i);
          await nap(gap);
        }
      },
      pick = async (p, name) => {
        await p.evaluate(() => pd.ui.go('rivals'));
        await p
          .waitForFunction(
            n => [...document.querySelectorAll('#rivals [data-id]')].some(e => e.textContent.includes(n)),
            name,
            { timeout: 12000 },
          )
          .catch(async () => {
            await p.evaluate(() => document.querySelector('#rivals [role=tab]:nth-child(2)')?.click());
          });
        await nap(500);
        await p.locator('#rivals [data-id]').filter({ hasText: name }).tap();
        await p.until('versus');
        await nap(500);
      };
    await z.evaluate(() => pd.ui.go('rivals'));
    await nap(1500);
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .up:not(.bot)', { timeout: 26000 });
    await nap(500);
    await pick(a, B.name);
    await a.press('Race');
    await z.waitForSelector('#panel .duelask', { timeout: 26000 });
    await nap(400);
    await z.tap('#panel [data-a=y]');
    for (const k of [1, 2]) await Promise.all([solve(a, k, 120), solve(z, k, 420).catch(() => {})]);
    await a.until('end', 30000);
    await z.until('end', 30000);
    await nap(1200);
    const w = await a.shared('duel-win');
    is(
      'a win',
      w,
      /^PepperDoku 1v1: I won 2–0 against a friend\. My best round took 0:\d\d\. Who’s next\? .*\/s\/duel$/,
    );
    ok('no name', !/Tuna|Hat/.test(w));
    await z.look('duel-loss');
    if (await z.has(/^Share$/))
      is('a close loss', await z.shared('duel-close'), /0–2 against a friend, and only .* behind\./);
    else ok('a loss that wasn’t close is left alone', true);
    await a.evaluate(() => {
      pd.ui.home(5);
    });
    await nap(700);
    await pick(a, 'Pim');
    await a.press('Race');
    await solve(a, 1, 500);
    await a.until('end', 20000);
    await nap(900);
    const s = await a.shared('run-saved');
    is(
      'a run that waits',
      s,
      /^PepperDoku 1v1: I found all 6 in 0:0\d\. Now it’s a friend’s turn\. Race me, too\? .*\/s\/duel$/,
    );
    ok('no name', !/Pim/.test(s));
    await a.setViewportSize({ width: 320, height: 568 });
    await nap(600);
    await a.look('run-saved-320');
    ok('at 320, too', await a.fits());
    const c = await phone(inside(C), { P: C, w: 320, h: 568 });
    await c.waitForSelector('#panel .runask', { timeout: 26000 });
    await nap(400);
    await c.tap('#panel [data-a=y]');
    await c.until('versus');
    await nap(600);
    await c.press(/^Race$/);
    await solve(c, 1, 100);
    await c.until('end', 20000);
    await nap(900);
    const f = await c.shared('run-won');
    is('faster than a run', f, /^PepperDoku 1v1: 0:0\d, .* faster than a friend\. Who’s next\?/);
    ok('no name', !/Moon|Socks/.test(f));
    for (const [x, t] of [
      [a, 'a'],
      [z, 'z'],
      [c, 'c'],
    ])
      await x.done(`races ${t}`);
    const p = await phone({ ...base, ...two });
    await p.evaluate(() => pd.ui.go('rivals'));
    await nap(900);
    await p.locator('#rivals .bot').first().tap();
    await p.until('versus');
    await nap(600);
    await p.press('Race');
    await solve(p, 1, 60);
    await solve(p, 2, 60);
    await p.until('end', 20000);
    await nap(700);
    ok('practice isn’t shared', !(await p.has(/^Share$/)));
    await p.done('practice');
  },
  async poster() {
    // Show her off
    const A = await player('j@example.com', 'Pudding Paws'),
      p = await phone(inside(A), { P: A });
    await p.evaluate(() => {
      window.SAVED = [];
      HTMLAnchorElement.prototype.click = function () {
        SAVED.push(this.href);
      };
    });
    await p.evaluate(() => pd.ui.go('poster'));
    await p.waitForSelector('.pf-pic img[src^=blob]');
    await nap(500);
    is(
      'the words for eyes that don’t see it',
      await p.getAttribute('.pf-pic img', 'alt'),
      /^Pudding Paws: Pepper in .+\. .+\. 41 levels, \d+ perfect, \d+ cards?\.$/,
    );
    const old = await p.getAttribute('.pf-pic img', 'src');
    await p.look('poster');
    const at = await p.evaluate(() => {
      document.querySelector('#poster .pf-switch').click();
      const [a, b] = document.querySelectorAll('#poster .acts button'),
        r = [a, b].map(e => e.getAttribute('aria-disabled'));
      b.click();
      return {
        r,
        src: document.querySelector('.pf-pic img').getAttribute('src'),
        saved: SAVED.length,
        sent: SENT.length,
      };
    });
    ok('no saving the one with the name', at.r.join() === 'true,true' && !at.src && !at.saved && !at.sent, at);
    await p.waitForSelector('.pf-pic img[src^=blob]');
    await p.press('Save it');
    const now = await p.evaluate(() => SAVED);
    ok('the new one is saved', now.length === 1 && now[0] !== old, now);
    ok('without the name', !/Pudding/.test(await p.getAttribute('.pf-pic img', 'alt')));
    await p.press('Share the picture');
    await p.waitForFunction(() => SENT.length);
    is(
      'shared',
      await p.evaluate(() => SENT[0].text),
      /^I’m .* in PepperDoku: 41 levels done, \d+ of my boards perfect\. https:\/\/pepperdoku\.vercel\.app\/$/,
    );
    await p.evaluate(() => {
      window.NO_PICTURE = true;
      HTMLCanvasElement.prototype.toBlob = f => f(null);
      document.querySelector('#poster .pf-switch').click();
    });
    await p.waitForFunction(() => /didn’t come/.test(document.querySelector('#poster .slab i').textContent), null, {
      timeout: 9000,
    });
    const [s, v] = await p.evaluate(() =>
      [...document.querySelectorAll('#poster .acts button')].map(e => e.getAttribute('aria-disabled')),
    );
    ok('no picture: the words can go, and nothing is saved', s === null && v === 'true', [s, v]);
    await p.look('poster-none');
    await p.done('poster');
    const q = await phone(inside(A), { P: A, none: true, w: 1280, h: 800 });
    await q.go('poster');
    await q.waitForSelector('.pf-pic img[src^=blob]');
    await q.press('Share the picture');
    await q.waitForSelector('#panel .sh-pic img:not([hidden])');
    await nap(500);
    await q.look('poster-sheet');
    ok('a computer gets the sheet', (await q.has('Copy words')) && (await q.has('Save picture')));
    await q.done('computer');
  },
  async young() {
    // under 13: no more than before
    const p = await phone({
      ...base,
      age: { ok: false, under: Date.now() - DAY },
      daily: { [today]: clean(), [before(1)]: clean() },
    });
    for (const k of ['month', 'records', 'table']) {
      await p.go(k);
      ok(`${k}: no Share`, !(await p.has(/^Share$/)));
    }
    await p.go('hardcore');
    await p.press('Start');
    await p.at('h');
    await p.win();
    ok('Hardcore: no Share', !(await p.has(/^Share$/)));
    await p.evaluate(() => pd.E.play());
    await p.win();
    ok('a level: as before', await p.has(/^Share$/));
    await p.done('young');
  },
  async sizes() {
    // Share never pushes the main button out, and every word fits
    const A = await player('k@example.com', 'Moon Glove'),
      B = await player('l@example.com', 'Tuna Glove');
    await friends(A, B);
    const mon = key(Date.parse(today) - ((new Date(today).getUTCDay() + 6) % 7) * DAY);
    for (const [x, p] of [
      [A, 12340],
      [B, 90],
    ]) {
      await sql(
        `insert into weeks (monday, pid, points, levels, score, perfect) values ('${mon}', '${x.pid}', ${p}, 5, ${p}, 7), ('1970-01-01', '${x.pid}', ${p}, 5, ${p}, 7)`,
        `update players set points = ${p}, levels = 5 where pid = '${x.pid}'`,
      );
      await sql(
        `insert into hardcore (id, pid, monday, at, boards, ms, state) values ('s${p}', '${x.pid}', '${mon}', now(), 5, 754000, 'done')`,
      );
    }
    for (const [w, h, large] of [
      [390, 844],
      [320, 568],
      [320, 568, 1],
      [1280, 800],
      [844, 390],
    ]) {
      const p = await phone(
          {
            ...inside(A),
            lvl: 12340,
            set: { large: !!large },
            cards: undefined,
            daily: { [today]: clean(), [before(1)]: clean() },
          },
          { P: A, w, h },
        ),
        at = `${w}${large ? '-large' : ''}${h < w && h < 500 ? '-side' : ''}`,
        fits = async name => {
          await nap(500);
          await p.look(`${name}-${at}`);
          const l = await p.evaluate(() =>
            [...pd.ui.cur.querySelectorAll(':scope>.acts button')].map(b => {
              const r = b.getBoundingClientRect();
              return {
                t: b.textContent,
                w: r.width,
                over: b.scrollWidth - b.clientWidth,
                tall: b.scrollHeight - b.clientHeight,
                on: r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
              };
            }),
          );
          ok(
            `${at} ${name}: Share is there, and every word fits`,
            l.some(b => b.t === 'Share') &&
              l.every(b => b.over <= 1 && b.tall <= 1 && b.on) &&
              l.every(b => b.w <= l[0].w + 1),
            l,
          );
        };
      for (const k of ['best', 'hard', 'all', 'day']) {
        await p.go('table', k, 'friends');
        await nap(700);
        await fits(`table-${k}`);
      }
      await p.go('month');
      await fits('month');
      await p.go('records');
      await fits('records');
      await p.go('hardcore');
      await p.press(/Start|Carry on/);
      await p.at('h');
      await p.win();
      await fits('hard-safe');
      await p.press('Keep going');
      await p.at('h');
      await nap(400);
      await p.slip();
      await p.until('fallen');
      await nap(500);
      await fits('hard-over');
      await p.done(at);
    }
  },
};
(async () => {
  const s = spawn(process.execPath, [path.join(__dirname, '../lib/stand.mjs'), PORT, process.argv[2]], {
    env: { ...process.env, DUEL: '1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 80; i++) {
    if ((await fetch(AT + 'api/board', { method: 'POST', body: '{}' }).catch(() => ({ status: 503 }))).status !== 503)
      break;
    await nap(250);
  }
  b = await chromium.launch();
  for (const k in PARTS)
    if (!ONLY || ONLY.includes(k))
      try {
        await PARTS[k]();
      } catch (e) {
        fails++;
        console.log('FAIL', k, e.stack.split('\n').slice(0, 6).join('\n'));
      }
  await b.close();
  s.kill();
  console.log(fails ? `share-scores: ${fails} of ${n} failed` : `share-scores: ${n} passed`);
  process.exit(fails ? 1 : 0);
})();
