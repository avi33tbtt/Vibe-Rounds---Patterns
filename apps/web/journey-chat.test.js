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

test('turns show their cited records and only the last six go back', async () => {
  const { Turns, historyOf } = await vite.ssrLoadModule('/src/JourneyChat.jsx');
  const turn = { question: 'What?', answer: [{ text: 'It is recorded.', refs: [1] }],
    sources: [{ ref: 1, system: 's', code: 'dx', meaning: 'Planted diagnosis', date: '2020-01-01' }] };
  const html = renderToStaticMarkup(createElement(Turns, { turns: [turn, { ...turn, answer: [] }], batch: 1, patient: 'p' }));
  assert.match(html, /\[1\] Planted diagnosis/);
  assert.match(html, /do not answer this/);
  const history = historyOf(Array(8).fill(turn));
  assert.equal(history.length, 6);
  assert.deepEqual(history[0], { question: 'What?', reply: 'It is recorded.' });
});
