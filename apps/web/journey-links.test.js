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

const event = (ref, code) => ({ ref, system: 's', code, meaning: `Name ${code}`, date: '2020-01-01' });
const journey = {
  events: [event(1, 'dx'), event(2, 'rx')],
  sections: {
    diagnoses: { diagnoses: [{ ref: 1 }] }, medicines: { medicines: [{ ref: 2, forRefs: [1], text: 'Recorded.' }] },
    links: [{ from: 's|rx', to: 's|dx', source: 'by date' }, { from: 's|rx', to: 's|dx', source: 'suggested by a model' }],
  },
};

test('model links are dashed apart from date links and can be switched off', async () => {
  const module = await vite.ssrLoadModule('/src/JourneyLinks.jsx');
  assert.deepEqual(module.connectionsOf(journey, false).links.map((l) => l.source), ['by date']);
  const html = renderToStaticMarkup(createElement(module.default, { journey, batch: 1, patient: 'p' }));
  assert.match(html, /class="model"/);
  assert.match(html, /class="dated"/);
  assert.match(html, /<td>Name rx<\/td><td>Name dx<\/td>/);
});
