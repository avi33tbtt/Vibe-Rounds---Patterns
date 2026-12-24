const { test } = require('node:test');
const assert = require('node:assert/strict');

// fetch refuses a second argument that is not an object or undefined, so a plain read must send undefined.
test('call sends a read with no options, a body as POST and a delete as DELETE', async () => {
  const seen = [];
  globalThis.window = { fetch: async (_path, options) => {
    seen.push(options);
    return { ok: true, status: 200, json: async () => ({}) };
  } };
  const { createServer } = await import('vite');
  const vite = await createServer({ root: __dirname, configFile: `${__dirname}/vite.config.mjs`, logLevel: 'error',
    appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } });
  try {
    const { call } = await vite.ssrLoadModule('/src/api.js');
    await call('/a');
    await call('/b', { x: 1 });
    await call('/c', undefined, 'DELETE');
    assert.equal(seen[0], undefined);
    assert.equal(seen[1].method, 'POST');
    assert.equal(seen[2].method, 'DELETE');
  } finally {
    await vite.close();
    delete globalThis.window;
  }
});
