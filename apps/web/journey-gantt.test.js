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
  { key: 'labs', title: 'Labs', lanes: [lane('lab', { ticks: [{ date: '2021-01-01', flag: 'high' }],
    results: [{ date: '2021-01-01', value: '9 u', flag: 'high' }] })] },
];

test('gantt draws groups on one scale and marks a high result', async () => {
  const { GanttChart } = await vite.ssrLoadModule('/src/JourneyGantt.jsx');
  const html = renderToStaticMarkup(createElement(GanttChart, { groups }));
  assert.match(html, /Diagnoses and conditions/);
  assert.match(html, /tick high/);
  assert.match(html, /1 out of range/);
  assert.match(html, /Latest: <strong>9 u \(high\)/);
  assert.match(html, /2020-01-01<\/span><span>2021-01-01/);
});

test('switches and Active only choose the lanes; undated records are listed', async () => {
  const { shownGroups, GanttView } = await vite.ssrLoadModule('/src/JourneyGantt.jsx');
  const mixed = [{ key: 'labs', title: 'Labs', lanes: [lane('old', { undated: 2 }), lane('now', { active: 'recorded recently' })] }];
  assert.deepEqual(shownGroups(mixed, new Set(['labs']), false), []);
  assert.deepEqual(shownGroups(mixed, new Set(), true)[0].lanes.map((l) => l.code), ['now']);
  const html = renderToStaticMarkup(createElement(GanttView, { data: { groups: mixed, recentDays: 90 } }));
  assert.match(html, /Active only/);
  assert.match(html, /not on the chart: old \(2\)/);
});
