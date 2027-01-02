// The ways around the game: X and Back lead to the page somebody came from, the calendar and the levels say what is still to do,
// a missed day is played from wherever it is named, and the first daily, How to play, Treats, News and the Menu lead on.
// node tests/browser/ways.cjs     SHOTS=folder keeps pictures.
const paths = require('../paths.cjs'),
  { guest } = require('../lib/guest.cjs'),
  { withNappingServer } = require('../lib/phone.cjs'),
  { picture } = require('../lib/pictures.cjs'),
  { threeStars } = require('../lib/saves.cjs'),
  { ok, run } = guest('ways');

/** A day, n days from today, as the game writes it down. */
const day = n => {
  const date = new Date();
  date.setDate(date.getDate() + n);
  return date.toLocaleDateString('sv');
};
const daysBack = (from, to) =>
  Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [day(-from - i), { ms: 90000, stars: 3 }]));
/** A board of n by n with three squares marked. */
const begun = (id, n) => ({ id, st: '012'.padEnd(n * n, '0'), ms: 5000, treats: 3, hints: 0, finds: 0 });
const MISSED = { lvl: 30, stars: threeStars(30), daily: daysBack(2, 9) };

const cur = page => page.evaluate(() => pd.ui.cur.id);
const isAt = (page, id) =>
  page
    .waitForFunction(id => pd.ui.cur.id === id, id, { timeout: 8000 })
    .then(() => page.waitForTimeout(350))
    .then(() => true)
    .catch(() => false);
const go = async (page, ...way) => {
  await page.evaluate(way => void pd.ui.go(...way), way);
  await isAt(page, way[0]);
};
/** Two ways to leave a page. The phone's own Back does what Escape does, see game/start/back-button.js. */
const LEAVE = {
  corner: page => page.evaluate(() => document.querySelector(`#${pd.ui.cur.id} > .corner`).click()),
  Escape: page => page.keyboard.press('Escape'),
};
const shot = (page, name) => picture(page, name);

/** Opens the pages one after the other and leaves them again: the pages that were there on the way back. */
async function wayBack(page, pages, leave) {
  await page.evaluate(() => pd.ui.home(0));
  for (const way of pages) await go(page, ...way);
  const seen = [];
  for (let i = 0; i < pages.length + 2 && (await cur(page)) !== 'home'; i++) {
    await leave(page);
    await page.waitForTimeout(450);
    seen.push(await cur(page));
  }
  return seen.join(' ');
}

run(async (open, url) => {
  /* ---------- X and Back ---------- */
  const ROADS = {
    'settings and hidden players': [['settings'], ['hidden']],
    'the calendar and the leaderboard': [['month'], ['table', 'day']],
    'your page, your month and the calendar': [['who'], ['paws'], ['month', day(-40).slice(0, 7)]],
    'your page and the album': [['who'], ['album']],
    'your page and her outfits': [['who'], ['wardrobe']],
    'news and the levels': [['news'], ['levels']],
    'treats, packs and stars': [['treats'], ['stars'], ['packs']],
  };
  let p = await open({ ...MISSED, seen: '99.0.0' });
  const { POSTER } = await import(paths.file('places')),
    posters = await p.$$eval('#pager .poster', all => all.map(e => /\bp-(\w+)/.exec(e.className)[1]));
  ok(
    'the numbers of the posters are their places',
    Object.keys(POSTER).every((id, i) => POSTER[id] === i && posters[i] === id),
    posters,
  );
  for (const [name, pages] of Object.entries(ROADS))
    for (const [by, leave] of Object.entries(LEAVE)) {
      const expected = [
          ...pages
            .slice(0, -1)
            .map(([id]) => id)
            .reverse(),
          'home',
        ].join(' '),
        seen = await wayBack(p, pages, leave);
      ok(`${by} goes back: ${name}`, seen === expected, { seen, expected });
    }
  const circle = await wayBack(p, [['treats'], ['stars'], ['treats'], ['stars']], LEAVE.corner);
  ok('two pages that lead to each other are no circle', circle === 'treats home', circle);

  const old = day(-70).slice(0, 7);
  await go(p, 'month', old);
  await p.click('#month [data-go="-1"]');
  await p.waitForTimeout(300);
  const title = await p.textContent('#month .slab b');
  await go(p, 'levels');
  await LEAVE.corner(p);
  await isAt(p, 'month');
  ok('back in the calendar at the month that was turned to', (await p.textContent('#month .slab b')) === title, title);

  /* ---------- what was chosen on a page, and the forms and presents in between ---------- */
  const openTab = () => p.evaluate(() => pd.ui.cur.querySelector('[role=tab][aria-selected=true]').textContent);
  p = await open({ ...MISSED, seen: '99.0.0' }, { pre: page => withNappingServer(page, url) });
  await go(p, 'settings', undefined, 1);
  await p.click('#settings [role=tab]:nth-child(4)');
  await p.waitForTimeout(400);
  await p.click('#settings [data-k=privacy]');
  await isAt(p, 'privacy');
  await LEAVE.corner(p);
  await isAt(p, 'settings');
  ok(
    'back in Settings at the tab that was left, not the one it opened with',
    (await openTab()) === 'Help',
    await openTab(),
  );
  await p.click('#settings [data-k=join]');
  ok('Settings lead to signing up', await p.waitForFunction(() => /^(age|email)$/.test(pd.ui.cur.id)).then(Boolean));
  await p.waitForTimeout(400);
  await LEAVE.corner(p);
  ok('and who changes their mind is back in Settings', await isAt(p, 'settings'), await cur(p));
  await p.evaluate(() => pd.ui.home(0));
  await go(p, 'news');
  await go(p, 'guard');
  await p.click('#guard .acts button:nth-child(2)');
  ok('Not now goes back to the News', await isAt(p, 'news'), await cur(p));
  await p.evaluate(() => {
    Object.assign(pd.E.S.packs, { log: '', free: 2 });
    pd.E.emit('adopt');
  });
  await go(p, 'news');
  await go(p, 'gift');
  await LEAVE.corner(p);
  ok('and so does the X of the free packs', await isAt(p, 'news'), await cur(p));
  await p.evaluate(() => pd.ui.home(0));
  await go(p, 'table', 'day');
  const span = () => p.getAttribute('#table [data-span][aria-pressed=true]', 'data-span');
  await p.click('#table [data-span=best]');
  await go(p, 'month');
  await LEAVE.corner(p);
  await isAt(p, 'table');
  ok('back on the leaderboard at the list that was chosen', (await span()) === 'best', await span());
  ok('nothing broke on the way', !p.errs.length, p.errs);

  /* ---------- a missed day ---------- */
  await p.evaluate(() => pd.ui.home(0));
  await p.waitForTimeout(700);
  ok(
    'the keyboard stays on the poster in front',
    await p.$$eval(
      '.p-daily .mend button, .p-daily .twin button',
      all => all.length > 1 && all.every(e => e.tabIndex < 0),
    ),
  );
  await p.evaluate(() => pd.ui.home(1));
  await p.waitForTimeout(700);
  let words = await p.textContent('.p-daily .mend');
  ok(
    'the Daily poster says which day is missed',
    /^You missed .+\. Play it to get back to \d+ days in a row\./.test(words),
    words,
  );
  ok(
    'Play for today is the one lime button',
    (await p.$$eval('.p-daily .go', all => all.map(e => e.textContent).join())) === 'Play',
  );
  await shot(p, 'daily-mend');
  await p.click('.p-daily .mend button');
  await isAt(p, 'play');
  ok('its button opens that day', (await p.evaluate(() => pd.E.G.mode + pd.E.G.id)) === 'l' + day(-1));
  await p.evaluate(() => {
    pd.E.quit();
    pd.ui.home(1);
  });
  await p.waitForTimeout(700);
  await p.click('.p-daily .beside button');
  ok('Calendar stands beside Play', await isAt(p, 'month'));
  await shot(p, 'calendar-mend');
  words = await p.textContent('#month .mendit');
  await p.click('#month .mendit');
  await isAt(p, 'play');
  ok('the line in the calendar opens it, too', (await p.evaluate(() => pd.E.G.id)) === day(-1), words);
  await p.evaluate(() => pd.E.quit());
  await go(p, 'paws', day(-1).slice(0, 7));
  await p.click(`#paws [data-day="${day(-1)}"]`);
  await isAt(p, 'play');
  ok('and so does the day on your own page', (await p.evaluate(() => pd.E.G.id)) === day(-1));
  ok('nothing broke', !p.errs.length, p.errs);

  p = await open({ ...MISSED, daily: { ...MISSED.daily, [day(0)]: { ms: 9e4, stars: 3 } } });
  await p.evaluate(() => pd.ui.home(1));
  await p.waitForTimeout(700);
  ok(
    'with today’s done the missed day is the lime one',
    /^Play \w+ \d+$/.test(await p.$$eval('.p-daily .go', all => all.map(e => e.textContent).join())),
  );

  /* ---------- an old puzzle, and what is half done ---------- */
  const oldDay = day(-70);
  p = await open({
    lvl: 30,
    stars: { ...threeStars(30), 3: 2, 20: 1 },
    cur: { ['l' + oldDay]: begun(oldDay, 9), r3: begun(3, 6), d: begun(day(0), 9) },
  });
  await go(p, 'month');
  ok('today’s is marked half done', /half done/.test(await p.getAttribute('#month .t', 'aria-label')));
  await p.evaluate(d => pd.E.playLate(d), oldDay);
  await isAt(p, 'play');
  await p.evaluate(() => {
    pd.E.quit();
    pd.ui.home(1);
  });
  await go(p, 'month');
  ok(
    'after an old puzzle the calendar opens on its month',
    !!(await p.$(`#month [data-day="${oldDay}"]`)),
    await p.textContent('#month .slab b'),
  );
  await p.evaluate(() => pd.ui.home(1));
  await go(p, 'month');
  ok('and the next time on this one', !!(await p.$('#month .t')));
  await go(p, 'levels');
  ok(
    'a level that was begun again is marked',
    (await p.$$eval('#levels .half', all => all.map(e => e.dataset.n).join())) === '3',
  );
  const left = '#levels [data-left]';
  ok(
    'the levels say how many aren’t perfect',
    (await p.textContent(left)) === 'Not perfect: 2',
    await p.textContent(left),
  );
  const jumps = [];
  for (let i = 0; i < 3; i++) {
    await p.click(left);
    await p.waitForTimeout(350);
    jumps.push(await p.getAttribute('#levels .here', 'data-n'));
  }
  ok('the button goes from one to the next, and round', jumps.join() === '3,20,3', jumps);
  await shot(p, 'levels-left');
  for (const large of [false, true]) {
    const wide = await open(
      { lvl: 12345, stars: Object.fromEntries(Array.from({ length: 1234 }, (_, i) => [i, 2])), set: { large } },
      { viewport: { width: 740, height: 360 } },
    );
    await go(wide, 'levels');
    const [edge, find] = await wide.evaluate(() =>
      ['.lv-top', '[data-find]'].map(part => document.querySelector(`#levels ${part}`).getBoundingClientRect().right),
    );
    ok(`Find is not cut off on a phone on its side${large ? ', with bigger text' : ''}`, find <= edge, { edge, find });
    await wide.context().close();
  }
  p = await open({ lvl: 30, stars: threeStars(30) });
  await go(p, 'levels');
  ok(
    'all perfect: no such button',
    !(await p.$(left)) && (await p.textContent('#levels [data-find]')) === 'Find a level',
  );

  /* ---------- the Menu and How to play ---------- */
  await p.evaluate(() => pd.ui.home(0));
  await p.waitForTimeout(500);
  await p.click('#more');
  await p.waitForSelector('[data-a=tell]');
  ok('the Menu can share the game', (await p.textContent('[data-a=tell]')) === 'Share the game');
  for (const width of [320, 360])
    for (const large of [false, true]) {
      await p.setViewportSize({ width, height: 640 });
      await p.evaluate(large => {
        pd.E.S.set.large = large;
        pd.ui.text();
      }, large);
      await p.waitForTimeout(200);
      const over = await p.$$eval('.quiets .btn', all =>
        all
          .filter(e => e.firstElementChild.getBoundingClientRect().width > e.clientWidth - 4)
          .map(e => [e.textContent, e.firstElementChild.getBoundingClientRect().width, e.clientWidth]),
      );
      ok(`its words stay in their buttons at ${width} px${large ? ', bigger text' : ''}`, !over.length, over);
    }
  await p.evaluate(() => {
    pd.E.S.set.large = false;
    pd.ui.text();
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('[data-a=how]');
  await p.waitForSelector('#panel [role=tab]');
  await p.click('#panel [role=tab]:nth-child(2)');
  words = await p.textContent('#panel .howto');
  ok('How to play helps who is stuck', /only one color left/.test(words) && /No lives left/.test(words), words);
  const fits = await p.evaluate(() => {
    const panel = document.querySelector('#panel');
    return panel.scrollHeight - panel.clientHeight;
  });
  ok('on one screen', fits <= 1, fits);
  await shot(p, 'how-stuck');
  await p.click('#panel [data-a=ok]');
  ok('and Got it goes back to the Menu', await p.waitForSelector('.menu').then(Boolean));
  const keyed = await open({ lvl: 30 }, { hasTouch: false, viewport: { width: 1280, height: 800 } }),
    // a browser without a screen may say that there is no mouse
    hasMouse = await keyed.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  await keyed.click('#more');
  await keyed.click('[data-a=how]');
  await keyed.click('#panel [role=tab]:nth-child(2)');
  ok(
    'the keys are told where there is a keyboard',
    /keyboard/.test(await keyed.textContent('.howto')) === hasMouse,
    hasMouse,
  );

  /* ---------- Treats ---------- */
  const EARN = ['play', 'month', 'play', 'levels', 'home', 'packs', 'packs'];
  p = await open({ lvl: 30 });
  await p.evaluate(() => {
    Object.assign(pd.E.S.packs, { log: '', free: 2 });
    pd.E.emit('adopt');
  });
  for (const [i, target] of EARN.entries()) {
    await p.evaluate(() => {
      if (pd.E.G) pd.E.quit();
      pd.ui.home(0);
    });
    await go(p, 'treats');
    const row = p.locator('#treats .pay').nth(i),
      name = await row.locator('span').first().textContent();
    await row.click();
    ok(`a way to earn leads there: ${name}`, await isAt(p, target), await cur(p));
  }
  await go(p, 'treats');
  words = await p.textContent('#treats .slab i');
  ok('free packs count in the words', /free packs? (is|are) waiting/.test(words), words);
  ok('nothing broke there', !p.errs.length, p.errs);

  /* ---------- News ---------- */
  p = await open({ lvl: 30, seen: '2.20.0' });
  const unread = () => p.evaluate(async () => (await pd.ui.lazy('news')).unread().length),
    dot = () => p.evaluate(() => document.querySelector('#more').classList.contains('dot'));
  await p.evaluate(() => pd.ui.home(0));
  const all = await unread();
  await go(p, 'news');
  await p.waitForTimeout(300);
  words = await p.textContent('#news .slab i');
  ok('News says which one of the new ones is open', words === `1 of ${all} new.`, words);
  ok('only that one counts as read', all > 1 && (await unread()) === all - 1 && (await dot()), [all, await unread()]);
  await shot(p, 'news');
  for (let i = 1; i < all; i++) {
    await p.click('#news .acts button:last-child');
    await p.waitForTimeout(450);
  }
  ok('the dot goes with the last', (await unread()) === 0 && !(await dot()), await unread());
  const save = await p.sv();
  ok('then all of it is read', !save.news.length && save.seen !== '2.20.0', [save.news, save.seen]);

  /* ---------- the first daily ---------- */
  p = await open({ intro: true, lvl: 5, stars: threeStars(5) });
  await p.evaluate(() => pd.E.playDaily());
  await isAt(p, 'play');
  words = await p.textContent('#msg').catch(() => p.evaluate(() => document.querySelector('#play').innerText));
  ok('the first daily explains its clock', /New: .*clock/.test(words), words);
  ok('and keeps the question mark', await p.isVisible('#ask'));
  await shot(p, 'first-daily');
  p = await open({ intro: true, lvl: 6, stars: threeStars(6), daily: daysBack(1, 1) });
  await p.evaluate(() => pd.E.playDaily());
  await isAt(p, 'play');
  ok(
    'the second one doesn’t',
    !(await p.isVisible('#ask')) &&
      !/New: .*clock/.test(await p.evaluate(() => document.querySelector('#play').innerText)),
  );
});
