// WebKit, the engine of Safari and of every browser on an iPhone, through its own driver. Needs Ubuntu's webkit2gtk-driver, and xvfb around the test:
//   xvfb-run -a -s "-screen 0 1500x1500x24" node tests/webkit/…
const { spawn } = require('child_process'),
  fs = require('fs'),
  path = require('path'),
  { freePort } = require('./free-port.cjs'),
  { until } = require('./wait.cjs'),
  { SHOTS } = require('./pictures.cjs');
const WINDOW = {
  'webkitgtk:browserOptions': {
    binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',
    args: ['--automation'],
  },
};

/**
 * Opens one window of that size. The driver allows one window at a time.
 * call(method, address, body): one call to the driver, below this window's address. goto(url). run(script, ...args): runs in the page, now.
 * wait(script, ...args): the same for code with await in it. picture(name): kept when SHOTS is given. stop(): always, also after an error.
 */
const startWebKit = async ({ width, height }) => {
  const port = await freePort(),
    driver = spawn('WebKitWebDriver', [`--port=${port}`], { stdio: 'ignore' });
  let missing = null,
    session = '';
  driver.on('error', error => (missing = error));
  process.on('exit', () => driver.kill());

  const ask = async (method, address, body) => {
    const answer = await fetch(`http://127.0.0.1:${port}${address}`, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      }),
      { value } = await answer.json();
    if (!answer.ok) throw Error(JSON.stringify(value).slice(0, 400));
    return value;
  };
  const call = (method, address, body) => ask(method, `/session/${session}${address && '/' + address}`, body);
  const run = (script, ...args) => call('POST', 'execute/sync', { script, args });
  const wait = async (script, ...args) => {
    const { value, error } = await call('POST', 'execute/async', {
      script: `const done = arguments[arguments.length - 1], args = [...arguments].slice(0, -1);
        (async () => { ${script} })().then(value => done({ value }), error => done({ error: String(error) }));`,
      args,
    });
    if (error) throw Error(error);
    return value;
  };
  const picture = async name => {
    if (SHOTS)
      fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(await call('GET', 'screenshot'), 'base64'));
  };
  const stop = async () => {
    if (session) await call('DELETE', '').catch(() => {});
    driver.kill();
  };

  await until(() => missing || ask('GET', '/status'), { within: 15000, every: 100 });
  if (missing) throw Error(`WebKitWebDriver is not installed (Ubuntu: webkit2gtk-driver): ${missing.message}`);
  ({ sessionId: session } = await ask('POST', '/session', { capabilities: { alwaysMatch: WINDOW } }));
  await call('POST', 'window/rect', { x: 0, y: 0, width, height });
  await call('POST', 'timeouts', { script: 30000 });
  return { call, goto: url => call('POST', 'url', { url }), run, wait, picture, stop };
};

module.exports = { startWebKit };
