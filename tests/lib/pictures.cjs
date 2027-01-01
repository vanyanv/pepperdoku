// Where a test puts its pictures: SHOTS=folder. Without it no picture is made.
const fs = require('fs'),
  path = require('path');

/** The folder for pictures, made when it isn't there, or undefined. */
const SHOTS = process.env.SHOTS && path.resolve(process.env.SHOTS);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

/** Keeps a picture of a page, when pictures are wanted. options: Playwright's, such as clip. */
const picture = async (page, name, options = {}) => {
  if (SHOTS) await page.screenshot({ ...options, path: path.join(SHOTS, `${name}.png`) });
};

module.exports = { SHOTS, picture };
