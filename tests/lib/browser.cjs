// Starts Chrome. CHROME=file picks another one, GAME=folder another copy of the game, PLAYWRIGHT=folder another copy of Playwright.
// Every page gets window.MODULES, the addresses of the game's modules (tests/paths.cjs), so code in the page never needs a path:
//   await page.evaluate(async () => (await import(MODULES.ui)).home(0))
const fs = require('fs'),
  { packRules } = require('./pack-rules.cjs'),
  paths = require('../paths.cjs');
const INSTALLED = '/opt/node22/lib/node_modules/playwright',
  CHROME = '/usr/bin/google-chrome';

/** Playwright, wherever it is on this computer. */
const playwright = (() => {
  for (const place of [process.env.PLAYWRIGHT, 'playwright', INSTALLED].filter(Boolean))
    try {
      return require(place);
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  throw Error('Playwright is not installed: npm install -g playwright, or PLAYWRIGHT=its folder');
})();

/** Gives every page of this browser window.MODULES and window.packRules, see pack-rules.cjs. */
const withModules = browser => {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async options => {
    const context = await newContext(options);
    await context.addInitScript(
      modules => {
        window.MODULES = modules;
      },
      paths.urls(process.env.GAME || paths.GAME),
    );
    await context.addInitScript({ content: `window.packRules = ${packRules}` });
    return context;
  };
  return browser;
};

/**
 * Starts a browser. Options are those of Playwright's launch; engine: 'chromium' or 'webkit'. bundled: Playwright's own Chromium instead
 * of the Chrome on this computer; the speed tests use it, because their budgets were measured with it.
 */
const launch = async ({ engine = 'chromium', bundled = false, ...options } = {}) => {
  const installed = !bundled && fs.existsSync(CHROME) ? CHROME : undefined,
    chrome = process.env.CHROME || installed,
    own = engine === 'chromium' ? { executablePath: chrome } : {};
  return withModules(await playwright[engine].launch({ ...own, ...options }));
};

module.exports = { launch, withModules };
