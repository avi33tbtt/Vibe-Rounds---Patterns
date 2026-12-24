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

test('a track says its scope and what the patient has, with a run button', async () => {
  const { Track } = await vite.ssrLoadModule('/src/JourneyTracks.jsx');
  const track = { title: 'Where does this sit?', why: 'It may help.', operation: 'lab_spread', elements: [{ system: 's', code: 'c', meaning: 'Planted lab' }] };
  const html = renderToStaticMarkup(createElement(Track, { track, batch: 1, patient: 'p' }));
  assert.match(html, /Scope: Whole batch/);
  assert.match(html, /This patient has Planted lab/);
  assert.match(html, />Run</);
  const check = renderToStaticMarkup(createElement(Track, { track: { ...track, operation: 'check', elements: [] }, batch: 1, patient: 'p' }));
  assert.match(check, /Open the checks/);
});
