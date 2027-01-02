// The game as it is in ../../game, on a free port, without the real server. For the built game with the real server: stand.cjs.
//   const web = await serve();  …  web.url  …  web.close();
// U=address uses a server that is already running.
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  { GAME } = require('../paths.cjs');

/** What each kind of file is served as. */
const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  json: 'application/json',
  css: 'text/css',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  woff2: 'font/woff2',
};
const CHARSET = '<meta charset="utf-8">';

/** The file behind an address, or null. */
const read = address => {
  const file = path.join(GAME, path.normalize(decodeURIComponent(address)).replace(/\/$/, '/index.html'));
  return file.startsWith(GAME) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
};

/**
 * Serves the game.
 * head: tags for the first page, such as <meta name="pd-duel" content="1">, which the build puts there on the site.
 * api: a made-up server, (address) => ({ status, body }). Without one, every /api/ address is missing.
 */
const serve = async ({ head = '', api } = {}) => {
  if (process.env.U) return { url: process.env.U, close() {} };
  const server = http.createServer((request, response) => {
    const address = request.url.split('?')[0];
    if (api && address.startsWith('/api/')) {
      const { status = 200, body } = api(address);
      response.writeHead(status, { 'Content-Type': TYPES.json });
      return response.end(JSON.stringify(body));
    }
    const file = read(address);
    if (!file) {
      response.writeHead(404);
      return response.end();
    }
    response.writeHead(200, {
      'Content-Type': TYPES[file.split('.').pop()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    const body = fs.readFileSync(file);
    response.end(head && address === '/' ? String(body).replace(CHARSET, CHARSET + head) : body);
  });
  await new Promise((resolve, reject) => server.on('error', reject).listen(0, resolve));
  return { url: `http://localhost:${server.address().port}/`, close: () => server.close() };
};

module.exports = { serve, TYPES };
