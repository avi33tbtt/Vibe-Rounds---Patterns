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

const journey = {
  events: [{ ref: 1, system: 's', code: 'dx', meaning: 'Planted diagnosis', date: '2020-01-01' }],
  sections: {
    frame: { problems: [{ text: 'A problem.', refs: [1] }], phases: [], noise: [{ text: 'Routine.', refs: [1] }] },
    diagnoses: { diagnoses: [{ ref: 1, state: 'ongoing', text: 'Still recorded.', refs: [1] }] },
  },
};

test('case frame and diagnoses show their sources, with noise folded away', async () => {
  const { Frame, MakePanel } = await vite.ssrLoadModule('/src/JourneyStory.jsx');
  const html = renderToStaticMarkup(createElement(Frame, { journey, batch: 1, patient: 'p' }));
  assert.match(html, /Planted diagnosis<\/strong>/);
  assert.match(html, /<details><summary>Left out as noise \(1\)/);
  assert.match(html, /\[1\] Planted diagnosis/);
  const panel = renderToStaticMarkup(createElement(MakePanel, { check: { events: 3, ready: true, model: 'm', calls: 5, characters: 10, leftOut: 0 } }));
  assert.match(panel, /No patient id, name, birth date or calendar date/);
});
