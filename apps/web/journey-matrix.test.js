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

test('patients sort by likeness, and a trace keeps only the chosen order', async () => {
  const { default: Matrix, sortedBy, traceOf } = await vite.ssrLoadModule('/src/JourneyMatrix.jsx');
  const print = (patient, x, y) => ({ patient, items: [{ feature: 'x', type: 't', name: 'X', day: x }, { feature: 'y', type: 't', name: 'Y', day: y }] });
  const aligned = [print('A', 0, 5), print('B', 9, 1), print('C', 2, 3)];
  const pair = (a, b, score) => ({ a, b, score, shared: ['x'], onlyA: [], onlyB: [] });
  const pairs = [pair('A', 'B', 0.2), pair('A', 'C', 0.9), pair('B', 'C', 0.1)];
  assert.deepEqual(sortedBy(aligned, pairs, 'A').map((r) => r.print.patient), ['A', 'C', 'B']);
  assert.deepEqual(traceOf(aligned, ['x', 'y']), ['A', 'C']);
  assert.deepEqual(traceOf(aligned, ['y']), ['A', 'B', 'C']);
  assert.match(renderToStaticMarkup(createElement(Matrix, { aligned, pairs })), /reference/);
});
