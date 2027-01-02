// Several tests may run on one computer at the same time, so nobody has a port of their own: everybody asks for a free one.
const net = require('net');

/** A port that nobody uses right now. */
const freePort = () =>
  new Promise((resolve, reject) => {
    const asked = net.createServer();
    asked.on('error', reject);
    asked.listen(0, () => {
      const { port } = asked.address();
      asked.close(() => resolve(port));
    });
  });

module.exports = { freePort };
