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

test('lanes are shared by feature, and a test in two units gives two charts', async () => {
  const { default: Overlay, chartsOf, lanesOf } = await vite.ssrLoadModule('/src/JourneyOverlay.jsx');
  const print = (patient, unit) => ({ patient, items: [{ feature: 'lab:x', type: 'lab', name: 'X', day: 0 }],
    labs: [{ key: 'x', name: 'X', series: [{ unit, points: [{ day: 0, value: 1 }, { day: 4, value: 2 }] }] }] });
  const prints = [print('A', 'mg'), print('B', 'mmol')];
  assert.equal(lanesOf(prints)[0].marks.length, 2);
  assert.equal(chartsOf(prints).length, 2);
  const many = Array.from({ length: 7 }, (_, i) => print(`P${i}`, 'mg'));
  const html = renderToStaticMarkup(createElement(Overlay, { aligned: many }));
  assert.match(html, /first 6 chosen/);
  assert.doesNotMatch(html, /P6/);
});
