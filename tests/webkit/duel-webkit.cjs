// 1v1 in WebKit, the engine Safari uses: practice on several sizes, and a race against somebody in Chrome with the real server. Needs Ubuntu's webkit2gtk-driver and xvfb.
// OUT=/tmp/v node site/build.mjs && xvfb-run -a -s "-screen 0 1500x1200x24" node tests/webkit/duel-webkit.cjs /tmp/v     ONLY=friends skips the sizes. SHOTS=folder keeps pictures
const { launch } = require('../lib/browser.cjs'),
  { SPOTS, framedPhone, bareCopy } = require('../lib/framed-phone.cjs'),
  { openBuilt } = require('../lib/phone.cjs'),
  { signUp, signedIn, befriend } = require('../lib/players.cjs'),
  { report } = require('../lib/report.cjs'),
  { playing } = require('../lib/saves.cjs'),
  { startStand } = require('../lib/stand.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { startWebKit } = require('../lib/webkit.cjs'),
  { ok, stopped, end } = report('duel-webkit');
const base = playing();
/** What has to fit on a screen. */
const WORDS = 'button,.slab b,.slab i,#word,.says,#score,.rec,.tag,.lane b,small';
(async () => {
  const stand = await startStand(bareCopy(process.argv[2])),
    webkit = await startWebKit({ width: 1450, height: 1150 }),
    { js, until, on, open, press, put, look } = framedPhone(webkit, stand.url),
    pic = webkit.picture;
  let b;
  const race = k => until(`pd.E.G?.mode === 'v' && pd.E.G.id === ${k} && !pd.E.G.won`).then(() => nap(500));
  const win = async (k = 0) => {
    for (const i of (await js(SPOTS)).slice(k)) await put(i);
  };
  const fits = async t => {
    await nap(500);
    await pic(t);
    const bad = await look(WORDS);
    ok(`${t} fits`, !bad.length, bad);
  };
  try {
    for (const [w, h] of process.env.ONLY === 'friends'
      ? []
      : [
          [390, 760],
          [320, 568],
          [844, 390],
          [768, 1000],
          [1280, 800],
        ]) {
      const t = `wk-${w}x${h}`;
      await open(w, h, { ...base, duel: { n: 6, tier: 0 } });
      await js(`pd.ui.go('rivals'); 0`);
      await on('rivals');
      await nap(900);
      await fits(t + '-rivals');
      await press('[data-id=p-sleepy]');
      await on('versus');
      await fits(t + '-ready');
      await press('#versus .acts button:nth-child(2)');
      await nap(900);
      ok(`${t} surprise`, await js(`!!document.querySelector('#versus .pickb b').textContent.match(/^\\d+ by/)`));
      await press('#versus .pickb');
      await fits(t + '-board');
      await js(
        `pd.E.S.duel.n = 6; document.querySelector('#panel [data-t="2"]').click(); document.querySelector('#panel [data-a=ok]').click(); 0`,
      );
      await nap(300);
      await press('#versus .acts .go');
      await until(`!!document.querySelector('#versus.versus')`);
      await nap(700);
      await fits(t + '-versus');
      await race(1);
      const spots = await js(SPOTS),
        N = await js('pd.E.G.n'),
        wrong = [...Array(N * N).keys()].find(i => !spots.includes(i));
      await put(spots[0]);
      await put(wrong);
      ok(
        `${t} stuck after a wrong guess`,
        /Next time: 10 seconds/.test(await js(`document.querySelector('#word').textContent`)),
      );
      await fits(t + '-race');
      await nap(5200);
      await win(1);
      await on('round');
      await fits(t + '-round');
      await race(2);
      await win();
      await on('end');
      ok(`${t} won`, /You win/.test(await js(`document.querySelector('#end').textContent`)));
      await fits(t + '-end');
      ok(`${t} no errors`, !(await js('errs')).length, await js('errs'));
    }
    const player = (email, name) => signUp(stand, email, name),
      A = await player('a@example.com', 'Moon Whisker'),
      B = await player('b@example.com', 'Tuna Tornado'),
      Z = await player('z@example.com', 'Tuna Nap');
    await befriend(A, B);
    await befriend(Z, B);
    b = await launch();
    const a = await openBuilt(b, stand.url, {
      save: { ...signedIn(base, A), duel: { n: 6, tier: 0 } },
      player: A,
    });
    await webkit.goto(stand.url + 'data/levels.json');
    /* signs in by itself: the driver can't set this cookie */
    B.rev = await webkit.wait(
      `const post = b => fetch('/api/account', { method: 'POST', body: JSON.stringify({ email: args[0], over13: true, ...b }) }).then(r => r.json());
      await post({ do: 'code' });
      return (await post({ do: 'enter', otp: '123456' })).rev;`,
      B.email,
    );
    await open(390, 760, signedIn(base, B));
    await nap(1500);
    await a.evaluate(() => pd.ui.go('rivals'));
    await a.waitForSelector('#rivals .up:not(.bot)', { timeout: 9000 });
    await a.tap('#rivals .up:not(.bot)');
    await a.waitForFunction(() => pd.ui.cur.id === 'versus');
    await nap(400);
    await a.tap('#versus .acts .go');
    await until(`!!document.querySelector('#panel .duelask')`, 25000);
    await nap(500);
    await pic('wk-invite');
    await press('#panel [data-a=y]');
    const there = k =>
      a.waitForFunction(k => pd.E.G?.mode === 'v' && pd.E.G.id === k && !pd.E.G.won, k, { timeout: 20000 });
    await Promise.all([race(1), there(1)]);
    ok('Chrome and WebKit get the same board', (await js('pd.E.G.r')) === (await a.evaluate(() => pd.E.G.r)));
    await win(0);
    await a.waitForFunction(() => pd.ui.cur.id === 'round', null, { timeout: 9000 });
    await on('round');
    ok('the round is theirs', /yours/.test(await js(`document.querySelector('#round .slab').textContent`)));
    await Promise.all([race(2), there(2)]);
    await win(0);
    await on('end');
    await nap(900);
    await pic('wk-friend-end');
    ok(
      'WebKit wins against Chrome',
      /2–0/.test(await js(`document.querySelector('#end').textContent`)),
      await js(`document.querySelector('#end').textContent`),
    );
    ok('no errors in the race', !(await js('errs')).length, await js('errs'));
    // and a friend who is asleep: a run left in WebKit, raced later through the server alone
    await js(`pd.ui.go('rivals'); 0`);
    await until(`/Asleep[1-9]/.test(document.querySelector('#rivals .halves')?.textContent)`, 15000);
    await nap(600);
    await js(
      `document.querySelector('#rivals .off')||document.querySelector('#rivals [role=tab]:nth-child(2)').click(); 0`,
    );
    await nap(500);
    await js(
      `[...document.querySelectorAll('#rivals [data-id]')].find(e => /Tuna Nap/.test(e.textContent)).click(); 0`,
    );
    await on('versus');
    await fits('wk-nap-ready');
    ok(
      'WebKit: ready for one who sleeps',
      /asleep/.test(await js(`document.querySelector('#versus .slab').textContent`)),
    );
    await press('#versus .acts .go');
    await race(1);
    await put((await js(SPOTS))[0]);
    await fits('wk-nap-run');
    await win(1);
    await on('end');
    await nap(900);
    await fits('wk-nap-saved');
    ok('WebKit: the run is saved', /Run saved/.test(await js(`document.querySelector('#end').textContent`)));
    const left = (await Z.board({ do: 'rivals' })).friends[0].theirs;
    ok('and waits for them', left?.n === 8, left);
    await Z.board({ do: 'runtake', race: left.race });
    await Z.board({ do: 'raceleave', race: left.race });
    /* the page opens on the tab it was left on, and the news of a run is on the first */
    await js(`pd.ui.go('rivals'); document.querySelector('#rivals [role=tab]')?.click(); 0`);
    await until(`/won\\. \\+5 treats/.test(document.querySelector('#rivals').textContent)`, 15000).then(
      () => ok('WebKit: the win is told and paid', true),
      () => ok('WebKit: the win is told and paid', false),
    );
    await fits('wk-nap-told');
  } catch (e) {
    stopped('the test', e);
    await pic('wk-failed').catch(() => {});
  }
  await webkit.stop();
  await b?.close();
  stand.stop();
  end();
})();
