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

const lane = (code, extra) => ({ system: 'http://loinc.org', code, meaning: code, bars: [], ticks: [], undated: 0, active: null, ...extra });
const groups = [
  { key: 'diagnoses', title: 'Diagnoses and conditions', lanes: [lane('dx', { bars: [{ start: '2020-01-01', end: '2020-03-01' }] })] },
  { key: 'labs', title: 'Labs', lanes: [lane('lab', { ticks: [{ date: '2021-01-01', flag: 'high' }] })] },
];

test('gantt draws groups on one scale and marks a high result', async () => {
  const { GanttChart } = await vite.ssrLoadModule('/src/JourneyGantt.jsx');
  const html = renderToStaticMarkup(createElement(GanttChart, { groups }));
  assert.match(html, /Diagnoses and conditions/);
  assert.match(html, /tick high/);
  assert.match(html, /1 out of range/);
  assert.match(html, /2020-01-01<\/span><span>2021-01-01/);
});
