// Opens the game on a phone: a page with a save, its errors collected in page.errs. And what a hand does on the board.
const { boot } = require('./in-the-page.cjs'),
  { nap } = require('./wait.cjs');

/** The phone that is used unless a test is about sizes. */
const PHONE = { width: 390, height: 844 };

/** Lets a page believe in a server that answers every call with "napping". url: the address of the first page. */
const withNappingServer = async (page, url) => {
  await page.route('**/api/**', route => route.fulfill({ status: 503, json: {} }));
  await page.route(url, async route => {
    const answer = await route.fetch(),
      html = await answer.text();
    route.fulfill({
      response: answer,
      body: html.replace('<head>', '<head><meta name="pd-api" content="api/board">'),
    });
  });
};

/**
 * Opens the game as it is in the folder (serve.cjs), with E and ui on window.
 * save: the saved game as text, or undefined for somebody new. It is only put there when there is none, so a page can be loaded again.
 * settle: how long to wait before and after E and ui are taken. before: (page) => …, what has to happen before the page is opened.
 * context: options of Playwright's newContext, on top of a phone's.
 */
const openPhone = async (browser, url, { save, settle = [300, 0], before, napping, context = {} } = {}) => {
  const own = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true, ...context }),
    page = await own.newPage();
  page.errs = [];
  page.on('pageerror', error => page.errs.push(error.message));
  if (save)
    await page.addInitScript(text => {
      localStorage.pepperdoku1 ||= text;
    }, save);
  if (before) await before(page);
  if (napping) await withNappingServer(page, url);
  await page.goto(url);
  await nap(settle[0]);
  await page.evaluate(boot);
  await nap(settle[1]);
  return page;
};

/**
 * Opens the built game (stand.cjs), where window.pd is there by itself.
 * save: the saved game as an object. player: who is signed in (players.cjs). settle: how long the first screen takes to come in.
 */
const openBuilt = async (browser, url, { save, player, settle = 1500, before, context = {} } = {}) => {
  const own = await browser.newContext({
    viewport: PHONE,
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
    ...context,
  });
  if (player) await own.addCookies([player.cookie]);
  await own.addInitScript(text => {
    if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = text;
  }, JSON.stringify(save));
  const page = await own.newPage();
  page.errs = [];
  page.on('pageerror', error => page.errs.push(error.message));
  if (before) await before(page);
  await page.goto(url);
  await page.waitForFunction(() => window.pd && document.querySelector('#app.ready'));
  await nap(settle);
  page.until = (id, within = 12000) => page.waitForFunction(wanted => pd.ui.cur.id === wanted, id, { timeout: within });
  return page;
};

/** The button with these words on the screen or the sheet in front. inside: only within this part of a screen. */
const button = (page, words, inside = '') =>
  page
    .locator(`.scr:not([hidden]):not(.away) ${inside} button:visible, #panel button:visible`)
    .filter({ hasText: words })
    .last();

/** On the built game: the squares where Pepper naps, row after row. */
const spots = page => page.evaluate(() => [...pd.E.G.s].map((column, row) => row * pd.E.G.n + parseInt(column, 36)));

/** On the built game: the middle of a square. */
const middle = async (page, square) => {
  const n = await page.evaluate(() => pd.E.G.n),
    board = await page.locator('#cells').boundingBox();
  return [
    board.x + (((square % n) + 0.5) * board.width) / n,
    board.y + ((Math.floor(square / n) + 0.5) * board.height) / n,
  ];
};

/** On the built game: two quick taps on a square, which is a guess. */
const doubleTap = async (page, square) => {
  const [x, y] = await middle(page, square);
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
  await nap(60);
};

module.exports = { PHONE, withNappingServer, openPhone, openBuilt, button, spots, middle, doubleTap };
