const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../server');

function createOccupiedPortServer() {
  return require('net').createServer().listen(0);
}

test('health endpoint responds successfully', async () => {
  const server = startServer(0);
  await server.ready;
  const address = server.address();
  const port = address.port;
  const response = await fetch(`http://127.0.0.1:${port}/api/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body, { ok: true });
  server.close();
});

test('falls back to a different port when the requested one is busy', async () => {
  const occupiedServer = await new Promise((resolve) => {
    const server = require('net').createServer();
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

  const fallbackServer = startServer(occupiedServer.address().port);
  await fallbackServer.ready;
  const address = fallbackServer.address();

  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  assert.equal(response.status, 200);
  assert.ok(typeof address.port === 'number' && address.port > 0);

  fallbackServer.close();
  occupiedServer.close();
});
