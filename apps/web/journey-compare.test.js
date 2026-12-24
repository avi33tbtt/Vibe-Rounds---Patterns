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

test('two journeys show what is shared, what differs and what only one has', async () => {
  const { differencesOf, default: SideBySide } = await vite.ssrLoadModule('/src/JourneyPair.jsx');
  const item = (feature, day) => ({ feature, type: 'treatment', name: feature, day });
  const print = (patient, items) => ({ patient, items, phases: [], decisions: [], labs: [] });
  const pair = [print('A', [item('x', 0), item('y', 5), item('a', 1)]), print('B', [item('x', 9), item('y', 5)])];
  const got = differencesOf(pair);
  assert.deepEqual(got.shared.map((s) => s.moved), [true, true]);
  assert.deepEqual(got.onlyA.map((i) => i.feature), ['a']);
  const html = renderToStaticMarkup(createElement(SideBySide, { pair }));
  assert.match(html, /only A/);
  assert.match(html, /different order, different day/);
});
