// A phone in WebKit: a window can't be as narrow as one, so the built game runs in a frame of a phone's size in the top left corner.
const { nap, until } = require('./wait.cjs'),
  PRESS = [
    { type: 'pointerDown', button: 0 },
    { type: 'pointerUp', button: 0 },
  ];

/** The code for the squares where Pepper naps, row after row. */
const SPOTS = `[...pd.E.G.s].map((v, y) => y * pd.E.G.n + parseInt(v, 36))`;

/** Runs in the frame: text that is too small, buttons that are too small, and anything outside the screen. */
const look = words => {
  const out = [],
    W = innerWidth,
    H = innerHeight;
  for (const e of pd.ui.cur.querySelectorAll(words)) {
    const r = e.getBoundingClientRect(),
      c = getComputedStyle(e),
      listed = e.closest('.list');
    if (!r.width || c.visibility === 'hidden' || (listed && r.bottom > H)) continue;
    const name = `${e.className || e.tagName} "${e.textContent.slice(0, 20)}"`;
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || (!listed && r.bottom > H + 1)) out.push('outside: ' + name);
    if (parseFloat(c.fontSize) < 15) out.push('small text: ' + name);
    if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) out.push('small button: ' + name);
    if (e.scrollWidth > e.clientWidth + 2 && e.matches('button:not(.pickb):not(.poster),#word,#score,.tag'))
      out.push('cut off: ' + name);
  }
  return out;
};

/** webkit: from startWebKit. url: the built game without its headers, which forbid frames (bareCopy). */
const framedPhone = (webkit, url) => {
  const js = code => webkit.run(`return document.getElementById('f').contentWindow.eval(arguments[0])`, code);
  /** Waits until that code says yes. */
  const sure = async (code, within = 20000) => {
    if (!(await until(() => js(code), { within }))) throw Error('never: ' + code);
    return true;
  };
  const click = async ([x, y], times) => {
    await webkit.call('POST', 'actions', {
      actions: [
        {
          type: 'pointer',
          id: 'm',
          parameters: { pointerType: 'mouse' },
          actions: [{ type: 'pointerMove', duration: 0, x, y }, ...Array(times).fill(PRESS).flat()],
        },
      ],
    });
    await nap(80);
  };
  return {
    js,
    until: sure,
    /** Waits for a screen. */
    on: (id, within) => sure(`pd.ui.cur.id === '${id}'`, within),
    /** Opens the game with that save on a screen of that size. */
    async open(width, height, save) {
      await webkit.goto(url + 'data/levels.json');
      await webkit.run(
        `localStorage.clear(); localStorage.setItem('pepperdoku1', arguments[0]); document.body.style.margin = 0; document.body.innerHTML = '<iframe id="f" src="' + arguments[3] + '" style="border:0;display:block;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'`,
        JSON.stringify(save),
        width,
        height,
        url,
      );
      await sure(`!!window.pd && !!document.querySelector('#app.ready')`);
      await js(
        `window.errs = []; addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push(String(e.reason))); 0`,
      );
      await nap(1500);
    },
    /** Clicks the middle of a button. */
    async press(selector) {
      const at = await js(
        `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })()`,
      );
      await click(at, 1);
    },
    /** Two quick clicks on a square, which is a guess. */
    async put(square) {
      const at = await js(
        `(() => { const r = document.querySelector('#cells').getBoundingClientRect(), n = pd.E.G.n; return [r.left + (${square} % n + .5) * r.width / n, r.top + ((${square} / n | 0) + .5) * r.height / n].map(Math.round); })()`,
      );
      await click(at, 2);
    },
    /** What doesn't fit, among the things these selectors name. */
    look: words => js(`(${look})(${JSON.stringify(words)})`),
  };
};

/** A copy of a built folder without the file of headers beside it. */
const bareCopy = folder => {
  if (!folder) throw Error('give the built folder: OUT=/tmp/v node site/build.mjs, then /tmp/v');
  const fs = require('fs'),
    copy = require('path').join(require('./build.cjs').tempFolder('bare'), 'v');
  fs.cpSync(folder, copy, { recursive: true });
  return copy;
};

module.exports = { SPOTS, framedPhone, bareCopy };
