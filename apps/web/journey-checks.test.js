const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

let vite;
before(async () => {
  const { createServer } = await import('vite');
  vite = await createServer({
    root: __dirname, configFile: `${__dirname}/vite.config.mjs`, logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
  });
});
after(() => vite.close());

test('a check is worded as something to check, with its records', async () => {
  const { CheckList } = await vite.ssrLoadModule('/src/JourneyChecks.jsx');
  const check = { group: 'Care gap', rule: 'A planted rule', meaning: 'Planted', explain: 'Care elsewhere',
    system: 's', code: 'c', records: [{ date: '2020-01-01', value: null }] };
  const html = renderToStaticMarkup(createElement(CheckList, { checks: [check], batch: 1, patient: 'p' }));
  assert.match(html, /To check:/);
  assert.match(html, /\[1\] Planted/);
  assert.match(renderToStaticMarkup(createElement(CheckList, { checks: [] })), /not proof/);
});
