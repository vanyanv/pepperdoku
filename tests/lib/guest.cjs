// The tests that open many pages with saves of their own, and press with the mouse: kit, shell and screens.
//   const { ok, run } = guest('kit');
//   run(async open => { const p = await open({ lvl: 24 }); … });
const { launch } = require('./browser.cjs'),
  { PHONE } = require('./phone.cjs'),
  { report } = require('./report.cjs'),
  { PAST_HELLO } = require('./saves.cjs'),
  { serve } = require('./serve.cjs');

/** What a page can do besides what Playwright gives it. */
const addHands = page => {
  /** The saved game as it is now. */
  page.sv = () =>
    page.evaluate(() => {
      dispatchEvent(new Event('pagehide'));
      return JSON.parse(localStorage.pepperdoku1);
    });
  /** The middle of a square on a board of n by n. */
  page.at = async (n, square) => {
    const board = await page.locator('#board').boundingBox(),
      frame = board.width * 0.032,
      side = (board.width - 2 * frame) / n;
    return [board.x + frame + ((square % n) + 0.5) * side, board.y + frame + (Math.floor(square / n) + 0.5) * side];
  };
  /** Two quick presses: a guess. */
  page.dbl = async (n, square) => {
    const [x, y] = await page.at(n, square);
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await page.waitForTimeout(60);
  };
  /** One press, and the time in which a second one would count as a double. */
  page.one = async (n, square) => {
    const [x, y] = await page.at(n, square);
    await page.mouse.click(x, y);
    await page.waitForTimeout(400);
  };
};

/** The checks of one file, and run(test), which opens the browser, hands the test `open`, and ends the program. head: see serve.cjs. */
const guest = (name, { head } = {}) => {
  const { ok, stopped, end } = report(name);
  const run = async test => {
    const web = await serve({ head }),
      browser = await launch();
    /**
     * A page with that save: an object, a text that is taken as it is, or nothing for somebody new.
     * mail: the save is used as it is, so letters and the question about the age may come. pre: (page) => …, before it opens. The rest goes to newContext.
     */
    const open = async (state, { mail, pre, ...options } = {}) => {
      const context = await browser.newContext({ viewport: PHONE, hasTouch: true, deviceScaleFactor: 1.5, ...options }),
        page = await context.newPage(),
        known = mail || (state !== undefined && typeof state !== 'object') ? state : { ...PAST_HELLO, ...state };
      page.errs = [];
      page.on('pageerror', error => page.errs.push(error.message));
      if (known !== undefined)
        await page.addInitScript(
          text => {
            if (sessionStorage.x) return;
            sessionStorage.x = 1;
            localStorage.setItem('pepperdoku1', text);
          },
          typeof known === 'string' ? known : JSON.stringify(known),
        );
      if (pre) await pre(page);
      await page.goto(web.url);
      await page.waitForTimeout(500);
      addHands(page);
      return page;
    };
    try {
      await test(open, web.url);
    } catch (error) {
      stopped(name, error);
    }
    await browser.close();
    web.close();
    end();
  };
  return { ok, run };
};

module.exports = { guest };
