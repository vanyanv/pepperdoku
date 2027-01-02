// 1v1 in the built game: a race against Pepper, two friends with the real server, and every screen on many sizes.
// OUT=/tmp/v node site/build.mjs && node tests/browser/duel.cjs /tmp/v     ONLY=practice,friends,again,level,asleep,invite,missed,words,naps,sizes runs some of it. SHOTS=folder keeps pictures.
const paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { arrived } = require('../lib/in-the-page.cjs'),
  { openBuilt, button, spots, doubleTap } = require('../lib/phone.cjs'),
  { picture } = require('../lib/pictures.cjs'),
  { signUp, signedIn } = require('../lib/players.cjs'),
  { report, runParts } = require('../lib/report.cjs'),
  { playing } = require('../lib/saves.cjs'),
  { startStand } = require('../lib/stand.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { ok, stopped, end } = report('duel', { quiet: true });
const base = playing(),
  inside = (player, pals) => signedIn(base, player, pals);
let b, stand;
const player = (email, name) => signUp(stand, email, name);
/** Lets a page get made-up answers: what `api` gives for the body of a call, or the real server's when that is nothing. */
const withAnswers = api => page =>
  page.route('**/api/board**', r => {
    let a;
    try {
      a = api(r.request().postDataJSON() || {});
    } catch {}
    return a ? r.fulfill({ json: a }) : r.continue();
  });
async function phone(save, { P, api, ...context } = {}) {
  const p = await openBuilt(b, stand.url, {
    save,
    player: P,
    settle: 1800,
    before: api && withAnswers(api),
    context,
  });
  p.cur = () => p.evaluate(() => pd.ui.cur.id);
  p.look = name => picture(p, name);
  p.press = words => button(p, words).tap();
  p.go = r =>
    p
      .waitForFunction(k => pd.E.G?.mode === 'v' && pd.E.G.id === k && !pd.E.G.won, r, { timeout: 20000 })
      .then(() => nap(500)); /* until it has slid in */
  p.spots = () => spots(p);
  p.dbl = square => doubleTap(p, square);
  p.pick = async (n, how) => {
    await p.press('Change');
    await nap(350);
    while ((await p.evaluate(() => pd.E.S.duel.n)) !== n)
      await p.tap(`#panel [data-a=${(await p.evaluate(() => pd.E.S.duel.n)) < n ? 'plus' : 'less'}]`);
    await p.press(how);
    await p.tap('#panel [data-a=ok]');
    await nap(200);
  };
  p.win = async (k = 0) => {
    for (const i of (await p.spots()).slice(k)) await p.dbl(i);
  };
  p.lane = k => p.evaluate(k => document.querySelectorAll(`#track .${k} i.on`).length, k);
  p.word = () => p.textContent('#word');
  p.done = async t => {
    ok(`${t}: no errors`, !p.errs.length, p.errs);
    await p.context().close();
  };
  return p;
}
const SIZES = [
    [390, 844],
    [320, 568],
    [360, 640],
    [844, 390],
    [667, 375],
    [768, 1024],
    [1280, 800],
    [430, 932, 1],
  ],
  fitting = (p, at) => async (id, q) => {
    await nap(500);
    /* and until the screen has arrived, which takes longer on a busy machine. What never ends doesn't count. */
    await p.waitForFunction(arrived, null, { timeout: 6000 }).catch(() => {});
    await p.look(`${at}-${id}`);
    const bad = await p.evaluate(q => {
      const out = [],
        s = q ? document.querySelector(q) : pd.ui.cur,
        W = innerWidth,
        H = innerHeight;
      for (const e of s.querySelectorAll(
        'button,.pickb b,.slab b,.slab i,#word,.says,#score,.rec,.tag,.lane b,small',
      )) {
        const r = e.getBoundingClientRect(),
          c = getComputedStyle(e);
        if (!r.width || c.visibility === 'hidden' || (e.closest('.list,#panel') && (r.bottom > H || r.top < 0)))
          continue;
        const name = `${e.className || e.tagName} "${e.textContent.slice(0, 20)}"`;
        if (r.left < -1 || r.right > W + 1 || r.top < -1 || (!e.closest('.list,#panel') && r.bottom > H + 1))
          out.push('outside: ' + name);
        if (parseFloat(c.fontSize) < 15) out.push(`small text ${c.fontSize}: ${name}`);
        if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5))
          out.push(`small button ${r.width | 0}x${r.height | 0}: ${name}`);
        if (e.scrollWidth > e.clientWidth + 2 && e.matches('button:not(.pickb,.poster),#word,#score,.tag'))
          out.push('cut off: ' + name);
      }
      return out;
    }, q);
    ok(`${at} ${id} fits`, !bad.length, bad);
  };
const PARTS = {
  async practice() {
    const p = await phone(base);
    await p.evaluate(() => pd.ui.go('rivals'));
    await p.until('rivals');
    await nap(500);
    await p.look('rivals');
    ok('three to practice with', (await p.locator('#rivals .bot').count()) === 3);
    await p.press('Sleepy');
    await p.until('versus');
    await nap(400);
    await p.pick(6, 'Easy');
    await p.press('Race');
    await p.waitForSelector('#versus.asking');
    ok('the choice is kept', await p.evaluate(() => pd.E.S.duel.n === 6 && pd.E.S.duel.tier === 2));
    await p.go(1);
    await nap(400);
    ok('the board has that size', (await p.evaluate(() => pd.E.G.n)) === 6);
    ok(
      'no hints in a race',
      !(await p.isVisible('#hint')) && !(await p.isVisible('#find')) && (await p.isVisible('[data-say=hiss]')),
    );
    const S = await p.spots(),
      wrong = [...Array(36).keys()].find(i => !S.includes(i));
    await p.dbl(S[0]);
    await p.dbl(wrong);
    ok(
      'stuck after a wrong guess',
      (await p.isVisible('#stamp')) && /Next time: 10 seconds/.test(await p.word()),
      await p.word(),
    );
    await p.dbl(S[1]);
    await p.evaluate(() => pd.E.cross(1));
    ok('nothing works while stuck', (await p.evaluate(() => pd.E.G.found)) === 1);
    await p.evaluate(() => {
      dispatchEvent(new Event('pagehide'));
    });
    ok('a race is never saved', !(await p.evaluate(() => JSON.parse(localStorage.pepperdoku1).cur.v)));
    await nap(5000);
    ok('free again', !(await p.isVisible('#stamp')));
    await p.dbl(S[1]);
    const two = [...Array(36).keys()].filter(i => !S.includes(i) && i !== wrong),
      secs = () => p.evaluate(() => Math.ceil(pd.E.stuck() / 1000));
    await p.evaluate(i => pd.E.guess(i, false, true), two[0]);
    await nap(300);
    ok(
      'the second one costs 10 seconds, also after a found Pepper',
      (await secs()) === 10 &&
        /Stuck: 10/.test(await p.textContent('#stamp')) &&
        /Next time: 15 seconds/.test(await p.word()),
      await p.word(),
    );
    await p.look('stuck-2');
    await p.evaluate(() => {
      pd.E.G.stuck = performance.now();
    });
    await nap(1200);
    await p.evaluate(i => pd.E.guess(i, false, true), two[1]);
    ok('the third one 15', (await secs()) === 15);
    await p.evaluate(() => {
      pd.E.G.stuck = performance.now();
    });
    await nap(1200);
    await p.win(2);
    await p.until('round');
    await nap(500);
    await p.look('round');
    ok('the round counts', /yours/.test(await p.textContent('#round .slab')));
    await p.go(2);
    await nap(300);
    await p.win();
    await p.until('end');
    ok(
      'won, and practice pays nothing',
      /You win/.test(await p.textContent('#end')) && !(await p.evaluate(() => Object.keys(pd.E.S.jar.days).length)),
    );
    await nap(500);
    await p.press('Rematch');
    await p.go(1);
    await p.tap('#pause');
    await nap(400);
    await p.press('Leave');
    await p.until('rivals');
    ok('left', await p.evaluate(() => !pd.E.G));
    await p.evaluate(() => pd.E.play());
    await p.until('play');
    await nap(300);
    ok(
      'a level after it has its own tools and pause',
      (await p.isVisible('#hint')) &&
        (await p.isVisible('#lives')) &&
        !(await p.isVisible('#track')) &&
        (await p.getAttribute('#pause', 'aria-label')) === 'Pause',
    );
    await p.done('practice');
  },
  async friends() {
    const A = await player('a@example.com', 'Moon Whisker'),
      B = await player('b@example.com', 'Tuna Tornado');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const [a, z] = await Promise.all([phone(inside(A), { P: A }), phone(inside(B), { P: B })]);
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .up:not(.bot)', { timeout: 9000 });
    await nap(400);
    await a.look('f-rivals');
    await a.press('Tuna');
    await a.until('versus');
    await nap(400);
    await a.pick(7, 'Easy');
    await a.look('f-ready');
    await a.press('Race');
    await a.waitForSelector('#versus.asking');
    await z.waitForSelector('#panel .duelask', { timeout: 25000 });
    await nap(500);
    await z.look('f-invite');
    ok('the ask says what kind of board', /7 by 7, Easy/.test(await z.textContent('#panel')));
    await z.tap('#panel [data-a=y]');
    await Promise.all([a.go(1), z.go(1)]);
    const [ga, gz] = await Promise.all(
      [a, z].map(p => p.evaluate(() => [pd.E.G.r, pd.E.G.zero + performance.timeOrigin])),
    );
    ok('the very same board', ga[0] === gz[0]);
    ok('and the same start', Math.abs(ga[1] - gz[1]) < 250, ga[1] - gz[1]);
    const S = await a.spots();
    await a.dbl(S[0]);
    await a.dbl(S[1]);
    await a.tap('[data-say=meow]');
    await z
      .waitForFunction(() => document.querySelectorAll('#track .they i.on').length === 2, null, { timeout: 4000 })
      .catch(() => {});
    ok('they see how far I am', (await z.lane('they')) === 2 && (await z.lane('me')) === 0);
    ok('and hear the meow', await z.isVisible('#track .they .says'));
    ok('in words', /Two behind/.test(await z.word()), await z.word());
    await z.look('f-behind');
    await z.dbl(S[0]);
    await z.reload();
    await z.waitForFunction(() => window.pd?.E.G?.mode === 'v', null, { timeout: 15000 });
    await nap(900);
    ok(
      'after a reload the board is back',
      (await z.evaluate(() => pd.E.G.found)) === 1 && (await z.evaluate(() => pd.ui.cur.id)) === 'play',
    );
    await a.win(2);
    await Promise.all([a.until('round'), z.until('round')]);
    await nap(500);
    await z.look('f-lost-round');
    ok(
      'one won, one lost',
      /yours/.test(await a.textContent('#round .slab')) && /lost/.test(await z.textContent('#round .slab')),
    );
    await Promise.all([a.go(2), z.go(2)]);
    await z.context().setOffline(true);
    await z.win();
    await nap(6500);
    await Promise.all([a.look('f-offline-other'), z.look('f-offline')]);
    const said = await Promise.all([a.word(), z.word()]),
      [waits, left] = said.map(words => parseInt(/(\d+) s\b/.exec(words)?.[1]));
    ok('says that the connection is gone', /Your connection is gone\. \d+ s to get back\./.test(said[1]), said[1]);
    ok('both see the same countdown', Math.abs(waits - left) < 3, said);
    await z.context().setOffline(false);
    await z.until('round', 20000);
    ok(
      'what was found meanwhile counts',
      (await z.textContent('#round .pt.me')) === '1',
      await z.textContent('#round'),
    );
    await Promise.all([a.go(3), z.go(3)]);
    await a.win();
    await Promise.all([a.until('end'), z.until('end')]);
    await nap(900);
    await Promise.all([a.look('f-win'), z.look('f-lose')]);
    ok(
      'and how the two stand over all races',
      /You lead 1 to 0/.test(await a.textContent('#end')) && /They lead 1 to 0/.test(await z.textContent('#end')),
      [await a.textContent('#end'), await z.textContent('#end')],
    );
    ok('two to one', /2–1/.test(await a.textContent('#end')) && /1–2/.test(await z.textContent('#end')));
    ok(
      'the winner gets five treats',
      (await a.evaluate(() => Object.values(pd.E.S.jar.days).reduce((t, d) => t + d[1], 0))) === 5 &&
        /\+5/.test(await a.textContent('#end')),
    );
    ok('the other one none', (await z.evaluate(() => Object.keys(pd.E.S.jar.days).length)) === 0);
    await a.done('friend a');
    await z.done('friend b');
  },
  async again() {
    const A = await player('c@example.com', 'Moon Boots'),
      B = await player('d@example.com', 'Tuna Time');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const [a, z] = await Promise.all([phone(inside(A), { P: A }), phone(inside(B), { P: B })]);
    for (const p of [a, z]) await p.evaluate(() => pd.ui.go('rivals'));
    for (const p of [a, z]) {
      await p.waitForSelector('#rivals .up:not(.bot)', { timeout: 9000 });
      await nap(500);
      /* until it has slid in */ await p.tap('#rivals .up:not(.bot)');
      await p.until('versus');
    }
    await nap(400);
    await Promise.all([a.press('Race'), z.press('Race')]);
    await Promise.all([a.go(1), z.go(1)]).then(
      () => ok('both want another one', true),
      () => ok('both want another one', false),
    );
    await z.tap('#pause');
    await nap(400);
    await z.press('Leave');
    await a.until('end');
    await nap(600);
    await a.look('f-left');
    ok('leaving gives it away', /left the race/.test(await a.textContent('#end')));
    ok(
      'says that this pays nothing, and that it counts',
      /No treats for an unfinished race/.test(await a.textContent('#end')) &&
        /You lead 1 to 0/.test(await a.textContent('#end')),
      await a.textContent('#end'),
    );
    await z.until('rivals');
    await z
      .waitForFunction(() => /They lead 1 to 0/.test(document.querySelector('#rivals').textContent), null, {
        timeout: 6000,
      })
      .then(
        () => ok('the score between them', true),
        () => ok('the score between them', false),
      );
    await z.press('More');
    await nap(300);
    await z.press('Not today');
    await nap(500);
    await a.evaluate(() => pd.ui.go('rivals'));
    await a
      .waitForFunction(() => /Asleep1/.test(document.querySelector('#rivals .halves')?.textContent), null, {
        timeout: 9000,
      })
      .then(
        () => ok('no 1v1s today: asleep', true),
        () => ok('no 1v1s today: asleep', false),
      );
    await z.tap('#rivals .up:not(.bot)');
    await z.until('versus');
    await nap(500);
    await z.press('Race');
    await z.waitForSelector('#versus.asking');
    await nap(300);
    await z.look('f-awake-again');
    ok(
      'asking ends “Not today”, and says so',
      /You’re awake again/.test(await z.textContent('#toast')),
      await z.textContent('#toast'),
    );
    await z.press('Never mind');
    await nap(300);
    await a.evaluate(() => pd.ui.go('table'));
    await nap(900);
    await a.look('f-table');
    ok('1v1 is on the friends screen', await a.isVisible('#table .acts >> text=1v1'));
    await a.evaluate(() => pd.ui.home(5));
    await nap(700);
    await a.look('f-home');
    await a.done('friend a');
    await z.done('friend b');
  },
  async level() {
    // asked in the middle of a level, a rematch with the same board, and a brand-new friend
    const A = await player('e@example.com', 'Moon Socks'),
      B = await player('f@example.com', 'Tuna Hat');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const [a, z] = await Promise.all([
      phone({ ...inside(A), duel: { n: 7, tier: 2 } }, { P: A }),
      phone({ ...inside(B), duel: { n: 9, tier: 4 } }, { P: B }),
    ]);
    await z.evaluate(() => pd.E.play(12));
    await z.until('play');
    await nap(700);
    await z.evaluate(() => pd.E.cross(3));
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .up:not(.bot)', { timeout: 9000 });
    await nap(500);
    await a.tap('#rivals .up:not(.bot)');
    await a.until('versus');
    await nap(400);
    await a.press('Race');
    await z.waitForSelector('#panel .duelask', { timeout: 26000 }).then(
      () => ok('a friend on a level hears it', true),
      () => ok('a friend on a level hears it', false),
    );
    await nap(500);
    await z.look('l-invite');
    const ms = await z.evaluate(() => pd.E.elapsed());
    await nap(700);
    ok('the level stops meanwhile', (await z.evaluate(() => pd.E.elapsed())) === ms);
    await z.tap('#panel [data-a=y]');
    await Promise.all([a.go(1), z.go(1)]);
    ok('7 by 7', (await z.evaluate(() => pd.E.G.n)) === 7);
    for (const k of [1, 2]) {
      await Promise.all([a.go(k), z.go(k)]);
      await a.win();
      await a.until(k < 2 ? 'round' : 'end');
    }
    await z.until('end');
    await nap(900);
    await z.press('Rematch');
    await a.waitForSelector('#panel .duelask', { timeout: 26000 });
    ok(
      'a rematch is the same kind of board',
      /7 by 7, Easy/.test(await a.textContent('#panel')),
      await a.textContent('#panel'),
    );
    await nap(400);
    await a.tap('#panel [data-a=y]');
    await Promise.all([a.go(1), z.go(1)]);
    await z.tap('#pause');
    await nap(400);
    await z.press('Leave');
    await z.until('rivals');
    await z.evaluate(() => pd.E.play(12));
    await z.until('play');
    ok('the level is as it was', (await z.evaluate(() => pd.E.G.st[3])) === 1);
    await z.evaluate(() => {
      pd.E.quit();
      pd.ui.home(0);
      pd.E.playDaily();
    });
    await z.until('play');
    await a.until('end');
    await a.press('Rematch');
    await nap(24000);
    ok('a daily is left in peace', !(await z.isVisible('#panel .duelask')));
    await a.press('Never mind');
    await nap(500);
    ok(
      'whoever was invited and takes a rematch back doesn’t see them asleep',
      /Same board for both/.test(await a.textContent('#versus .slab')),
      await a.textContent('#versus .slab'),
    );
    await a.done('asker');
    await z.done('on a level');
    const C = await player('g@example.com', 'Moon Cup'),
      N = await player('h@example.com', 'New Whisker'),
      n = await phone(inside(N, 0), { P: N });
    await n.evaluate(() => pd.people.ask('Moon Cup'));
    await C.board({ do: 'answer', name: N.name, yes: true });
    await n.evaluate(() => pd.ui.home(5));
    await n
      .waitForFunction(
        () => /Moon Cup said yes\. You’re friends now/.test(document.querySelector('#toast')?.textContent || ''),
        null,
        { timeout: 26000 },
      )
      .then(
        () => ok('a new friend is told', true),
        () => ok('a new friend is told', false),
      );
    await nap(400);
    ok('and counts', (await n.evaluate(() => pd.people.me().pals)) === 1);
    await n.done('new friend');
  },
  async asleep() {
    // one races alone, the other one finds that run later
    const A = await player('m@example.com', 'Moon Mitten'),
      B = await player('n@example.com', 'Tuna Nap');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const treats = p => p.evaluate(() => Object.values(pd.E.S.jar.days).reduce((t, d) => t + d[1], 0)),
      friends = p => p.evaluate(() => document.querySelector('.p-friends').textContent),
      home = async p => {
        await p.evaluate(() => pd.ui.home(5));
        await nap(700);
      };
    const a = await phone({ ...inside(A), duel: { n: 6, tier: 2 } }, { P: A });
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .off', { timeout: 9000 });
    await nap(600);
    await a.look('s-who');
    ok(
      'the sleeping ones lie open, with Race',
      (await a.isVisible('#rivals .off .tag')) &&
        !(await a.isVisible('#rivals .bot')) &&
        /Asleep\. Your first/.test(await a.textContent('#rivals .off')),
    );
    await a.tap('#rivals .off');
    await a.until('versus');
    await nap(600);
    await a.look('s-ready');
    ok(
      'ready says how it goes',
      /asleep/.test(await a.textContent('#versus .slab')) && (await a.isVisible('#versus .nap img')),
    );
    await a.pick(7, 'Easy');
    await a.press('Race');
    await a.waitForSelector('#versus.versus');
    await nap(700);
    await a.look('s-count');
    await a.go(1);
    ok(
      'alone on the board',
      (await a.evaluate(() => pd.E.G.n)) === 7 &&
        !(await a.isVisible('[data-say=meow]')) &&
        !(await a.isVisible('#score')) &&
        /Zzz/.test(await a.textContent('#track .they .says')) &&
        (await a.textContent('#name')) === 'Your run',
    );
    const S = await a.spots(),
      wrong = [...Array(49).keys()].find(i => !S.includes(i));
    await a.dbl(S[0]);
    await nap(300);
    ok('words for one alone', /One found\. Six to go/.test(await a.word()), await a.word());
    await a.look('s-run');
    await nap(1200);
    await a.reload();
    await a.waitForFunction(() => window.pd?.E.G?.mode === 'v', null, { timeout: 15000 });
    await nap(900);
    ok(
      'a reload goes on with it',
      (await a.evaluate(() => pd.E.G.found)) === 1 && (await a.textContent('#name')) === 'Your run',
    );
    await a.dbl(wrong);
    ok('stuck all the same', await a.isVisible('#stamp'));
    await nap(5300);
    await a.win(1);
    await a.until('end');
    await nap(900);
    await a.look('s-saved');
    ok(
      'saved, and nothing paid yet',
      /Run saved/.test(await a.textContent('#end')) && (await treats(a)) === 0,
      await a.textContent('#end'),
    );
    await a.press('Players');
    await a.until('rivals');
    await a
      .waitForFunction(
        () => /Your run waits\. 3 days/.test(document.querySelector('#rivals .rival').textContent),
        null,
        { timeout: 6000 },
      )
      .then(
        () => ok('it says that it waits', true),
        () => ok('it says that it waits', false),
      );
    ok('and no second one', !(await a.isVisible('#rivals .off .tag')));
    await a.look('s-waits');
    await a.context().setOffline(true);
    const z = await phone(inside(B), { P: B });
    await home(z);
    await z
      .waitForFunction(() => /left you a race/.test(document.querySelector('.p-friends').textContent), null, {
        timeout: 26000,
      })
      .catch(() => {});
    await nap(300);
    await z.look('s-home');
    ok(
      'the friend finds it at home',
      /1v1.*Moon Mitten left you a race\. 3 days to go/.test(await friends(z)),
      await friends(z),
    );
    ok('with a dot', await z.evaluate(() => !!document.querySelector('#index .dot[aria-label*="race is waiting"]')));
    await z.tap('.p-friends');
    await z.until('rivals');
    await nap(700);
    await z.look('s-left');
    ok('on top of the list', /Left you a race/.test(await z.textContent('#rivals .rival .line')));
    await z.tap('#rivals .rival .line');
    await z.until('versus');
    await nap(600);
    await z.look('s-turn');
    ok(
      'their board, not to be changed',
      /7 by 7, Easy/.test(await z.textContent('#versus .pickb')) &&
        !(await z.isVisible('#versus button.pickb')) &&
        /first try counts/.test(await z.textContent('#versus .slab')),
    );
    await z.tap('#versus .acts .go');
    await z.go(1);
    ok('the very same board', (await z.spots()).join() === S.join());
    await z.tap('#pause');
    await nap(400);
    ok('leaving says what it costs', /opens only once/.test(await z.textContent('#panel')));
    await z.press('Keep racing');
    await nap(300);
    await z
      .waitForFunction(() => document.querySelectorAll('#track .they i.on').length === 1, null, { timeout: 9000 })
      .then(
        () => ok('their run comes back', true),
        () => ok('their run comes back', false),
      );
    await z.look('s-turn-race');
    await z.win();
    await z.until('end');
    await nap(900);
    await z.look('s-win');
    ok(
      'faster: won, five treats',
      /You win/.test(await z.textContent('#end')) &&
        /faster than/.test(await z.textContent('#end')) &&
        /You lead 1 to 0/.test(await z.textContent('#end')) &&
        (await treats(z)) === 5,
      [await z.textContent('#end'), await treats(z)],
    );
    ok('nothing waits any more', !/left you/.test(await friends(z)));
    await a.context().setOffline(false);
    await home(a);
    await a.evaluate(() => {
      document.querySelector('.p-friends').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });
    await a
      .waitForFunction(() => /beat your run/.test(document.querySelector('.p-friends').textContent), null, {
        timeout: 26000,
      })
      .catch(() => {});
    await nap(300);
    await a.look('s-home-lost');
    ok(
      'the runner hears it at home',
      /Tuna Nap beat your run, 0:\d\d to 0:\d\d/.test(await friends(a)),
      await friends(a),
    );
    await a.tap('.p-friends');
    await a.until('rivals');
    await nap(1200);
    await a.look('s-told');
    ok('and in the row', /Beat your run/.test(await a.textContent('#rivals .rival .line')));
    ok('told once', !/beat your run/.test(await friends(a)));
    ok('losing pays nothing', (await treats(a)) === 0);
    await z.press('Race back');
    await z.until('versus');
    await nap(500);
    const live = !/asleep/.test(await z.textContent('#versus .slab'));
    ok('racing back goes the way it can', live || (await z.isVisible('#versus .nap')));
    await z.done('friend');
    await a.evaluate(() => pd.ui.go('home'));
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .line .tag');
    await nap(600);
    await a.evaluate(() => {
      pd.E.S.duel.n = 6;
    });
    await a
      .waitForFunction(() => /Asleep/.test(document.querySelector('#rivals .rival').textContent), null, {
        timeout: 70000,
      })
      .catch(() => {});
    await a.tap('#rivals .line:not(.bot)');
    await a.until('versus');
    await nap(500);
    await a.press('Race');
    await a.go(1);
    await a.win();
    await a.until('end');
    const race = (await B.board({ do: 'rivals' })).friends[0].theirs.race;
    await B.board({ do: 'runtake', race });
    await B.board({ do: 'raceleave', race });
    await home(a);
    await a
      .waitForFunction(() => /couldn’t beat your/.test(document.querySelector('.p-friends').textContent), null, {
        timeout: 26000,
      })
      .catch(() => {});
    await nap(300);
    await a.look('s-home-won');
    ok(
      'a win waits at home',
      /\+5.*Tuna Nap couldn’t beat your 0:\d\d\. 5 treats are yours/.test(await friends(a)),
      await friends(a),
    );
    await a.tap('.p-friends');
    await a.until('rivals');
    await nap(1200);
    await a.look('s-told-won');
    ok(
      'and pays five, once',
      (await treats(a)) === 5 && /won\. \+5 treats/.test(await a.textContent('#rivals .rival .line')),
      [await treats(a), await a.textContent('#rivals .rival .line')],
    );
    await a.reload();
    await nap(2500);
    await home(a);
    await nap(2500);
    ok('not again after a reload', (await treats(a)) === 5 && !/couldn’t/.test(await friends(a)));
    await a.done('runner');
  },
  async invite() {
    // whoever has the game open is awake on every page, and a run that was left asks like a live race does
    const A = await player('i@example.com', 'Moon Glove'),
      B = await player('j@example.com', 'Tuna Bell');
    await A.board({ do: 'ask', name: B.name });
    await B.board({ do: 'answer', name: A.name, yes: true });
    const seen = (p, q, t, ms = 26000) =>
      p.waitForFunction(q, null, { timeout: ms }).then(
        () => ok(t, true),
        () => ok(t, false),
      );
    const a = await phone({ ...inside(A), duel: { n: 6, tier: 2 } }, { P: A });
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .off', { timeout: 9000 });
    await nap(600);
    await a.tap('#rivals .off');
    await a.until('versus');
    await nap(600);
    await a.press('Race');
    await a.go(1);
    const z = await phone(inside(B), { P: B });
    await z.evaluate(() => pd.ui.go('album'));
    await seen(
      z,
      () => /Moon Glove is racing/.test(document.querySelector('#toast').textContent),
      'told while the friend still races',
    );
    await z.look('i-racing');
    await z.evaluate(() => pd.ui.go('rivals'));
    await seen(
      z,
      () => /Racing now/.test(document.querySelector('#rivals .rival').textContent),
      'the list says so too',
      9000,
    );
    await z.look('i-list');
    await z.evaluate(() => pd.ui.go('album'));
    await a.win();
    await a.until('end');
    await seen(
      z,
      () =>
        /Moon Glove raced you/.test(document.querySelector('#panel').textContent) &&
        !document.querySelector('#sheet').hidden,
      'then the invite comes, on any page',
    );
    await nap(500);
    await z.look('i-invite');
    await z.tap('#panel [data-a=n]');
    await z.reload();
    await z.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
    await nap(4000);
    ok('it asks once', !(await z.isVisible('#panel .runask')));
    ok('but it still waits', /left you a race/.test(await z.textContent('.p-friends')));
    await z.evaluate(() => pd.ui.go('album'));
    await nap(60000);
    await a.evaluate(() => {
      dispatchEvent(new Event('pointerdown'));
      pd.ui.go('rivals');
    });
    await seen(
      a,
      () => /Tuna Bell/.test(document.querySelector('#rivals .up:not(.bot)')?.textContent || ''),
      'awake after a minute with the cards',
      9000,
    );
    await nap(500);
    await a.tap('#rivals .up:not(.bot)');
    await a.until('versus');
    await nap(600);
    await a.press('Race');
    await a.waitForSelector('#versus.asking');
    await seen(
      z,
      () => document.querySelector('#panel .duelask') && !document.querySelector('#sheet').hidden,
      'and the live invite reaches them there',
    );
    await z.tap('#panel [data-a=y]');
    await Promise.all([a.go(1), z.go(1)]);
    ok('both race', true);
    await z.done('friend');
    await a.done('runner');
    const C = await player('k@example.com', 'Moon Bell'),
      F = await player('q@example.com', 'Tuna Glove');
    await C.board({ do: 'ask', name: F.name });
    await F.board({ do: 'answer', name: C.name, yes: true });
    const c = await phone(inside(C), { P: C });
    await c.evaluate(() => pd.ui.go('rivals'));
    await c.waitForSelector('#rivals .off', { timeout: 9000 });
    await nap(600);
    await c.tap('#rivals .off');
    await c.until('versus');
    await nap(400);
    const f = await phone(inside(F), { P: F });
    await seen(
      c,
      () => /Same board for both/.test(document.querySelector('#versus .slab').textContent),
      'woken up in front of Ready?: raced live',
      9000,
    );
    await c.press('Race');
    await c.waitForSelector('#versus.asking');
    await seen(f, () => document.querySelector('#panel .duelask'), 'and asked');
    await c.done('early');
    await f.done('woken');
    const W = await player('w@example.com', 'Moon Sock'),
      w = await phone(inside(W), { P: W });
    let tries = 0;
    await w.route('**/api/board**', r => {
      const q = r.request().postDataJSON() || {};
      if (q.do === 'runtold') {
        tries++;
        return r.fulfill({ status: 503, json: { error: 'Later' } });
      }
      return q.do === 'rivals'
        ? r.fulfill({
            json: {
              ok: true,
              calm: false,
              on: null,
              ask: null,
              friends: [{ id: 'f1', name: 'Tuna Sock', awake: false, won: 0, lost: 0 }],
              news: [{ race: 'run1', id: 'f1', name: 'Tuna Sock', me: 9000, them: null, won: 'me' }],
            },
          })
        : r.continue();
    });
    await w.evaluate(() => pd.ui.go('rivals'));
    await nap(9000);
    ok('news that can’t be told is tried again calmly', tries > 0 && tries < 6, tries);
    await w.done('no answer');
  },
  async missed() {
    // asked in the middle of a daily: the one who asked can race first, the other one hears of it later, and a third sees who is in a race
    const A = await player('r@example.com', 'Moon Scarf'),
      B = await player('s@example.com', 'Tuna Cup'),
      C = await player('t@example.com', 'Snow Paw');
    for (const [one, other] of [
      [A, B],
      [A, C],
      [B, C],
    ]) {
      await one.board({ do: 'ask', name: other.name });
      await other.board({ do: 'answer', name: one.name, yes: true });
    }
    const a = await phone({ ...inside(A, 2), duel: { n: 6, tier: 2 } }, { P: A }),
      z = await phone(inside(B, 2), { P: B });
    await nap(1500);
    await z.evaluate(() => pd.E.playDaily());
    await z.until('play');
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .up:not(.bot)', { timeout: 9000 });
    await nap(500);
    await a.press('Tuna Cup');
    await a.until('versus');
    await nap(400);
    await a.press('Race');
    await a.waitForSelector('#versus.asking');
    await stand.sql("update races set at = at - interval '44 seconds' where state = 'asked'");
    await a.waitForSelector('#versus.ready', { timeout: 9000 });
    await nap(500);
    await a.look('m-no-answer');
    const note = () => a.textContent('#versus .slab');
    ok('no answer: race now, their turn later', /didn’t answer\. Race now, their turn comes later/.test(await note()));
    await nap(6000);
    ok('and it stays like that while they are awake', /didn’t answer/.test(await note()), await note());
    await z.evaluate(() => {
      pd.E.quit();
      pd.ui.home(5);
      pd.ui.go('rivals');
    });
    const rowOf = (p, name) => p.locator('#rivals .line', { hasText: name });
    await rowOf(z, 'Wanted to race you')
      .waitFor({ timeout: 9000 })
      .catch(() => {});
    await nap(400);
    await z.look('m-wanted');
    ok(
      'the other one learns of it',
      /Wanted to race you/.test(await rowOf(z, 'Moon Scarf').textContent()) &&
        (await rowOf(z, 'Moon Scarf').locator('.tag').count()) === 1,
      await rowOf(z, 'Moon Scarf').textContent(),
    );
    await a.press('Race');
    await a.go(1);
    const c = await phone(inside(C, 2), { P: C });
    await c.evaluate(() => pd.ui.go('rivals'));
    await rowOf(c, 'In a race right now')
      .waitFor({ timeout: 9000 })
      .catch(() => {});
    await nap(400);
    await c.look('m-busy');
    ok(
      'a third one sees that they are in a race, without a button',
      /In a race right now/.test(await rowOf(c, 'Moon Scarf').textContent()) &&
        (await rowOf(c, 'Moon Scarf').locator('.tag').count()) === 0,
      await rowOf(c, 'Moon Scarf').textContent(),
    );
    ok('and home names somebody who is free', (await c.evaluate(() => pd.people.awake)) === 'Tuna Cup');
    await a.win();
    await a.until('end');
    ok('the run waits for them', /Run saved/.test(await a.textContent('#end')));
    await a.done('asker');
    await z.done('in the daily');
    await c.done('third');
  },
  async words() {
    // rare words, on a few sizes. The server is played here
    const { generate } = await import(paths.file('generator')),
      q = generate({ n: 10, tier: 2, seed: 'words', tries: 300 }),
      P = await player('u@example.com', 'Mina');
    for (const [w, h, large] of SIZES.filter(([w]) => [320, 390, 844, 1280, 430].includes(w))) {
      const zoe = { id: 'a', name: 'Captain Whiskers', awake: true, won: 1, lost: 1, wear: 'pirate' },
        pim = { id: 'b', name: 'Pim', awake: false, won: 0, lost: 0, mine: 2e8 },
        run = { race: 'run2', n: 10, tier: 4, left: 2e8 };
      let friends = [
          zoe,
          { ...pim, wanted: 1000, mine: undefined },
          { id: 'c', name: 'Tuna', busy: true, won: 0, lost: 0 },
        ],
        answer = {},
        gone = false;
      const view = more => ({
        ok: true,
        race: 'r1',
        state: 'done',
        why: '',
        mine: true,
        them: zoe,
        n: 10,
        tier: 4,
        round: 1,
        wins: [0, 0],
        won: null,
        log: [],
        ...more,
      });
      const p = await phone(
          { ...base, ...inside(P, 3), set: { large: !!large }, duel: { n: 10, tier: 4 } },
          {
            P,
            viewport: { width: w, height: h },
            api: d => {
              if (d.do === 'rivals') return { ok: true, calm: false, on: null, ask: null, friends, news: [] };
              if (/^(race|raceask|runtake)$/.test(d.do)) return view(answer);
              if (d.do === 'raceleave') return { ok: true };
            },
          },
        ),
        at = `words-${w}x${h}${large ? '-large' : ''}`,
        fits = fitting(p, at),
        has = async (what, words, where) => {
          const text = await p.textContent(where);
          ok(`${at} ${what}`, words.test(text), text);
        },
        list = async () => {
          await p.evaluate(() => {
            pd.ui.home(5);
            pd.ui.go('rivals');
          });
          await p.until('rivals');
          await nap(1200);
        },
        race = async more => {
          answer = more;
          await list();
          await p.evaluate(() => document.querySelector('#rivals [data-id=a]').click());
          await p.until('versus');
          await nap(500);
          await p.evaluate(() => document.querySelector('#versus .acts .go').click());
        };
      await list();
      await fits('list');
      await has('a tie', /1 win each/, '#rivals [data-id=a]');
      if (h > 800) {
        await has('wanted', /Wanted to race you/, '#rivals [data-id=b]');
        await has('busy', /In a race right now/, '#rivals [data-id=c]');
      }
      await race({ state: 'no', why: 'late' });
      await p.waitForFunction(() => /didn’t answer/.test(document.querySelector('#versus .slab').textContent));
      await fits('no-answer');
      await race({ won: 'me', why: 'left' });
      await p.until('end');
      await fits('left');
      await has('no treats', /No treats for an unfinished race/, '#end');
      await race({ won: 'me', wins: [2, 0], log: [{ me: 42000, them: null, won: 'me' }] });
      await p.until('end');
      await fits('won');
      await has('the score after a live race', /You lead 2 to 1/, '#end');
      await race({ won: 'them', wins: [0, 2], log: [{ me: null, them: 42000, won: 'them' }] });
      await p.until('end');
      await fits('lost');
      await has('and when it was lost', /They lead 2 to 1.*They win/, '#end');
      zoe.theirs = run;
      await race({ solo: 'turn', won: 'them', log: [{ me: null, them: 42000, won: 'them' }] });
      await p.until('end');
      await fits('turn-lost');
      await has('none found yet', /They win.*You had not found one yet\./, '#end');
      delete zoe.theirs;
      await p.route('**/api/board**', r => (gone ? r.abort() : r.fallback()));
      await race({ state: 'on', left: -500, r: q.r, have: 0, trail: [], found: 0, stuck: false, away: 0, says: null });
      await p.go(1);
      gone = true;
      await nap(5500);
      await fits('cut-off');
      await has('time left', /Your connection is gone\. \d+ s to get back\./, '#word');
      await p.evaluate(() => (pd.ui.cur.id === 'play' ? document.querySelector('#pause').click() : 0));
      await nap(16000);
      await has('then no more', /Too long without a connection\./, '#word');
      gone = false;
      await p.evaluate(() => document.querySelector('#panel [data-a=y]').click());
      await race({ state: 'on', left: 3900, have: 0, trail: [], found: 0, stuck: false, away: 0, says: null });
      await p.waitForSelector('#versus.versus');
      gone = true;
      await nap(7000);
      await fits('cut-off-early');
      await has(
        'time left before the board is there',
        /Your connection is gone\. \d+ s to get back\./,
        '#versus .slab',
      );
      answer = { won: 'them', why: 'away' };
      gone = false;
      await p.until('end');
      await has('and then why it is over', /Your connection was gone too long\./, '#end');
      friends = [pim];
      await list();
      await fits('all-wait');
      await has('nobody can be raced', /Your run is in\. Now it’s their turn\./, '#rivals .slab');
      await p.done(at);
    }
  },
  async naps() {
    // the pages of a race with somebody who is asleep, on all sizes. The server is played here
    const { generate } = await import(paths.file('generator')),
      { answerColumn: colOf } = await import(paths.file('logic')),
      q = generate({ n: 10, tier: 2, seed: 'naps', tries: 300 }),
      S = [...Array(10).keys()].map(y => y * 10 + colOf(String(q.s), y)),
      DAY = 864e5,
      P = await player('o@example.com', 'Mia'),
      F = await player('p@example.com', 'Tuna Scarf');
    await P.board({ do: 'ask', name: F.name });
    await F.board({ do: 'answer', name: P.name, yes: true });
    await Promise.all(
      SIZES.map(async ([w, h, large]) => {
        let start = 0,
          turn = false,
          trail = [],
          news = [{ race: 'run1', id: 'c', name: 'Pim', me: 48000, them: null, won: 'me' }];
        const zoe = { id: 'a', name: 'Captain Whiskers', awake: false, won: 1, lost: 2, wear: 'pirate' },
          all = [
            zoe,
            {
              id: 'b',
              name: 'Tuna Tornado',
              awake: false,
              won: 0,
              lost: 0,
              theirs: { race: 'run2', n: 10, tier: 4, left: 3 * DAY },
            },
            { id: 'c', name: 'Pim', awake: false, won: 3, lost: 1 },
            { id: 'd', name: 'Moon', awake: false, won: 0, lost: 0, mine: 2 * DAY },
          ];
        const view = () => {
          const t = Date.now() - start,
            hits = trail.filter(m => m[2]).length,
            done = hits === 10;
          return {
            ok: true,
            race: turn ? 'run2' : 'run3',
            solo: turn ? 'turn' : 'run',
            state: done ? 'done' : 'on',
            why: '',
            mine: !turn,
            them: turn ? all[1] : zoe,
            n: 10,
            tier: 4,
            round: 1,
            wins: [+(done && turn), 0],
            won: done && turn ? 'me' : null,
            log: done ? [{ me: trail.at(-1)[0], them: turn ? 125000 : null, won: turn ? 'me' : null }] : [],
            ...(!done && {
              left: -t,
              r: q.r,
              have: trail.length,
              trail,
              found: turn ? 3 : 0,
              stuck: false,
              away: 0,
              says: null,
            }),
          };
        };
        const p = await phone(
          { ...base, ...inside(P, 4), set: { large: !!large }, duel: { n: 10, tier: 4 } },
          {
            P,
            viewport: { width: w, height: h },
            api: d => {
              if (d.do === 'rivals') return { ok: true, calm: false, on: null, ask: null, friends: all, news };
              if (d.do === 'runtold') {
                news = [];
                return { ok: true, new: true };
              }
              if (d.do === 'runleave' || d.do === 'runtake') {
                turn = d.do === 'runtake';
                trail = [];
                start = Date.now() + 4500;
                return view();
              }
              if (d.do === 'race') {
                for (const m of (d.moves || []).slice(trail.length - (d.from ?? 0)))
                  trail.push([m[0], m[1], S.includes(m[1])]);
                return view();
              }
              if (d.do === 'raceleave') return { ok: true };
            },
          },
        );
        const at = `nap-${w}x${h}${large ? '-large' : ''}`,
          fits = fitting(p, at),
          tap = q => p.evaluate(q => document.querySelector(q).click(), q);
        await p.evaluate(() => pd.ui.home(5));
        await p
          .waitForFunction(
            () => /couldn’t beat your 0:48/.test(document.querySelector('.p-friends').textContent),
            null,
            { timeout: 26000 },
          )
          .catch(() => ok(`${at} news at home`, false));
        await nap(500);
        await p.look(`${at}-home`);
        ok(
          `${at} home fits`,
          await p.evaluate(() => {
            const e = document.querySelector('.p-friends .slab i'),
              r = e.getBoundingClientRect(),
              t = document.querySelector('#index').getBoundingClientRect();
            return r.right <= innerWidth && (r.bottom <= t.top + 1 || r.right <= t.left + 1 || r.left >= t.right - 1);
          }),
        );
        await p.evaluate(() => pd.ui.go('rivals'));
        await p.until('rivals');
        await p
          .waitForFunction(() => /won\. \+5/.test(document.querySelector('#rivals').textContent), null, {
            timeout: 9000,
          })
          .catch(() => ok(`${at} told`, false));
        await fits('rivals');
        await tap('#rivals [role=tab]:nth-child(2)');
        await fits('rivals-open');
        ok(`${at} a waiting run can't be raced`, !(await p.locator('#rivals [data-id=d] .tag').count()));
        await tap('#rivals [data-id=a]');
        await p.until('versus');
        await fits('ready');
        await tap('#versus .acts .go');
        await p.waitForSelector('#versus.versus');
        await nap(900);
        await fits('count');
        await p.go(1);
        await p.keyboard.press('Tab');
        for (const i of S.slice(0, 9)) await p.evaluate(i => pd.E.guess(i), i);
        await fits('run');
        await p.evaluate(() => document.querySelector('#pause').click());
        await nap(300);
        await fits('leave', '#panel');
        await tap('#panel [data-a=n]');
        await p.evaluate(i => pd.E.guess(i), S[9]);
        await p.until('end');
        await nap(600);
        await fits('saved');
        ok(`${at} then the one who waits`, /Race Tuna/.test(await p.textContent('#end .acts, #end')));
        await tap('#end .acts .go');
        await p.until('versus');
        await fits('turn');
        await tap('#versus .acts .go');
        await p.go(1);
        for (const i of S.slice(0, 5)) await p.evaluate(i => pd.E.guess(i), i);
        await fits('turn-race');
        for (const i of S.slice(5)) await p.evaluate(i => pd.E.guess(i), i);
        await p.until('end');
        await nap(1600);
        await fits('win');
        await tap('#end .acts .go');
        await p.until('versus');
        await p.done(at);
      }),
    );
  },
  async sizes() {
    await Promise.all(
      SIZES.map(async ([w, h, large]) => {
        const p = await phone({ ...base, set: { large: !!large } }, { viewport: { width: w, height: h } }),
          at = `${w}x${h}${large ? '-large' : ''}`,
          fits = fitting(p, at);
        await p.evaluate(() => pd.ui.go('rivals'));
        await p.until('rivals');
        await fits('rivals');
        await p.evaluate(() => document.querySelector('[data-id=p-zoomy]').click());
        await p.until('versus');
        await fits('ready');
        await p.evaluate(() => {
          pd.E.S.duel.n = 10;
          pd.E.S.duel.tier = 4;
          document.querySelector('#versus .pickb').click();
        });
        await nap(400);
        await fits('board', '#panel');
        await p.evaluate(() => {
          document.querySelector('#panel [data-t="2"]').click();
          document.querySelector('#panel [data-a=ok]').click();
        });
        await fits('ready10');
        await p.evaluate(() => document.querySelector('#versus .acts .go').click());
        await p.waitForSelector('#versus.asking');
        await fits('asking');
        await p.waitForSelector('#versus.versus');
        await nap(1200);
        await fits('versus');
        await p.go(1);
        await p.win(4).catch(() => {});
        await p.evaluate(() => document.querySelector('[data-say=meow]').click());
        await fits('race');
        await p.until('round', 60000);
        await fits('round');
        await p.done(at);
      }),
    );
  },
};
(async () => {
  stand = await startStand(process.argv[2]);
  b = await launch();
  await runParts(PARTS, { stopped });
  await b.close();
  stand.stop();
  end();
})();
