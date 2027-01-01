// Starts stand.mjs for a test: the built game with the real server code on a database in memory, on free ports.
//   const stand = await startStand(process.argv[2]);  …  stand.url  …  stand.stop();
const { spawn } = require('child_process'),
  path = require('path'),
  { until } = require('./wait.cjs');
/** How long the server may take to come up. */
const PATIENCE = 90000;

/** folder: the built game; without one it is built first. env: settings for the server (api.mjs), such as OLD. */
const startStand = async (folder, { env = {} } = {}) => {
  const child = spawn(process.execPath, [path.join(__dirname, 'stand.mjs'), '0', ...(folder ? [folder] : [])], {
    env: { ...process.env, DUEL: '1', ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const stop = () => child.kill();
  process.on('exit', stop);
  const url = await new Promise((resolve, reject) => {
    let output = '';
    child.stdout.setEncoding('utf8').on('data', text => {
      output = (output + text).slice(-4000);
      const found = /Ready at http:\/\/[^:]+:(\d+)/.exec(output);
      if (found) resolve(`http://localhost:${found[1]}/`); // by this name, because the cookie of a player is for it
    });
    child.on('exit', code => reject(Error(`the server stopped with ${code}:\n${output}`)));
  });

  /** Calls the server as a page does. cookie: who is signed in. */
  const post = (name, body, cookie) =>
    fetch(`${url}api/${name}`, {
      method: 'POST',
      headers: cookie ? { cookie } : {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  /** Runs lines of SQL on the database, and gives the rows of the last one. */
  const sql = async (...lines) => (await post('seed', lines)).json();

  const up = await until(async () => (await post('board', {})).status !== 503, { within: PATIENCE, every: 150 });
  if (!up) throw Error('the server never answered');
  return { url, post, sql, stop };
};

module.exports = { startStand };
