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

test('decisions are in date order and marked on a chart for each unit', async () => {
  const { decisionsOf, TrendCharts } = await vite.ssrLoadModule('/src/JourneyLabs.jsx');
  const marks = decisionsOf({ events: [{ ref: 1, date: '2020-06-01' }, { ref: 2, date: null }, { ref: 3, date: '2020-02-01' }],
    sections: { decisions: { decisions: [{ refs: [2] }, { refs: [1] }, { refs: [3] }] } } });
  assert.deepEqual(marks.map((m) => m.date), ['2020-02-01', '2020-06-01', null]);
  const records = [{ value: 1, unit: 'a', start: '2020-01-01' }, { value: 2, unit: 'a', start: '2020-12-01' },
    { value: 3, unit: 'b', start: '2020-03-01' }];
  const html = renderToStaticMarkup(createElement(TrendCharts, { records, marks }));
  assert.equal(html.match(/<figure/g).length, 2);
  assert.equal(html.match(/class="mark"/g).length, 2);
});
