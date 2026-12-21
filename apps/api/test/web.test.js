const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createApp } = require('../src/app.js');

test('the built web app is served without sign-in; the API still needs it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'web-'));
  writeFileSync(join(dir, 'index.html'), '<title>built</title>');
  const server = createApp({ db: { query: async () => ({ rows: [] }) } }, dir).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const get = (route) => fetch(`http://127.0.0.1:${server.address().port}${route}`);
    assert.match(await (await get('/')).text(), /built/);
    assert.equal((await get('/api/me')).status, 401);
    assert.equal((await get('/api/patterns')).status, 401);
    assert.equal((await get('/../package.json')).status, 401);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
