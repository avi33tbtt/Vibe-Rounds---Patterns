const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

// Vite compiles the JSX, so no test library is needed.
let vite;
before(async () => {
  const { createServer } = await import('vite');
  vite = await createServer({
    root: __dirname, configFile: `${__dirname}/vite.config.mjs`, logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
  });
});
after(() => vite.close());

const render = async (file, name, props) => {
  const module = await vite.ssrLoadModule(`/src/${file}`);
  return renderToStaticMarkup(createElement(module[name], props));
};

const element = {
  system: 'http://loinc.org', code: '4548-4', meaning: null, class: 'other finding', kind: 'investigation',
  records: 3, dataPoints: 2, patients: 1,
};

test('element dictionary table: a code with no name says so', async () => {
  const html = await render('Dictionary.jsx', 'ElementTable', { elements: [element] });
  assert.match(html, /No name loaded/);
  assert.match(html, /LOINC 4548-4/);
});

test('patient list links to the patient and shows counts under their words', async () => {
  const patients = [{ patientId: 'SYN-001', records: 245, dataPoints: 244, elements: 21 }];
  const html = await render('Patients.jsx', 'PatientTable', { batch: 1, patients });
  assert.match(html, /href="#\/1\/patients\/SYN-001"/);
  assert.match(html, /Data points/);
});

test('conditions table groups by class and labels the kind of date', async () => {
  const dates = [{ timeKind: 'onset', first: '2017-02-01', last: '2023-03-01' }];
  const groups = [{ class: 'pregnancy', elements: [{ ...element, meaning: 'Placeholder', dates }] }];
  const html = await render('ConditionsTreatments.jsx', 'Groups', { groups, empty: 'none' });
  assert.match(html, /<h3>pregnancy<\/h3>/);
  assert.match(html, /onset first 2017-02-01, latest 2023-03-01/);
});

test('timeline draws two episodes as two bars', async () => {
  const bars = [{ start: '2017-02-01', end: '2017-10-20' }, { start: '2023-03-01', end: '2023-11-15' }];
  const html = await render('Timeline.jsx', 'Lanes', { lanes: [{ ...element, bars, ticks: [] }] });
  assert.equal(html.match(/<rect/g).length, 2);
});

test('pair view says timing is not cause and why a pair is missing', async () => {
  const side = { ...element, meaning: 'Placeholder', start: '2020-03-10', timeKind: 'onset' };
  const notLinked = [{ diagnosis: side, treatment: side, reason: 'Started earlier.' }];
  const html = await render('Pairs.jsx', 'PairView', { linked: [], background: [], notLinked });
  assert.match(html, /does not show that one caused/);
  assert.match(html, /Started earlier\./);
});

test('lab rows name where each flag comes from', async () => {
  const rows = [{ time: '2022-03-10', shown: '5.9', unit: '%', flag: null, source: 'none', change: '-0.2' }];
  const html = await render('Labs.jsx', 'LabRows', { rows });
  assert.match(html, /no flag or range/);
});

test('population table shows a small group as hidden', async () => {
  const groups = [{ class: 'pregnancy', elements: [{ ...element, patients: '<5', dataPoints: null }] }];
  const html = await render('Population.jsx', 'PopulationGroups', { groups, empty: 'none' });
  assert.match(html, /&lt;5/);
  assert.match(html, /Hidden/);
});

test('population pair counts say what each number is', async () => {
  const side = { ...element, meaning: 'Placeholder' };
  const pairs = [{ diagnosis: side, treatment: side, followedBy: 5, startedBefore: '<5' }];
  const html = await render('PopulationPairs.jsx', 'PairCounts', { pairs });
  assert.match(html, /Patients: followed by/);
});

test('pattern list shows each pattern once with its versions and a short fingerprint', async () => {
  const definition = (windowDays) => ({
    a: { system: 'http://snomed.info/sct', code: '59621000' }, b: { system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: '310798' },
    windowDays, minFollowUpDays: 90,
  });
  const row = (version, windowDays) => ({ id: '1', name: 'Demo', version, definition: definition(windowDays), hash: 'abcdef0123456789'.repeat(4) });
  const html = await render('Patterns.jsx', 'PatternList', { patterns: [row(1, 90), row(2, 30)] });
  assert.equal(html.match(/<h3>Demo<\/h3>/g).length, 1);
  assert.equal(html.match(/<tr>/g).length, 3); // header row plus two versions
  assert.match(html, /SNOMED CT 59621000/);
  assert.match(html, /abcdef012345</);
  assert.match(await render('Patterns.jsx', 'PatternList', { patterns: [] }), /No patterns yet/);
});

test('pattern form offers only elements with a code, and says when a name is missing', async () => {
  const elements = [element, { ...element, code: null, system: null }];
  const html = await render('Patterns.jsx', 'PatternForm', { elements, onSave() {}, error: 'a and b must be different elements' });
  assert.equal(html.match(/<option value="http/g).length, 2); // the one coded element, in A and in B
  assert.match(html, /<option value="" selected="">Choose/); // no step is picked for the person
  assert.match(html, /No name loaded \(LOINC 4548-4\)/);
  assert.match(html, /value="90"/);
  assert.match(html, /role="alert"/);
});

test('a run shows each outcome state, hidden cells as they are, the interval and the limits', async () => {
  const counts = { 'B after A': 30, 'no B recorded': 20, 'B before A': '<5', 'same time': '<5' };
  const result = { patientsWithA: 53, counts, share: 0.566, interval: { low: 0.433, high: 0.69 }, someHidden: true, limits: ['Crude only.'] };
  const run = { id: '7', version: 2, batch: '1', createdAt: '2026-12-21T10:00:00Z', result };
  const html = await render('PatternRuns.jsx', 'RunResult', { run });
  for (const text of [/no B recorded/, /&lt;5/, /56\.6% \(95% interval 43\.3% to 69\.0%\)/, /Crude only\./]) assert.match(html, text);
  const hidden = await render('PatternRuns.jsx', 'RunResult', { run: { ...run, result: { ...result, share: null, interval: null } } });
  assert.match(hidden, /Share with B after A is hidden/);
});

const version = {
  version: 1, hash: 'abcdef0123456789', definition: {
    a: { system: 'http://snomed.info/sct', code: '59621000' }, b: { system: 'http://loinc.org', code: '4548-4' },
    windowDays: 90, minFollowUpDays: 90,
  },
};
const entry = { id: '1', name: 'Demo', owner: 'ann', versions: [version] };

test('registry shows each version with its label and its runs', async () => {
  const history = { labels: [{ version: 1, label: 'revalidation required' }], reviews: [],
    runs: [{ id: '7', version: 1, batch: '1', createdAt: '2026-12-21T10:00:00Z', result: { patientsWithA: 20, counts: {}, share: null } }] };
  const html = await render('Registry.jsx', 'RegistryEntry', { pattern: entry, history });
  for (const text of [/revalidation required/, /Run 7/, /made by ann/, /abcdef012345</]) assert.match(html, text);
});

test('registry offers delete only on your own pattern', async () => {
  const history = { labels: [], reviews: [], runs: [] };
  const show = (mine) => render('Registry.jsx', 'RegistryEntry', { pattern: { ...entry, mine }, history });
  assert.match(await show(true), />Delete</);
  assert.doesNotMatch(await show(false), />Delete</);
});

test('a run with a funnel shows patients at each step, and hides a drop it cannot show', async () => {
  const definition = { type: 'chain', a: { system: 's', code: '1' }, via: [{ system: 's', code: '2' }], b: { system: 's', code: '3' } };
  const result = { definition, patientsWithA: 20, counts: {}, share: null, limits: [], funnel: [20, null, 6], gaps: [{ q1: 4, median: 9, q3: 30 }, null] };
  const run = { id: '7', version: 1, batch: '1', createdAt: '2026-12-22T10:00:00Z', result };
  const html = await render('PatternRuns.jsx', 'RunResult', { run });
  for (const text of [/Patients reaching it/, />hidden</, /aria-label="6 of 20"/, /does not mean/, /9 \(4 to 30\)/]) assert.match(html, text);
});

test('runs of different batches sit side by side; hidden stays hidden and nothing is judged', async () => {
  const run = (id, batch, discovery, share) => ({ id, batch, discovery, createdAt: '2026-12-21T10:00:00Z',
    result: { patientsWithA: 20, counts: { 'B after A': share === null ? '<5' : 10 }, share, interval: share && { low: 0.3, high: 0.7 } } });
  const html = await render('Registry.jsx', 'Replication', { runs: [run('8', '2', false, null), run('7', '1', true, 0.5)] });
  for (const text of [/Found here: not a test/, /Not the discovery batch/, /50\.0% \(30\.0% to 70\.0%\)/, />hidden</, /&lt;5/]) assert.match(html, text);
  assert.ok(html.indexOf('50.0%') < html.indexOf('>hidden<'));
  assert.ok(!/confirmed|failed/i.test(html));
  assert.match(await render('Registry.jsx', 'Replication', { runs: [run('7', '1', true, 0.5)] }), /another batch/);
});

test('review shows the run with its limits before the decision, and keeps statuses apart', async () => {
  const run = { id: '7', version: 1, batch: '1', createdAt: '2026-12-21T10:00:00Z',
    result: { patientsWithA: 20, counts: { 'B after A': 10 }, share: 0.5, interval: { low: 0.3, high: 0.7 }, limits: ['Crude only.'] } };
  const form = await render('Review.jsx', 'ReviewForm', { run, onDecide() {}, error: 'You cannot approve a pattern you created' });
  assert.ok(form.indexOf('Crude only.') < form.indexOf('Save decision for run 7'));
  for (const text of [/needs investigation/, /role="alert"/]) assert.match(form, text);
  const reviews = [{ id: '1', version: 1, runId: '7', reviewer: 'ben', human: 'verified', statistical: 'computed', ai: 'none', note: 'ok', createdAt: run.createdAt }];
  const list = await render('Review.jsx', 'ReviewList', { reviews });
  for (const text of [/Human: <strong>verified/, /Statistical: computed/, /AI assessment: none/]) assert.match(list, text);
});

test('AI settings show only the end of a saved key and never fill the key box', async () => {
  const providers = [{ id: 'openrouter', label: 'OpenRouter', hint: 'provider/model-name' }];
  const settings = { provider: 'openrouter', providers, hasKey: true, keyLast4: 'abcd', model: 'a/b' };
  const html = await render('AiSettings.jsx', 'AiForm', { settings, onSave() {}, onTest() {} });
  for (const text of [/type="password"/, /saved, ends abcd/, /value="a\/b"/, /Test connection/]) assert.match(html, text);
  assert.ok(!/name="apiKey"[^>]*value=/.test(html));
});

test('triage says its cost before sending, and labels are unverified', async () => {
  const check = { ready: true, model: 'a/b', links: 25, calls: 2, characters: 900, unnamed: 3, leftOut: 0 };
  const ask = await render('Triage.jsx', 'TriageAsk', { check });
  for (const text of [/25 links/, /2 calls/, /900 characters/, /3 links have no loaded name/]) assert.match(ask, text);
  const result = { error: null, links: [{ system: 's', code: '2', label: 'possible artifact', reason: 'Same visit.' }] };
  const html = await render('Triage.jsx', 'TriageResult', { result, names: new Map([['s|2', 'Demo']]) });
  for (const text of [/Demo/, /unverified/, /possible artifact/, /Same visit\./]) assert.match(html, text);
});

test('AI screen: off says so, warnings come before sending, replies say unverified', async () => {
  const off = await render('Assessment.jsx', 'AskPanel', { check: { ready: false, warnings: [] } });
  assert.ok(off.includes('AI is off') && !off.includes('<button'));
  const on = await render('Assessment.jsx', 'AskPanel', { check: { ready: true, warnings: ['A has no name loaded.'] } });
  assert.ok(on.indexOf('A has no name loaded.') < on.indexOf('Send to the model'));
  const assessment = { verdict: 'cannot tell', summary: 'Crude timing only.', caveats: ['No comparison group.'] };
  const good = await render('Assessment.jsx', 'AssessmentResult', { result: { ok: true, model: 'a/b', assessment } });
  assert.match(good, /AI assessment, unverified: cannot tell/);
  const bad = await render('Assessment.jsx', 'AssessmentResult', { result: { ok: false, error: 'Refused.', raw: '<b>confirmed</b>' } });
  assert.match(bad, /&lt;b&gt;confirmed/);
});

test('import sends one file per request into one batch and leaves out a bad file', async () => {
  const { importFiles } = await vite.ssrLoadModule('/src/Import.jsx');
  const file = (name, text) => ({ name, text: async () => text });
  const sent = [];
  let drops = 1; // one failed status check must not end the wait
  const send = async (path, body) => {
    if (path === '/api/jobs/9' && drops--) throw Object.assign(new Error('Something went wrong'), { status: 500 });
    sent.push(path);
    if (path === '/api/jobs/9') return { state: 'done', result: { stored: 2, problems: [] } };
    return body.more ? { batch: '4', skipped: { Claim: 1 } } : { job: '9' };
  };
  const files = [file('a.json', '{}'), file('bad.json', '{'), file('b.ndjson', '{"a":1}\n{"a":2}\n')];
  const result = await importFiles(files, 'demo', () => {}, send, async () => {});
  assert.deepEqual(sent, ['/api/batches', '/api/batches/4/parts', '/api/batches/4/parts', '/api/jobs/9']);
  assert.deepEqual([result.sent, result.skipped, result.stored], [2, { Claim: 2 }, 2]);
  assert.match(result.problems[0], /^bad\.json/);
});

test('co-occurrence table shows share beside base rate, hidden cells and the chance warning', async () => {
  const result = {
    element: { system: 's', code: 'A', meaning: 'Alpha' }, total: 12, selected: 8, compared: 2,
    elements: [
      { system: 's', code: 'B', meaning: 'Beta', both: 6, share: 0.75, baseRate: 0.5 },
      { system: 's', code: 'C', meaning: 'Gamma', both: '<5', share: null, baseRate: null },
    ],
  };
  const html = await render('Explore.jsx', 'CoOccurrenceTable', { result, initialView: 'explore' });
  assert.match(html, /75%.*50%/);
  assert.match(html, /&lt;5.*Hidden/);
  assert.match(html, /by chance/);
});

test('Explore: a shown pair count opens its patients, a hidden one does not (row P10.7c)', async () => {
  const link = (code, both, share) => ({ system: 's', code, meaning: code, both, share, baseRate: 0.2 });
  const result = {
    element: { system: 's', code: 'A', meaning: 'Alpha' }, total: 20, selected: 10, compared: 3,
    elements: [link('Beta', 6, 0.6), link('Gamma', '<5', null), link('Delta', 8, null)],
  };
  const html = await render('Explore.jsx', 'CoOccurrenceTable', { result, batch: 7, initialView: 'explore' });
  assert.match(html, /aria-label="List the 6 patients with Alpha and Beta"/);
  assert.equal(html.match(/aria-label="List the /g).length, 1);
});

test('Signal is the default view: ranked by the gap from the base rate, weak and hidden links left out', async () => {
  const link = (code, share, baseRate) => ({ system: 's', code, meaning: code, both: share === null ? '<5' : 9, share, baseRate });
  const result = {
    element: { system: 's', code: 'A', meaning: 'Alpha' }, total: 40, selected: 10, compared: 4,
    elements: [link('Small', 0.6, 0.5), link('Common', 0.92, 0.9), link('Hidden', null, null), link('Big', 0.2, 0.7)],
  };
  const html = await render('Explore.jsx', 'CoOccurrenceTable', { result });
  assert.match(html, /Showing 2 of 4 links.*Big.*Small/);
  assert.doesNotMatch(html, /Common|>Hidden</);
});

test('data quality table shows record counts and hides small groups', async () => {
  const six = { records: 6, patients: 6 };
  const types = [{
    resourceType: 'Condition', all: { records: 18, patients: 10 }, missingDate: six,
    missingCode: { records: null, patients: '<5' }, missingName: { records: 0, patients: 0 }, unknownSystem: six, duplicates: six,
  }];
  const html = await render('Quality.jsx', 'QualityTable', { types });
  assert.match(html, /Unknown code system/);
  assert.match(html, />18<.*>6<.*Hidden \(&lt;5 patients\).*>0<.*>6</);
  const dates = await render('Quality.jsx', 'PrecisionTable', { types: [{ ...types[0], precision: null }] });
  assert.match(dates, /Hidden/);
});

test('before and after table keeps date kinds, shows hidden cells and says order is not cause', async () => {
  const none = { under30: 0, under365: 0, more: 0, unknown: 0 };
  const row = { system: 's', code: 'B', meaning: 'Beta', fromKind: 'onset', toKind: 'recorded', patients: 12,
    states: { before: 0, same: 0, after: 12, unknown: 0 }, gaps: { before: none, after: { ...none, under30: 12 } } };
  const hidden = { ...row, code: 'C', meaning: 'Gamma', patients: '<5', states: null, gaps: { before: null, after: null } };
  const result = { element: { system: 's', code: 'A', meaning: 'Alpha' }, rows: [row, hidden] };
  const html = await render('Explore.jsx', 'TimingTable', { result });
  assert.match(html, /onset.*recorded.*12 under 30 days/);
  assert.match(html, /Gamma.*&lt;5.*Hidden/);
  assert.match(html, /is not cause/);
});

test('follow-up and lab trend availability are shown, with hidden counts', async () => {
  const result = {
    followUp: [{ timeKind: 'onset', bands: { unknown: 0, none: 6, under365: 0, more: 5 } },
      { timeKind: 'recorded', bands: null }],
    labs: [{ system: 's', code: 'L', meaning: 'Lab', unit: 'mg', fromKind: 'onset', patients: '<5' }],
  };
  const html = await render('Explore.jsx', 'Available', { result });
  assert.match(html, /No later record: 6/);
  assert.match(html, /recorded.*Hidden/);
  assert.match(html, /Lab.*mg.*&lt;5/);
});

test('Explore opens on the element already selected', async () => {
  const elements = [{ system: 's', code: 'A', meaning: 'Alpha', identified: true },
    { system: 's', code: 'B', meaning: 'Beta', identified: true }];
  const html = await render('Explore.jsx', 'Picker', { batch: 1, elements, selected: 's|B' });
  assert.match(html, /value="s\|B" selected=""/);
});

test('a link can be saved as a draft, saying a run on this batch is not a test', async () => {
  const result = { element: { system: 's', code: 'A', meaning: 'Alpha' },
    elements: [{ system: 's', code: 'B', meaning: 'Beta' }] };
  const html = await render('Explore.jsx', 'SaveDraft', { batch: 1, result });
  assert.match(html, /is not a test/);
  assert.match(html, /Beta.*Save draft/);
});

test('comparison names both groups, shows intervals and hidden cells, and warns about chance', async () => {
  const result = { groups: [{ system: 's', code: 'A', meaning: 'Alpha' }, { system: 's', code: 'B', meaning: 'Beta' }],
    sizes: [10, 12], both: '<5', compared: 1, elements: [{ system: 's', code: 'C', meaning: 'Gamma', groups: [
      { patients: 5, share: 0.5, interval: { low: 0.24, high: 0.76 } }, { patients: '<5', share: null, interval: null }] }] };
  const html = await render('Compare.jsx', 'CompareTable', { result });
  assert.match(html, /Alpha without Beta/);
  assert.match(html, /5 \(50%, 24% to 76%\).*&lt;5/);
  assert.match(html, /by chance/);
});

test('an asked-shown comparison marks small cells and draws no charts (ND-57)', async () => {
  const groups = [{ system: 's', code: 'A', meaning: 'Alpha' }, { system: 's', code: 'B', meaning: 'Beta' }];
  const part = { patients: 2, share: 0.5, interval: { low: 0.1, high: 0.9 }, small: true };
  const result = { open: true, groups, sizes: [4, 9], both: 0, compared: 1, elements: [{ system: 's', code: 'C', groups: [part, part] }] };
  const html = await render('Compare.jsx', 'CompareTable', { result });
  assert.match(html, /under 5, do not share/);
  assert.match(html, /data-masked="Hidden"/);
  assert.match(html, /data-masked="&lt;5"/);
  assert.doesNotMatch(html, /<svg|<h3/);
});

test('links of a third element show beside the whole group share', async () => {
  const g = (patients, share) => ({ patients, share, interval: { low: 0.3, high: 0.7 } });
  const result = { groups: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], sizes: [10, 10], both: 5, compared: 1,
    within: { meaning: 'Zeta' }, elements: [{ system: 's', code: 'C', meaning: 'Gamma',
      groups: [g(5, 0.5), g(5, 0.5)], base: [g(12, 0.6), g(12, 0.6)] }] };
  const html = await render('Compare.jsx', 'CompareTable', { result });
  assert.match(html, /Links of Zeta/);
  assert.match(html, /Whole group: 12 \(60%/);
});

test('lab detail keeps units apart, names the flag source and lists codes with the same name', async () => {
  const result = { element: { system: 's', code: 'L', meaning: 'Lab' }, sameName: [{ system: 's', code: 'M', patients: '<5' }],
    units: [{ unit: 'mg', patients: 9, records: 12, spread: { low: 1, median: 2, high: 3 },
      flags: [{ source: 'result flag', flag: 'H', records: 12, patients: 9 }] },
    { unit: 'g', patients: '<5', records: null, spread: null, flags: null }] };
  const html = await render('LabDetail.jsx', 'LabDetailView', { result });
  assert.match(html, /H \(result flag\): 12/);
  assert.match(html, /more than one unit/);
  assert.match(html, /Hidden/);
  assert.match(html, /same name.*s M/);
});

test('heatmap writes every number and gives a hidden cell no colour', async () => {
  const result = { element: { meaning: 'Alpha' }, elements: [
    { system: 's', code: 'B', meaning: 'Beta', share: 0.8, baseRate: 0.5 },
    { system: 's', code: 'C', meaning: 'Gamma', share: null, baseRate: null }] };
  const html = await render('Pictures.jsx', 'Heatmap', { result });
  assert.match(html, /rgba\(59, 130, 246, 0\.36\)">80%/);
  assert.match(html, /<td class="num">Hidden/);
});

test('neighbour network is capped, dashes a lower share and says so', async () => {
  const links = Array.from({ length: 14 }, (_, i) => ({ system: 's', code: `B${i}`, share: i ? 0.8 : 0.2, baseRate: 0.5 }));
  const html = await render('Pictures.jsx', 'Network', { element: { meaning: 'Alpha' }, links });
  assert.match(html.replaceAll('<!-- -->', ''), /Showing 12 of 14 Signal links/);
  assert.equal(html.match(/<line /g).length, 12);
  assert.equal(html.match(/stroke-dasharray/g).length, 1);
});

test('overlap and order name the date kind, say what is hidden and that order is not cause', async () => {
  const step = (element, kind) => [{ element, kind }];
  const result = { elements: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], any: 24, unordered: null,
    sets: { shown: [{ of: [0, 1], patients: 15 }], hidden: 1 },
    paths: { shown: [{ of: [step(0, 'onset'), step(1, 'effective')], patients: 7 }], hidden: 2 } };
  const html = (await render('Sequences.jsx', 'SequenceView', { result })).replaceAll('<!-- -->', '');
  assert.match(html, /Alpha \+ Beta: 15/);
  assert.match(html, /Alpha \(onset\) → Beta \(effective\)/);
  assert.match(html, /is not cause/);
  assert.match(html, /unknown \(no day-level date\): Hidden\. ?2 small groups/);
});

test('asked-shown overlap and order marks small counts and draws no flow or bars (ND-57)', async () => {
  const elements = [{ system: 's', code: 'A', meaning: 'Alpha' }, { system: 's', code: 'B', meaning: 'Beta' }];
  const step = (element) => [{ element, kind: 'onset' }];
  const result = { open: true, elements, any: 7, unordered: 1, sets: { hidden: 0, shown: [{ of: [0, 1], patients: 2, small: true }] },
    paths: { hidden: 0, shown: [{ of: [step(0), step(1)], patients: 2, small: true }] },
    moves: [{ move: [{ element: 0, kind: 'onset' }, { element: 1, kind: 'onset' }], patients: 2, small: true,
      gaps: { under30: 2, under365: 0, more: 0 } }] };
  const html = await render('Sequences.jsx', 'SequenceView', { result });
  assert.match(html, /under 5, do not share/);
  assert.match(html, /data-masked="Hidden"/);
  assert.doesNotMatch(html, /<svg/);
});

test('asked-shown survival marks its figures and draws no curve (ND-57)', async () => {
  const point = { day: 10, survival: 0.9, low: 0.7, high: 0.97, events: 2, censored: 0, atRisk: 18 };
  const result = { open: true, curves: [{ timeKind: 'onset', patients: 20, excluded: { already: 1, unknown: 0 }, points: [point] }] };
  const html = await render('Survival.jsx', 'SurvivalView', { result });
  assert.match(html, /under 5, do not share/);
  assert.match(html, /data-masked="Hidden"/);
  assert.doesNotMatch(html, /<svg/);
});

test('asked-shown strata marks small groups and draws no plot for them (ND-57)', async () => {
  const result = { difference: 0.5, low: 0.1, high: 0.7, withFirst: { patients: 22, both: 20 }, without: { patients: 20, both: 2 } };
  const rows = [{ dimension: 'all', name: 'Everyone', result, unusual: false, small: true },
    { dimension: 'sex', name: 'female', result: null, unusual: false, small: true }];
  const html = await render('Forest.jsx', 'ForestView', { result: { open: true, rows } });
  assert.match(html, /under 5, do not share/);
  assert.match(html, /data-masked="Hidden"/);
  assert.match(html, /Fewer than 20 on a side/);
  assert.doesNotMatch(html, /<svg/);
});

test('asked-shown stability marks its figures (ND-57)', async () => {
  const r = { small: true, difference: 0.5, splits: 20, held: 20, low: 0.3, high: 0.6, both: 38, needed: 2 };
  const html = await render('Stability.jsx', 'StabilityView', { result: { open: true, result: r } });
  assert.match(html, /under 5, do not share/);
  assert.match(html, /data-masked="Hidden"/);
});

test('flow diagram draws one link per step change from the shown paths', async () => {
  const step = (element) => [{ element, kind: 'onset' }];
  const paths = [{ of: [step(0), step(1)], patients: 7 }, { of: [step(0)], patients: 9 }];
  const html = (await render('Sequences.jsx', 'Sankey', { elements: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], paths }))
    .replaceAll('<!-- -->', '');
  assert.equal(html.match(/<path /g).length, 1);
  assert.match(html, /Alpha \(onset\): 16/);
});

test('transition matrix and time heatmap write each number and show hidden gaps', async () => {
  const s = (element) => ({ element, kind: 'onset' });
  const moves = [{ move: [s(0), s(1)], patients: 8, gaps: { under30: 8, under365: 0, more: 0 } },
    { move: [s(1), s(0)], patients: 6, gaps: null }];
  const html = await render('Sequences.jsx', 'Transitions', { elements: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], moves });
  assert.match(html, /rgba\(59, 130, 246, 0\.45\)">8</);
  assert.match(html, /Hidden/);
});

test('pathway comparison shows both groups and says a difference is not cause', async () => {
  const group = { elements: [], any: '<5' };
  const result = { split: { meaning: 'Zeta' }, groups: [group, group] };
  const html = (await render('Sequences.jsx', 'Pathways', { result })).replaceAll('<!-- -->', '');
  assert.match(html, /With Zeta.*Without Zeta/);
  assert.match(html, /is not cause/);
});

test('medication journey names date kinds, never reads a missing record as none, and shows hidden bands', async () => {
  const med = (meaning, code) => [{ system: 's', code, meaning, kind: 'recorded' }];
  const result = { any: 20, unordered: null, hidden: 2, paths: [
    { first: med('Alpha', 'A'), next: med('Beta', 'B'), patients: 9, gaps: null },
    { first: med('Alpha', 'A'), next: null, patients: 7, gaps: null }] };
  const html = (await render('Journeys.jsx', 'JourneyView', { result })).replaceAll('<!-- -->', '');
  assert.match(html, /Alpha \(recorded\)<\/td><td>Beta \(recorded\)/);
  assert.match(html, /No new medication recorded/);
  assert.match(html, /is not proof of none/);
  assert.match(html, />Hidden</);
  assert.equal(html.match(/<path /g).length, 1);
});

test('recurrence shows hidden rows and does not read one day as no return', async () => {
  const states = { within365: null, later: 0, closeOnly: 7, oneDay: 8, unknown: null };
  const html = await render('Journeys.jsx', 'RecurrenceView', { result: { total: 23, states } });
  assert.match(html, /Hidden/);
  assert.match(html, /not\s+proof it did not come back/);
});

test('an asked medication journey marks small counts and keeps small rows off paper', async () => {
  const m = { system: 's', code: 'a', meaning: 'Planted', kind: 'effective' };
  const result = { any: 2, unordered: 0, hidden: 0, paths: [{ first: [m], next: null, patients: 2, gaps: null }] };
  const html = await render('Journeys.jsx', 'JourneyView', { result });
  assert.match(html, /under 5, do not share/);
  assert.match(html, /<tr class="no-print">/);
});

test('repeat encounters shows hidden bands and does not read none recorded as none', async () => {
  const bands = { none: null, one: 7, few: 8, several: null, many: null };
  const html = await render('Journeys.jsx', 'EncounterView', { result: { total: 23, bands } });
  assert.match(html, /Hidden/);
  assert.match(html, /is not proof of none/);
  const open = { none: 2, one: 7, few: 8, several: 6, many: 0 };
  const asked = await render('Journeys.jsx', 'EncounterView', { result: { total: 23, bands: open } });
  assert.match(asked, /under 5, do not share/);
  assert.match(asked, /data-masked="Hidden"/);
});

test('communities name the bridge, say how many pairs were looked at and that it is not cause', async () => {
  const m = (meaning, bridge = false) => ({ system: 's', code: meaning, meaning, bridge });
  const result = { element: { meaning: 'Alpha' }, available: 4, pairs: 6, groups: [[m('Beta'), m('Gamma', true), m('Delta')], [m('Zeta')]] };
  const html = (await render('Pictures.jsx', 'Communities', { result })).replaceAll('<!-- -->', '');
  assert.match(html, /Group of 3: Beta, Gamma \(bridge\), Delta/);
  assert.match(html, /No join shown: Zeta/);
  assert.match(html, /6 pairs looked at/);
  assert.match(html, /Not cause/);
});

test('grouped bars draw no bar for a hidden share', async () => {
  const elements = [{ system: 's', code: 'B', meaning: 'Beta', groups: [{ share: 0.8 }, { share: 0.3 }] },
    { system: 's', code: 'C', meaning: 'Gamma', groups: [{ share: null }, { share: 0.5 }] }];
  const html = (await render('Compare.jsx', 'GroupBars', { titles: ['One', 'Two'], elements })).replaceAll('<!-- -->', '');
  assert.equal(html.match(/<rect /g).length, 3);
  assert.match(html, /One: hidden/);
});

test('group links list only comparable differences and count the hidden ones', async () => {
  const elements = [{ system: 's', code: 'B', meaning: 'Beta', groups: [{ share: 0.8 }, { share: 0.3 }] },
    { system: 's', code: 'C', meaning: 'Gamma', groups: [{ share: null }, { share: 0.5 }] }];
  const html = (await render('Compare.jsx', 'GroupLinks', { titles: ['One', 'Two'], elements })).replaceAll('<!-- -->', '');
  assert.match(html, /1 of 1 comparable/);
  assert.match(html, /1 with a hidden share/);
  assert.match(html, /Beta: higher in One, *80% and 30%/);
  assert.doesNotMatch(html, /Gamma/);
});

test('network comparison draws one network per group and leaves hidden shares out', async () => {
  const elements = [{ system: 's', code: 'B', meaning: 'Beta', groups: [{ share: 0.8 }, { share: 0.3 }] },
    { system: 's', code: 'C', meaning: 'Gamma', groups: [{ share: null }, { share: 0.5 }] }];
  const html = await render('Compare.jsx', 'GroupNetworks', { titles: ['One', 'Two'], elements });
  assert.equal(html.match(/<figure /g).length, 2);
  assert.equal(html.match(/<line /g).length, 2);
  assert.doesNotMatch(html, /Gamma/);
});

test('box plots share a scale, draw no box for a small group and say it is not a normal range', async () => {
  const result = { groups: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], hidden: 0, units: [{ unit: 'mg', groups: [
    { patients: 20, box: { low: 2, q1: 5, median: 10, q3: 15, high: 18 } }, { patients: '<20', box: null }] }] };
  const html = (await render('LabDetail.jsx', 'BoxPlots', { result })).replaceAll('<!-- -->', '');
  assert.equal(html.match(/<rect /g).length, 1);
  assert.match(html, /Beta without Alpha: &lt;20 patients/);
  assert.match(html, /not a normal range/);
});

test('histogram labels open ends and draws no bar for a hidden bin', async () => {
  const units = [{ unit: 'mg', patients: 30, edges: [10, 20], counts: [null, 25, null] }];
  const html = (await render('LabDetail.jsx', 'Histogram', { result: { units } })).replaceAll('<!-- -->', '');
  assert.match(html, /Under 10: hidden/);
  assert.match(html, /20 and above: hidden/);
  assert.equal(html.match(/<rect /g).length, 1);
});

test('binned scatter shows hidden cells and says it is not cause', async () => {
  const result = { labs: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], grids: [
    { xUnit: 'mg', yUnit: null, patients: 30, xEdges: [5], yEdges: [7], grid: [[20, null], [null, 6]] }] };
  const html = await render('LabDetail.jsx', 'ScatterGrid', { result });
  assert.equal(html.match(/>Hidden</g).length, 2);
  assert.match(html, /not cause/);
});

test('treemap sizes boxes by patients and leaves out elements under 5', async () => {
  const e = (code, patients) => ({ system: 's', code, meaning: code, patients });
  const html = (await render('Treemap.jsx', 'Treemap', { elements: [e('Big', 30), e('Small', 10), e('Rare', 4)] }))
    .replaceAll('<!-- -->', '');
  assert.equal(html.match(/<rect /g).length, 2);
  assert.match(html, /width="480"/);
  assert.match(html, /1 elements\s+with fewer than 5/);
  assert.doesNotMatch(html, /Rare/);
});

test('chord view draws one chord per join and nothing without joins', async () => {
  const m = (code) => ({ system: 's', code, meaning: code });
  const groups = [[m('Beta'), m('Gamma')], [m('Zeta')]];
  const html = await render('Pictures.jsx', 'Chord', { groups, joins: [['s|Beta', 's|Gamma']] });
  assert.equal(html.match(/<path /g).length, 1);
  assert.equal(await render('Pictures.jsx', 'Chord', { groups, joins: [] }), '');
});

test('survival table shows points and counts, and no curve for a small group', async () => {
  const point = { day: 30, survival: 0.75, low: 0.5, high: 0.887, events: 5, censored: 0, atRisk: 15 };
  const curves = [{ timeKind: 'onset', patients: 20, excluded: null, points: [point] },
    { timeKind: 'recorded', patients: null, excluded: null, points: [] }];
  const html = (await render('Survival.jsx', 'SurvivalView', { result: { curves } })).replaceAll('<!-- -->', '');
  assert.match(html, /75%/);
  assert.match(html, /50% to 89%/);
  assert.match(html, /Fewer than 20 patients/);
  assert.match(html, /Not cause/);
});

test('forest plot lists each stratum, hides small ones and gives no pooled score', async () => {
  const result = { withFirst: { patients: 40, both: 20 }, without: { patients: 40, both: 10 },
    difference: 0.25, low: 0.04, high: 0.434 };
  const rows = [{ dimension: 'all', name: 'Everyone', result }, { dimension: 'sex', name: 'female', result: null },
    { dimension: 'records', name: 'heaviest users', result, unusual: true }];
  const html = (await render('Forest.jsx', 'ForestView', { result: { rows } })).replaceAll('<!-- -->', '');
  assert.match(html, /25 \(4 to 43\)/);
  assert.match(html, /Hidden: a group is too small/);
  assert.match(html, /Record density: heaviest users<strong> \(unusual\)/);
  assert.equal(html.match(/<circle /g).length, 2);
  assert.doesNotMatch(html, /pooled/i);
});

test('similar patients are listed with links and the limit of the comparison', async () => {
  const similar = [{ patient: 'p 1', overlap: 0.5, shared: ['Alpha'], onlyTheirs: 1, onlyMine: 0 }];
  const result = { batch: 3, elements: 1, compared: 4, similar };
  const html = (await render('Similar.jsx', 'SimilarList', { result })).replaceAll('<!-- -->', '');
  assert.match(html, /href="#\/3\/patients\/p%201"/);
  assert.match(html, /50%/);
  assert.match(html, /not timing, values or outcomes/);
});

test('artifact panel shows counts, hides small groups and gives no verdict', async () => {
  const c = { n: 5, of: 20 };
  const result = { both: c, undated: null, together: { n: 0, of: 0 }, followUp: { withSecond: c, without: c },
    heavy: { all: c, both: c, shareAll: c, shareWithout: null } };
  const html = (await render('LinkChecks.jsx', 'ChecksView', { result })).replaceAll('<!-- -->', '');
  assert.match(html, /5 of 20 \(25%\)/);
  assert.match(html, /hidden \(small group\)/);
  assert.match(html, /no patients/);
  assert.match(html, /not a verdict/);
});

test('stability panel states splits, carrying patients and that halves are not replication', async () => {
  const r = { difference: 0.25, splits: 20, held: 18, low: 0.1, high: 0.4, both: 30, needed: '<5' };
  const html = (await render('Stability.jsx', 'StabilityView', { result: { result: r } })).replaceAll('<!-- -->', '');
  assert.match(html, /18 of 20 splits/);
  assert.match(html, /fewer than 5 of the 30/);
  assert.match(html, /not a replication/);
});

test('delete list shows each batch with a delete button, and nothing is deleted on one click', async () => {
  const html = await render('DeleteBatch.jsx', 'DeleteBatches', { batches: [{ id: 1, name: 'synthea_a' }] });
  assert.match(html, /synthea_a/);
  assert.match(html, /Delete…/);
  assert.doesNotMatch(html, /Delete for good/);
});

test('P9 exit: the Signal view lists the planted link and not the null one', async () => {
  const { generateCohort } = require('../../packages/core/patterns/cohort.js');
  const { startCounts, addPatients, finishCounts } = require('../../packages/core/elements/co-occurrence.js');
  const { signalLinks } = await vite.ssrLoadModule('/src/Explore.jsx');
  const A = { system: 's', code: 'A' };
  for (const [scenario, listed] of [['planted', ['B']], ['null', []]]) {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { patients } = generateCohort({ scenario, patients: 1200, seed });
      const rows = new Map(patients.map((p) => [p.id,
        [p.a.length && A, p.b.length && { system: 's', code: 'B' }].filter(Boolean)]));
      const found = finishCounts(addPatients(startCounts(), rows, A), rows.size);
      const links = signalLinks(found.elements.map((e) => ({ ...e, meaning: e.code })));
      assert.deepEqual(links.map((e) => e.code), listed, `${scenario}, seed ${seed}`);
    }
  }
});

test('investigation state round-trips through the address and drops what it does not know', async () => {
  const { parseState, toHash } = await vite.ssrLoadModule('/src/investigation.js');
  const state = { element: 'http://snomed.info/sct|44/5', linked: 's|B', lens: 'time', mode: 'explore' };
  assert.deepEqual(parseState(toHash(3, state).split('/').slice(3)), state);
  assert.deepEqual(parseState(['%', '', 'nope', 'x']), { element: '', linked: '', lens: 'links', mode: 'signal' });
});

test('investigation shows one lens, the linked element and no Labs lens for a condition', async () => {
  const e = (code) => ({ system: 's', code, meaning: code, identified: true, kind: 'not set', patients: 7 });
  const html = await render('Explore.jsx', 'Picker', { batch: 1, elements: [e('A'), e('B')], selected: 's|A', lens: 'time' });
  assert.match(html, /Linked element/);
  assert.match(html, /aria-pressed="true">Time</);
  assert.doesNotMatch(html, />Labs</);
  assert.equal(html.match(/<section hidden=""/g).length, 3);
});

test('batch-wide views are on Population and no longer on Explore', async () => {
  const e = (code) => ({ system: 's', code, meaning: code, identified: true, kind: 'not set', patients: 7 });
  const elements = [e('A'), e('B')];
  const population = await render('Population.jsx', 'BatchViews', { batch: 1, elements });
  const explore = await render('Explore.jsx', 'Picker', { batch: 1, elements });
  for (const words of [/Show medication journey/, /Show repeat encounters/, /<rect /]) {
    assert.match(population, words);
    assert.doesNotMatch(explore, words);
  }
});

test('a finished count is shown again without counting, and is dropped at sign-out', async () => {
  const api = await vite.ssrLoadModule('/src/api.js');
  const result = { any: 0, paths: [], unordered: 0, hidden: false };
  api.keep(JSON.stringify([1, 'recurrence', 's', 'A', undefined]), { state: 'done', result });
  const props = { batch: 1, element: { system: 's', code: 'A' }, kind: 'recurrence', label: 'Show',
    Result: () => 'kept result' };
  assert.match(await render('Explore.jsx', 'Count', props), /kept result/);
  assert.doesNotMatch(await render('Explore.jsx', 'Count', { ...props, batch: 2 }), /kept result/);
  const real = globalThis.window;
  globalThis.window = { fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }) };
  try {
    await api.call('/api/sign-out', {});
  } finally {
    globalThis.window = real;
  }
  assert.doesNotMatch(await render('Explore.jsx', 'Count', props), /kept result/);
});

test('a link in the table, heatmap or network can be picked only inside an investigation', async () => {
  const { Mode } = await vite.ssrLoadModule('/src/investigation.js');
  const { CoOccurrenceTable } = await vite.ssrLoadModule('/src/Explore.jsx');
  const { Heatmap, Network } = await vite.ssrLoadModule('/src/Pictures.jsx');
  const link = (code) => ({ system: 's', code, meaning: code, both: 9, share: 0.9, baseRate: 0.2 });
  const element = { system: 's', code: 'A', meaning: 'A' };
  const elements = [link('B'), link('C')];
  const result = { element, elements, selected: 10, total: 20, compared: 2 };
  const value = { mode: 'explore', setMode: () => {}, linked: 's|C', pick: () => {} };
  for (const [View, props] of [[CoOccurrenceTable, { result }], [Heatmap, { result }],
    [Network, { element, links: elements }]]) {
    const inside = renderToStaticMarkup(createElement(Mode.Provider, { value }, createElement(View, props)));
    assert.match(inside, /(<button|role="button")[^>]*aria-pressed="false"[\s\S]*(<button|role="button")[^>]*aria-pressed="true"/);
    assert.doesNotMatch(renderToStaticMarkup(createElement(View, props)), /role="button"|aria-pressed="false">(B|C)</);
  }
});

test('one Signal / Explore switch sits above the lenses, and unranked lenses say so', async () => {
  const e = (code) => ({ system: 's', code, meaning: code, identified: true, kind: 'not set', patients: 7 });
  const html = await render('Explore.jsx', 'Picker', { batch: 1, elements: [e('A'), e('B')], mode: 'signal',
    onChange: () => {} });
  assert.equal(html.match(/>Signal</g).length, 1);
  assert.equal(html.match(/it has no ranking/g).length, 2);
});

test('evidence shows each check apart, says not run, and reads a finished count without recounting', async () => {
  const api = await vite.ssrLoadModule('/src/api.js');
  api.finished.clear();
  const element = { system: 's', code: 'A', meaning: 'A' };
  const other = { system: 's', code: 'B', meaning: 'B' };
  const empty = await render('Explore.jsx', 'Evidence', { batch: 1, element, other });
  assert.equal(empty.match(/Not run\./g).length, 5);
  assert.doesNotMatch(empty, /passed/);
  api.keep(JSON.stringify([1, 'co-occurrence', 's', 'A', undefined]), { state: 'done',
    result: { element, selected: 10, total: 20, compared: 1,
      elements: [{ ...other, both: 9, share: 0.9, baseRate: 0.5 }] } });
  const html = (await render('Explore.jsx', 'Evidence', { batch: 1, element, other })).replaceAll('<!-- -->', '');
  assert.match(html, /Patients with both: 9\. Share of the 10 with A: 90%/);
  assert.equal(html.match(/Not run\./g).length, 4);
  assert.doesNotMatch(html, /Heatmap/);
  api.finished.clear();
});

test('evidence saves a draft of exactly the link on screen', async () => {
  const element = { system: 's', code: 'A', meaning: 'A' };
  const other = { system: 's', code: 'B', meaning: 'B' };
  const html = await render('Explore.jsx', 'Evidence', { batch: 1, element, other });
  assert.match(html, /Save as a draft pattern/);
  assert.equal(html.match(/<option /g).length, 1);
  assert.match(html, /is not a test/);
});

test('network adds a picked node’s neighbours under caps and keeps a trail', async () => {
  const link = (code) => ({ system: 's', code, meaning: code, share: 0.9, baseRate: 0.2 });
  const props = { batch: 1, element: link('A'), links: [link('B')] };
  const html = (await render('Explore.jsx', 'GrowingNetwork', { ...props,
    initial: [{ from: 's|B', name: 'B', links: [link('C')] }] })).replaceAll('<!-- -->', '');
  assert.match(html, /Trail: A → B/);
  assert.match(html, />C 90%</);
  const full = await render('Explore.jsx', 'GrowingNetwork', { ...props,
    initial: ['x', 'y', 'z'].map((from) => ({ from, name: from, links: [] })) });
  assert.match(full, /stops at/);
});

test('a picked pathway shows its count and denominator', async () => {
  const of = [[{ element: 0, kind: 'onset' }], [{ element: 1, kind: 'onset' }]];
  const result = { elements: [{ meaning: 'Alpha' }, { meaning: 'Beta' }], any: 40, unordered: 0,
    sets: { shown: [], hidden: 0 }, paths: { shown: [{ of, patients: 10 }], hidden: 0 }, moves: [] };
  const html = (await render('Sequences.jsx', 'SequenceView', { result, initial: JSON.stringify(of) }))
    .replaceAll('<!-- -->', '');
  assert.match(html, /10 of the 40 patients with at least one of these \(25%\)/);
  assert.match(html, /stroke-opacity="0.8"/);
});

test('a saved investigation reopens as its own address', async () => {
  const state = { element: { system: 's', code: 'A' }, linked: { system: 's', code: 'B' }, lens: 'evidence',
    mode: 'explore' };
  const html = await render('Saved.jsx', 'SavedList', { batch: 3,
    investigations: [{ id: 1, name: 'First look', createdAt: '2026-12-21T10:00:00Z', state }] });
  assert.match(html, /href="#\/3\/explore\/s%7CA\/s%7CB\/evidence\/explore"/);
  assert.match(html, /First look/);
});

test('triage labels filter and group the table; statistics order is the default', async () => {
  const { TriageView, arrange } = await vite.ssrLoadModule('/src/Triage.jsx');
  const { CoOccurrenceTable } = await vite.ssrLoadModule('/src/Explore.jsx');
  const link = (code) => ({ system: 's', code, meaning: `Link ${code}`, both: 6, share: 0.6, baseRate: 0.2 });
  const elements = [link('a'), link('b'), link('c')];
  const view = { labels: new Map([['s|a', 'expected'], ['s|b', 'worth a look']]), only: 'all', byLabel: false };
  const codes = (v) => arrange(elements, v).map((e) => e.code).join('');
  assert.equal(codes(view), 'abc');
  assert.equal(codes({ ...view, byLabel: true }), 'bac');
  assert.equal(codes({ ...view, only: 'no label' }), 'c');
  assert.equal(codes({ ...view, labels: new Map(), only: 'expected' }), 'abc');
  const result = { element: link('x'), selected: 10, total: 20, compared: 3, elements };
  const html = renderToStaticMarkup(createElement(TriageView.Provider, { value: { ...view, only: 'expected' } },
    createElement(CoOccurrenceTable, { result })));
  assert.match(html, /2 left out by the label filter/);
  assert.match(html, /Show all/);
  assert.match(html, /Model label, unverified/);
  assert.doesNotMatch(html, /Link b/);
});

test('heatmap and network follow the label filter and say how many are left out', async () => {
  const { TriageView } = await vite.ssrLoadModule('/src/Triage.jsx');
  const { LinkHeatmap, GrowingNetwork } = await vite.ssrLoadModule('/src/Explore.jsx');
  const link = (code) => ({ system: 's', code, meaning: `Link ${code}`, both: 6, share: 0.6, baseRate: 0.2 });
  const elements = [link('a'), link('b')];
  const value = { labels: new Map([['s|a', 'expected']]), only: 'expected', byLabel: false };
  for (const [View, props] of [[LinkHeatmap, { result: { element: link('x'), elements } }],
    [GrowingNetwork, { batch: 1, element: link('x'), links: elements }]]) {
    const html = renderToStaticMarkup(createElement(TriageView.Provider, { value }, createElement(View, props)));
    assert.match(html, /1 of 2 links left out/);
    assert.match(html, /Link a/);
    assert.doesNotMatch(html, /Link b/);
    const none = renderToStaticMarkup(createElement(TriageView.Provider, { value: { ...value, only: 'worth a look' } },
      createElement(View, props)));
    assert.match(none, /Show all/);
  }
});

test('elements insights: tick boxes, codes only in the address, patient ids with their count', async () => {
  const table = await render('Dictionary.jsx', 'ElementTable',
    { elements: [element], ticked: ['http://loinc.org|4548-4'], onTick: () => {} });
  assert.match(table, /type="checkbox"[^>]*checked/);

  const { toHash, fromHash } = await vite.ssrLoadModule('/src/Insights.jsx');
  const keys = ['http://loinc.org|4548-4', 'http://snomed.info/sct|44054006'];
  const hash = toHash(1, 'any', keys);
  assert.equal(hash.split('/').length, 6); // slashes inside a system are encoded
  assert.deepEqual(fromHash(hash), { mode: 'any', keys });
  assert.deepEqual(fromHash('#/1/elements'), { mode: 'both', keys: [] });
  assert.deepEqual(fromHash('#/1/elements/both/%'), { mode: 'both', keys: [] });

  const result = { total: 201, offset: 0, patientIds: ['SYN-001'] };
  const html = await render('Insights.jsx', 'PatientIds', { batch: 1, result, onPage: () => {} });
  assert.match(html, /201 patients/);
  assert.match(html, /href="#\/1\/patients\/SYN-001"/);
  assert.match(html, /Next/);
});

test('comorbidities: all ticked by default, unticked ones stay listed with their counts', async () => {
  const items = [{ system: 'http://snomed.info/sct', code: '1', meaning: 'Placeholder', class: 'other finding', patients: 2 }];
  const draw = (excluded) => render('Insights.jsx', 'Comorbidities', { items, excluded, onChange: () => {} });
  const all = await draw([]);
  assert.match(all, /type="checkbox" checked/);
  assert.match(all, /Select all.*Unselect all/);
  assert.match(all, /2 patients/);
  const none = await draw(items);
  assert.doesNotMatch(none, /checked/);
  assert.match(none, /Placeholder/);
});

test('insights tab: ids and a row per data point, in time order with units', async () => {
  const series = [{
    system: 'http://loinc.org', code: '4548-4', meaning: null, unit: '%', timeKind: 'effective', numeric: true,
    points: [{ patientId: 'SYN-001', time: null, value: 7 }, { patientId: 'SYN-001', time: '2020-03-10', value: 6.4 }],
  }];
  const result = { total: 1, offset: 0, patientIds: ['SYN-001'], series };
  const html = await render('Insights.jsx', 'DataTable', { batch: 1, result, onPage: () => {} });
  assert.match(html, /1 patient</);
  assert.match(html, /href="#\/1\/patients\/SYN-001"/);
  assert.match(html, /2020-03-10.*effective.*6\.4.*%.*No date/);
});

test('insight charts: one chosen patient, small charts 24 at a time, units apart, no date not drawn', async () => {
  const patientIds = Array.from({ length: 25 }, (_, i) => `SYN-${101 + i}`);
  const one = { system: 'http://loinc.org', code: '4548-4', meaning: 'Placeholder', timeKind: 'effective', numeric: true };
  const series = [
    { ...one, unit: '%', points: [{ patientId: 'SYN-101', time: '2020-03-10', value: 6 },
      { patientId: 'SYN-101', time: '2021-03-10', value: 8 }, { patientId: 'SYN-101', time: null, value: 7 }] },
    { ...one, unit: 'mmol/mol', points: [{ patientId: 'SYN-102', time: '2020-05-01', value: 48 }] },
  ];
  const html = await render('InsightCharts.jsx', 'InsightCharts', { patientIds, series });
  assert.match(html, /<option[^>]*>SYN-101<\/option>/);
  assert.match(html, /Placeholder, %, effective time/);
  assert.match(html, /Placeholder, mmol\/mol, effective time/);
  assert.match(html, /2020-03-10 to 2021-03-10\..*6 to 8 %/);
  assert.match(html, /<polyline/);
  assert.match(html, /1 data point with no date, not drawn/);
  assert.match(html, /Showing.*24.*of.*25 patients/);
  assert.doesNotMatch(html, /<small>SYN-125</);
});

test('combined chart: each patient thin, median per year thick, patients behind each point', async () => {
  const { joinPages, yearly } = await vite.ssrLoadModule('/src/InsightCharts.jsx');
  const base = { system: 'http://loinc.org', code: '4548-4', meaning: 'Placeholder', unit: '%',
    timeKind: 'effective', numeric: true };
  const at = (patientId, time, value) => ({ patientId, time, value });
  const series = joinPages([
    { series: [{ ...base, points: [at('A', '2020-01-10', 2), at('A', '2020-02-10', 4), at('A', '2021-02-10', 5)] }] },
    { series: [{ ...base, points: [at('B', '2020-03-10', 9), at('B', null, 1)] }] },
  ]);
  assert.equal(series.length, 1);
  // A's two records in 2020 count once, as 3; the median of 3 and 9 is 6.
  assert.deepEqual(yearly(series[0]),
    [{ year: 2020, patients: 2, median: 6 }, { year: 2021, patients: 1, median: 5 }]);
  const html = await render('InsightCharts.jsx', 'CombinedCharts', { total: 201, series });
  assert.match(html, /All 201 patients/);
  assert.match(html, /class="one"/);
  assert.match(html, /class="median"/);
  assert.match(html, /Patients behind the point/);
  assert.match(html, /1 data point with no date or no number, not drawn/);

  const events = await render('InsightCharts.jsx', 'CombinedCharts',
    { total: 1, series: [{ ...base, unit: null, numeric: false, points: [at('A', '2020-01-10', null)] }] });
  assert.match(events, /Patients with a record/);
  assert.match(events, /<rect/);
  assert.doesNotMatch(events, /class="median"/);
});

test('any-of steps and per-step windows are set in the form and shown (ND-49)', async () => {
  const one = { system: 'http://loinc.org', code: '1' };
  const two = { system: 'http://loinc.org', code: '2' };
  const { definitionFrom } = await vite.ssrLoadModule('/src/Patterns.jsx');
  const rows = [{ picks: ['s|1'] }, { picks: ['s|2', 's|3'], window: '10' }, { picks: ['s|4'], window: '' }];
  assert.deepEqual(definitionFrom(rows, '90', '30'), {
    steps: [{ system: 's', code: '1' }, { anyOf: [{ system: 's', code: '2' }, { system: 's', code: '3' }] }, { system: 's', code: '4' }],
    windowDays: 90, minFollowUpDays: 30, stepWindows: [10, 90],
  });
  assert.equal(definitionFrom([rows[0], rows[2]], '90', '30').stepWindows, undefined);

  const definition = { a: one, via: [{ anyOf: [one, two] }], b: two, stepWindows: [10, 60], windowDays: 60, minFollowUpDays: 90 };
  const version = { id: '1', name: 'Demo', version: 1, definition, hash: 'abcdef0123456789' };
  const list = await render('Patterns.jsx', 'PatternList', { patterns: [version], onEdit() {} });
  for (const text of [/\(LOINC 1 or LOINC 2\)/, /10, then 60/, />Edit</]) assert.match(list, text);
  const form = await render('Patterns.jsx', 'PatternForm', { elements: [element], onSave() {}, editing: version });
  for (const text of [/Or, at step 2/, /value="10"/, /value="60"/]) assert.match(form, text);
  // Absent steps are set, shown and kept when editing.
  const not = { picks: ['s|9'], window: '', absent: true };
  assert.deepEqual(definitionFrom([rows[0], not, rows[2]], '90', '30').steps[1], { absent: { system: 's', code: '9' } });
  const absent = { ...version, definition: { ...definition, absent: [{ after: 0, ...two }] } };
  const shown = await render('Patterns.jsx', 'PatternList', { patterns: [absent], onEdit() {} });
  assert.match(shown, /LOINC 1 then no LOINC 2 then/);
  assert.match(shown, />Edit</);
  const kept = await render('Patterns.jsx', 'PatternForm', { elements: [element], onSave() {}, editing: absent });
  assert.match(kept, /Then not, step 2/);
  assert.match(kept, /checked=""/);
});

test('what comes next: count before saving, base rate beside the share, hidden stays hidden (ND-2)', async () => {
  const next = { system: 'http://loinc.org', code: '3', meaning: 'Demo test', patients: 40, share: 0.5, baseRate: 0.25 };
  const hidden = { ...next, code: '4', patients: null, share: null, baseRate: null };
  const result = { completed: 80, elements: [next, hidden], limits: ['A limit.'] };
  const html = await render('NextSteps.jsx', 'NextList', { result, onAdd() {} });
  for (const text of [/before saving: <strong>80/, /Demo test/, />50\.0%</, />25\.0%</, />hidden</, />Add as a step</, /A limit/]) {
    assert.match(html, text);
  }
  const few = await render('NextSteps.jsx', 'NextList', { result: { completed: '<5', elements: [], limits: [] } });
  assert.match(few, /Too few patients/);
});

test('patients at a step: completed shown first, each id links to the patient, groups name their step', async () => {
  const step = (code) => ({ system: 'http://loinc.org', code });
  const html = await render('StepPatients.jsx', 'StepList', {
    batch: 7, steps: [step('1'), step('2')], groups: [[['SYN-1', 'no B recorded']], [['SYN-2', 'B after A']]],
  });
  for (const text of [/Completed every step \(1 patients\)/, /Stopped at step 1: LOINC 1/, /#\/7\/patients\/SYN-2/]) {
    assert.match(html, text);
  }
});

test('compare groups: one column per group, a hidden group stays hidden (ND-2)', async () => {
  const shown = { name: 'with', patients: 40, completed: 10, share: 0.25, interval: { low: 0.14, high: 0.4 } };
  const hidden = { name: 'without', patients: null, completed: null, share: null, interval: null };
  const result = { by: 'element', groups: [shown, hidden], limits: ['A limit.'] };
  const html = await render('CompareGroups.jsx', 'GroupTable', { result });
  for (const text of [/With the element/, /Without the element/, />25\.0%</, /14\.0% to 40\.0%/, />hidden</, /A limit/]) {
    assert.match(html, text);
  }
});

test('population overview: totals, age and sex, hidden stays hidden (ND-2)', async () => {
  const spread = { average: 50.5, q1: 35, median: 50, q3: 65, range: [25, 76] };
  const result = {
    patients: 60, records: 90, first: '2019-01-01', last: '2020-06-01', recordsPerPatient: spread, age: spread,
    ageKnown: [{ name: 'known', patients: 60 }], sex: [{ name: 'female', patients: 55 }, { name: 'male', patients: null }],
  };
  const html = await render('PopulationOverview.jsx', 'OverviewView', { result });
  for (const text of [/Patients: 60/, /Range 25 to 76/, />female</, />hidden</]) assert.match(html, text);
  assert.match(await render('PopulationOverview.jsx', 'OverviewView', { result: { patients: '<5' } }), /Fewer than 5/);
});

test('population heatmaps: shares by group, pairs and years, hidden stays hidden (ND-2)', async () => {
  const columns = { age: [{ name: '65 and over', patients: 40 }], sex: [{ name: 'female', patients: 20 }, { name: 'male', patients: null }] };
  const rows = [{ ...element, meaning: 'Placeholder', kind: 'diagnosis', patients: 30,
    age: [{ name: '65 and over', patients: 30, share: 0.75 }],
    sex: [{ name: 'female', patients: 10, share: 0.5 }, { name: 'male', patients: null, share: null }] }];
  const list = [{ ...element, code: 'a', meaning: 'First', patients: 30 }, { ...element, code: 'b', meaning: 'Second', patients: 20 }];
  const conditions = { list, pairs: [[30, null], [null, 20]], years: { columns: ['2020'], rows: [[30], [null]] } };
  const html = await render('PopulationHeatmaps.jsx', 'HeatmapsView', { result: { columns, rows, conditions } });
  for (const words of [/By age band/, /30 \(75%\)/, /By sex/, /male hidden/, /Condition by condition/, /Condition by year/, /Hidden/]) {
    assert.match(html, words);
  }
  assert.match(await render('PopulationHeatmaps.jsx', 'HeatmapsView', { result: { columns: { age: [], sex: [] }, rows: [], conditions: null } }), /Fewer than 5/);
});

test('element detail: splits, goes with, values and treatments, hidden stays hidden (ND-2)', async () => {
  const other = { ...element, code: 'o', meaning: 'Other', patients: 20, share: 0.5, baseRate: 0.25 };
  const result = {
    element: { ...element, meaning: 'Chosen' }, patients: 40, age: [{ name: 'unknown', patients: null }],
    sex: [{ name: 'female', patients: 40 }], goesWith: [other], treatments: [], years: [{ name: '2020', patients: 40 }],
    values: { units: [{ unit: 'mg', patients: null, low: 5, median: 15, high: 26 }], hiddenUnits: 1,
      range: { judged: 30, above: { patients: 8, share: 8 / 30 }, below: { patients: null, share: null } } },
  };
  const html = await render('ElementDetail.jsx', 'DetailView', { result });
  for (const words of [/Patients with Chosen: 40/, /Hidden/, /Other/, /50%/, /5th from highest/, /above\s+range 8 \(27%\)/, /Nothing can be listed/]) {
    assert.match(html, words);
  }
  assert.match(await render('ElementDetail.jsx', 'DetailView', { result: { element, patients: '<5' } }), /Fewer than 5/);
});

test('similar group: chips become a request, and each listed patient says why', async () => {
  const { requestOf } = await vite.ssrLoadModule('/src/SimilarGroup.jsx');
  const chips = [{ system: 's', code: 'a' }, { system: 's', code: 'b', exclude: true }];
  const has = (code, more) => ({ lens: 'diagnosis', system: 's', code, ...more });
  const asked = (more) => requestOf({ mode: 'all', k: 2, overlap: 60, chips, ...more });
  assert.equal(asked({ chips: [] }), null);
  assert.deepEqual(asked(), { mode: 'all', features: [has('a'), has('b', { exclude: true })] });
  assert.equal(asked({ mode: 'atLeast', k: 5 }).k, 1);
  assert.equal(asked({ mode: 'atLeast', chips: [chips[1]] }).mode, 'all');
  assert.deepEqual(asked({ mode: 'profile' }).features,
    [{ lens: 'profile', elements: [{ system: 's', code: 'a' }], overlap: 0.6 }, has('b', { exclude: true })]);
  const feature = { ...has('a'), meaning: 'Placeholder' };
  const result = { batch: 1, features: [feature], patients: 30, batchPatients: 60, list: [{ id: 'p1', matched: [0], overlap: 0.5 }] };
  const html = await render('SimilarGroup.jsx', 'GroupView', { result });
  for (const words of [/30 of 60 patients match/, /#\/1\/patients\/p1/, /Placeholder/, /overlap 50%/, /first 1 of 30/]) {
    assert.match(html, words);
  }
  assert.match(await render('SimilarGroup.jsx', 'GroupView', { result: { patients: '<5' } }), /Fewer than 5/);
});

test('similar group comorbidities: group beside batch, counts and combinations, hidden stays hidden (ND-2)', async () => {
  const other = { system: 's', code: 'b', meaning: 'Other', group: 'diagnosis' };
  const result = {
    comorbidities: [{ ...other, patients: 15, share: 0.75, batchPatients: 20, batchShare: 0.5 }],
    perPatient: [{ name: '0', patients: 12 }, { name: '1', patients: null }],
    combinations: [{ elements: [other], patients: 12, share: 0.6 }, { elements: [], patients: 8, share: 0.4 }],
  };
  const html = await render('SimilarComorbidities.jsx', 'Comorbidities', { result });
  for (const words of [/Group share/, /75%/, /50%/, /Hidden/, /No other diagnosis recorded/, /60%/]) assert.match(html, words);
  const none = await render('SimilarComorbidities.jsx', 'Comorbidities', { result: { ...result, comorbidities: [], combinations: [] } });
  assert.match(none, /Nothing can be listed/);
  assert.match(none, /No combination can be shown/);
});

test('lab chips become features, and the Labs tab shows the group (row P13.9)', async () => {
  const { labFeature, labText } = await vite.ssrLoadModule('/src/SimilarLabs.jsx');
  const labs = [{ system: 's', code: 'n', meaning: 'Sample' }, { system: 's', code: 'm', meaning: 'Other' }];
  const form = { lens: 'labValue', chosen: ['s|n'], pick: 'latest', is: 'high', min: '5', max: '', unit: ' mg ' };
  const band = labFeature(labs, form);
  assert.deepEqual(band, { lens: 'labValue', ...labs[0], unit: 'mg', pick: 'latest', min: 5 });
  assert.equal(labText(band), 'latest Sample from 5 (mg)');
  assert.equal(labFeature(labs, { ...form, min: '' }), null);
  assert.equal(labFeature(labs, { ...form, lens: 'labCombination' }), null);
  const { requestOf } = await vite.ssrLoadModule('/src/SimilarGroup.jsx');
  const asked = requestOf({ mode: 'profile', k: 1, overlap: 50, chips: [band] });
  assert.deepEqual(asked.features, [{ lens: 'labValue', system: 's', code: 'n', unit: 'mg', pick: 'latest', min: 5 }]);
  const lab = {
    ...labs[0], patients: null, matchedOn: true, hiddenUnits: 1,
    units: [{ unit: 'mg', patients: 20, low: 1, median: 2, high: 3 }],
    range: { judged: 30, above: { patients: 15, share: 0.5 }, below: { patients: null, share: null } },
  };
  const html = (await render('SimilarLabs.jsx', 'Labs', { result: { labs: [lab] } })).replaceAll('<!-- -->', '');
  for (const words of [/A hidden number of/, /above 15 \(50%\)/, /below Hidden/, /used to match/, /too few patients/]) {
    assert.match(html, words);
  }
});

test('trend and crossing chips, trend mix and lines with a median (row P13.11)', async () => {
  const { labFeature, labText } = await vite.ssrLoadModule('/src/SimilarLabs.jsx');
  const labs = [{ system: 's', code: 'n', meaning: 'Sample' }];
  const form = { chosen: ['s|n'], unit: 'mg', trend: 'rising', to: 'back', min: '', max: '' };
  assert.equal(labText(labFeature(labs, { ...form, lens: 'labTrend' })), 'Sample rising (mg)');
  assert.equal(labText(labFeature(labs, { ...form, lens: 'labCrossing' })), 'Sample came back into range');
  const lab = {
    ...labs[0], patients: 5, units: [], hiddenUnits: 0, range: null,
    trends: [{ unit: 'mg', judged: 5, rising: 5, falling: 0, steady: 0, swinging: null }],
    charts: [{ unit: 'mg', timeKind: 'effective', medians: [[2020, 1], [2021, 3]], lines: [[[2020, 1], [2021, 3]]] }],
  };
  const html = (await render('SimilarLabs.jsx', 'Labs', { result: { labs: [lab] } })).replaceAll('<!-- -->', '');
  for (const words of [/rising 5/, /swinging hidden/, /effective dates, mg/, /points="0,100 600,0"/]) assert.match(html, words);
});

test('age and sex chip text and tab, hidden stays hidden (row P13.12)', async () => {
  const { ageSexText } = await vite.ssrLoadModule('/src/SimilarAge.jsx');
  assert.equal(ageSexText({ sex: 'female', band: 'under 40' }), 'sex female, age under 40');
  const shown = { name: 'female', patients: 10, share: 0.5, batchPatients: 20, batchShare: 0.25 };
  const hidden = { name: 'unknown', patients: null, share: null, batchPatients: null, batchShare: null };
  const html = await render('SimilarAge.jsx', 'AgeSex', { result: { demographics: { sex: [shown, hidden], age: [] } } });
  for (const words of [/female/, /50%/, /25%/, /Hidden/]) assert.match(html, words);
});

test('treatment, sequence and timing chips, and the Treatments tab (row P13.14)', async () => {
  const { eventFeature, eventText } = await vite.ssrLoadModule('/src/SimilarTreatments.jsx');
  const elements = [{ system: 's', code: 'a', meaning: 'Alpha' }, { system: 's', code: 'b', meaning: 'Beta' }];
  const form = { first: 's|a', second: 's|b', within: '30', min: '40', max: '50' };
  assert.equal(eventText(eventFeature(elements, { ...form, lens: 'sequence' })), 'Alpha then Beta, each within 30 days');
  assert.equal(eventText(eventFeature(elements, { ...form, lens: 'ageAtFirst' })), 'Alpha first recorded at age 40 to 50');
  assert.equal(eventFeature(elements, { ...form, lens: 'ageAtFirst', min: '' }), null);
  const { requestOf } = await vite.ssrLoadModule('/src/SimilarGroup.jsx');
  const chip = eventFeature(elements, { ...form, lens: 'sequence', within: '' });
  assert.deepEqual(requestOf({ mode: 'all', chips: [chip] }).features,
    [{ lens: 'sequence', elements: [{ system: 's', code: 'a' }, { system: 's', code: 'b' }] }]);
  const treatments = {
    given: [{ ...elements[0], patients: 10, share: 0.5, batchPatients: 12, batchShare: 0.2 }],
    order: { paths: [{ first: [elements[0]], next: null, patients: 7 }] },
  };
  const html = await render('SimilarTreatments.jsx', 'Treatments', { result: { treatments } });
  for (const words of [/Alpha/, /50%/, /No other recorded/]) assert.match(html, words);
  const none = await render('SimilarTreatments.jsx', 'Treatments', { result: { treatments: { given: [], order: null } } });
  assert.match(none, /Nothing can be listed/);
});

test('a row can require or exclude; the trail keeps sizes and goes back (row P13.15)', async () => {
  const { trailWith } = await vite.ssrLoadModule('/src/SimilarTrail.jsx');
  const one = trailWith([], { id: 'a', size: 30, text: 'All: Alpha' });
  assert.equal(trailWith(one, { id: 'a', size: 30 }), one);
  assert.equal(trailWith(one, { id: 'a', size: 31, text: 'All: Alpha' }).length, 1);
  const two = trailWith(one, { id: 'b', size: '<5', text: 'All: Alpha, Beta' });
  const html = (await render('SimilarTrail.jsx', 'Trail', { steps: two })).replaceAll('<!-- -->', '');
  assert.match(html, /All: Alpha: 30 patients/);
  assert.match(html, /fewer than 5 patients/);
  assert.equal(html.match(/Go back to here/g).length, 1);
  const { requestOf } = await vite.ssrLoadModule('/src/SimilarGroup.jsx');
  const chips = [{ system: 's', code: 'a' }, { system: 's', code: 'b', require: true }];
  const asked = requestOf({ mode: 'atLeast', k: 2, chips });
  assert.equal(asked.k, 1);
  assert.equal(asked.features[1].require, true);
  const { GroupActions, RowActions } = await vite.ssrLoadModule('/src/SimilarActions.jsx');
  const drawn = renderToStaticMarkup(createElement(GroupActions.Provider, { value: {} },
    createElement(RowActions, { chip: { system: 's', code: 'a', meaning: 'Alpha' } })));
  assert.match(drawn, /Require Alpha/);
  assert.match(drawn, /Exclude Alpha/);
});

test('split: the choice becomes a request, and sides stand beside each other (row P13.16)', async () => {
  const { splitOfValue } = await vite.ssrLoadModule('/src/SimilarSplit.jsx');
  assert.equal(splitOfValue(''), null);
  assert.deepEqual(splitOfValue('["sex"]'), { by: 'sex' });
  assert.deepEqual(splitOfValue('["flag","s","n"]'), { by: 'flag', system: 's', code: 'n' });
  const split = {
    by: 'sex', sides: [{ name: 'female', patients: 15 }, { name: 'male', patients: null }],
    rows: [{ system: 's', code: 'a', meaning: 'Alpha', group: 'diagnosis',
      cells: [{ patients: 10, share: 2 / 3 }, { patients: null, share: null }] }],
  };
  const html = (await render('SimilarSplit.jsx', 'SplitView', { result: { split } })).replaceAll('<!-- -->', '');
  for (const words of [/female \(15\)/, /male \(hidden\)/, /10 \(67%\)/, /Hidden/]) assert.match(html, words);
});

test('starting from a patient takes their diagnoses and findings, not their labs (row P13.15)', async () => {
  const { theirElements } = await vite.ssrLoadModule('/src/SimilarGroup.jsx');
  const item = (code, kind) => ({ system: 's', code, kind, meaning: code });
  const found = theirElements(
    { conditions: [{ class: 'x', elements: [item('a'), item('b')] }] },
    { elements: [item('n', 'investigation'), item('f', 'finding')] });
  assert.deepEqual(found.map((e) => e.code), ['a', 'b', 'f']);
});

test('heatmap: a square for each recorded element, with its name (row P13.17)', async () => {
  const heatmap = { elements: [{ system: 's', code: 'a', meaning: 'Alpha' }], patients: [{ id: 'p 1', has: [0] }, { id: 'p2', has: [] }] };
  const html = (await render('SimilarHeatmap.jsx', 'Heatmap', { result: { batch: 2, patients: 9, heatmap } })).replaceAll('<!-- -->', '');
  for (const words of [/Alpha recorded/, /No record of Alpha/, /#\/2\/patients\/p%201/, /first 2 of 9/]) assert.match(html, words);
});

test('saved views come back as chips, and draft a pattern (row P13.18)', async () => {
  const { stateOf, startsOf, patternOf } = await vite.ssrLoadModule('/src/SimilarSaved.jsx');
  const { requestOf } = await vite.ssrLoadModule('/src/SimilarGroup.jsx');
  const elements = [{ system: 's', code: 'a', meaning: 'Alpha' }, { system: 's', code: 'b', meaning: 'Beta' }];
  const [a, b] = elements.map(({ system, code }) => ({ system, code }));
  const saved = { mode: 'all', features: [
    { lens: 'profile', elements: [a], overlap: 0.6 }, { lens: 'sequence', elements: [a, b], within: 30 },
    { lens: 'diagnosis', ...b, require: true },
  ] };
  const state = stateOf(saved, elements);
  assert.equal(state.chips[0].meaning, 'Alpha');
  // Round trip: what is opened asks for the same group.
  assert.deepEqual(requestOf(state), saved);
  assert.equal(stateOf({ ...saved, split: { by: 'age' } }, elements).splitBy, '["age"]');
  const [first, order] = startsOf(state.chips);
  assert.equal(patternOf(first, null, 1), null);
  assert.deepEqual(patternOf(order, null, 1),
    { name: 'Alpha then Beta', foundIn: 1, definition: { steps: [a, b], windowDays: 30 } });
  const html = await render('SimilarSaved.jsx', 'Brief', { result: { patients: '<5' } });
  assert.match(html, /Fewer than 5/);
});

test('discovered chains: listed with counts, hidden stays hidden, and one opens in the form (ND-2)', async () => {
  const step = (code) => ({ system: 'http://loinc.org', code, meaning: null });
  const chains = [{ steps: [step('1'), step('2'), step('3')], patients: 12 }, { steps: [step('2'), step('3')], patients: null }];
  const html = await render('Discover.jsx', 'ChainList', { result: { chains, windowDays: 30, limits: ['Demo limit'] }, onOpen() {} });
  for (const text of [/LOINC 1\) then/, />12</, />hidden</, /Open in the form/, /Demo limit/]) assert.match(html, text);
  const { draftOf } = await vite.ssrLoadModule('/src/Discover.jsx');
  const draft = draftOf(chains[0], 30);
  assert.deepEqual([draft.a.code, draft.via.map((v) => v.code), draft.b.code], ['1', ['2'], '3']);
  const form = await render('Patterns.jsx', 'PatternForm', { elements: [element], onSave() {}, draft });
  for (const text of [/Then, step 3/, /value="30"/, />Save pattern</]) assert.match(form, text);
});

test('runs side by side: newest of each version and batch, hidden stays hidden (ND-2)', async () => {
  const a = { system: 'http://loinc.org', code: '1' };
  const run = (id, version, batch) => ({
    id, version, batch, batchName: `b${batch}`, discovery: batch === '1', createdAt: '2026-12-22T00:00:00Z',
    result: {
      definition: { a, b: { ...a, code: '2' }, windowDays: 90, minFollowUpDays: 90 }, patientsWithA: 40,
      counts: { 'B after A': '<5' }, share: null, interval: null, funnel: [40, '<5'],
    },
  });
  const { firstPick } = await vite.ssrLoadModule('/src/CompareRuns.jsx');
  assert.deepEqual(firstPick([run('5', 2, '1'), run('4', 2, '1'), run('3', 1, '1'), run('2', 1, '2')]), ['5', '3', '2']);
  const html = await render('CompareRuns.jsx', 'RunTable', { runs: [run('5', 2, '1'), run('2', 1, '2')] });
  for (const text of [/Run (<!-- -->)?5/, /b1 \(found here, not a test\)/, />hidden</, /&lt;5/, /Patients reaching step 2/]) {
    assert.match(html, text);
  }
});

test('disease burden: sizes and combinations, hidden stays hidden (ND-2)', async () => {
  const result = {
    perPatient: [{ name: '1', patients: 12 }, { name: '2', patients: null }],
    combinations: [{ elements: [{ system: 's', code: '1', meaning: 'Demo one' }, { system: 's', code: '2' }], patients: 7 }],
  };
  const html = await render('PopulationBurden.jsx', 'BurdenView', { result });
  for (const text of [/>12</, />hidden</, /Demo one \+ s 2/, />7</]) assert.match(html, text);
  const none = await render('PopulationBurden.jsx', 'BurdenView', { result: { perPatient: null, combinations: [] } });
  assert.match(none, /Fewer than 5/);
});

test('lab summary: one row per unit, shares and trends, hidden stays hidden (ND-2, ND-6)', async () => {
  const lab = {
    system: 's', code: '1', meaning: 'Demo test', unit: null, patients: 20,
    range: { judged: 10, above: { patients: 5, share: 0.5 }, below: { patients: null, share: null } },
    trends: [{ name: 'rising', patients: 12 }, { name: 'steady', patients: null }],
  };
  const html = await render('PopulationLabs.jsx', 'LabSummaryView', { result: { tests: [lab] } });
  for (const text of [/Demo test/, /no unit/, /5 \(50\.0%\)/, />hidden</, />12</]) assert.match(html, text);
  assert.match(await render('PopulationLabs.jsx', 'LabSummaryView', { result: { tests: [] } }), /No numeric result/);
});

test('data coverage: gaps listed, hidden stays hidden (ND-2)', async () => {
  const result = { patients: 60, gaps: [{ name: 'No record with a date', patients: null }, { name: 'No diagnosis recorded', patients: 9 }] };
  const html = await render('PopulationCoverage.jsx', 'CoverageView', { result });
  for (const text of [/No record with a date/, />hidden</, />9</, /does not mean/]) assert.match(html, text);
});

test('research library: templates under their mission (row P16.5)', async () => {
  const templates = [{ id: 'a', version: 2, title: 'Mine', question: 'Who?', mission: 'describe', own: true }];
  const html = await render('Research.jsx', 'Library', { templates });
  assert.match(html, /<h2>Describe<\/h2>/);
  assert.match(html, /yours, version 2/);
  assert.doesNotMatch(html, /Compare/);
});

test('research setup: the request carries only template fields and the criteria; hidden stays hidden (row P16.6)', async () => {
  const { requestOf } = await vite.ssrLoadModule('/src/ResearchSetup.jsx');
  const template = { id: 'a', own: true, slots: [{ name: 'c', label: 'C' }], cohort: { include: ['c'], exclude: [] }, parameters: {} };
  const values = { picks: { c: 's|1' }, ageMin: '18', ageMax: '', sex: [], from: '', to: '', followUp: '30' };
  const made = requestOf(template, values, [{ system: 's', code: '1' }]);
  assert.deepEqual([made.template.own, made.template.cohort.age, made.elements.c], [undefined, { min: 18 }, { system: 's', code: '1' }]);
  assert.equal(requestOf(template, { ...values, picks: {} }, []), null);
  const result = { eligible: 9, of: 20, runnable: true, left: [{ name: 'age', patients: null }], coverage: [], followUp: [] };
  const html = await render('ResearchSetup.jsx', 'FeasibilityView', { result });
  assert.match(html, /9 of 20/);
  assert.match(html, /hidden/);
});

test('research run: criteria, denominator, steps and limits are shown (row P16.7)', async () => {
  const result = {
    batch: 1, template: { id: 'p', version: 1 }, elements: { c: { system: 's', code: '1' } }, parameters: { minFollowUpDays: 90 },
    cohort: { include: ['c'], exclude: [], dates: { from: '2020-01-01' } }, limits: ['Demo only.'],
    feasibility: { eligible: 9, of: 20, runnable: true, left: [], coverage: [], followUp: [] },
    steps: [{ op: 'coverage', result: { patients: 9, gaps: [] } }],
  };
  const html = await render('ResearchResult.jsx', 'RunView', { result });
  for (const text of [/version 1/, /Must have recorded: c/, /9 of 20/, /Step 1: Data coverage/, /Demo only/, /choose who is eligible/]) {
    assert.match(html, text);
  }
});

test('agentic start: says what is sent and the limits, and cannot start unconfirmed', async () => {
  const plan = {
    ready: true, provider: 'openrouter', model: 'demo/model', limits: { operations: 12, calls: 15 }, objective: 'Look',
    sends: ['Your objective'], neverSends: ['Patient rows or ids'],
  };
  const html = await render('Agentic.jsx', 'AgenticStart', { plan, onStart() {} });
  assert.match(html, /demo\/model/);
  assert.match(html, /At most 15 model calls and 12 operations/);
  assert.match(html, /patient rows or ids/);
  assert.match(html, /<button class="primary" disabled="">Start run/);
  assert.match(await render('Agentic.jsx', 'AgenticStart', { plan: { ...plan, ready: false } }), /AI is off/);
});

test('agentic run: steps in plain words, cancel while going, next step or auto when stopped', async () => {
  const run = {
    id: '1', objective: 'Look', model: 'demo/model', state: 'running', steps: [
      { number: 1, operation: 'inspect', outcome: 'done', reason: 'first', calls: 0, view: { population: { patients: 40 } } },
      { number: 2, operation: 'element', outcome: 'done', reason: 'common', calls: 1, arguments: { element: { system: 's', code: '1' } },
        view: { runs: [{ withheld: 'This group is too small to analyse' }] } },
      { number: 3, operation: null, outcome: 'refused', reason: 'That operation is not on the list', calls: 1 },
    ],
  };
  const html = await render('AgenticRun.jsx', 'RunSteps', { run, names: new Map([['s|1', 'Demo']]) });
  assert.match(html, /40 patients/);
  assert.match(html, /Demo \(s 1\)/);
  assert.match(html, /Model’s reason, unverified: <!-- -->common|Model’s reason, unverified: common/);
  assert.match(html, /nothing ran/);
  assert.match(html, />Stop</);
  assert.doesNotMatch(html, />Next step</);
  assert.match(html, /1\. Plan[\s\S]*2\. Run steps[\s\S]*3\. Output[\s\S]*4\. Conclusion/);
  const done = await render('AgenticRun.jsx', 'RunSteps', { names: new Map(), run: { ...run, state: 'done',
    steps: [...run.steps, { number: 4, outcome: 'finished', reason: 'Nothing stands out', calls: 1 }] } });
  assert.match(done, /Model’s conclusion, unverified[\s\S]*Nothing stands out/);
  const stopped = await render('AgenticRun.jsx', 'RunSteps', { run: { ...run, state: 'failed' }, names: new Map() });
  assert.match(stopped, />Next step</);
  assert.doesNotMatch(stopped, />Stop</);
  const paused = await render('AgenticRun.jsx', 'RunSteps', { run: { ...run, state: 'paused' }, names: new Map() });
  assert.match(paused, /Paused[\s\S]*>Next step<[\s\S]*>Run the rest automatically</);
});

test('agentic ledger: evidence, checks, limits, ways into the tabs and a draft pattern', async () => {
  const side = (code) => ({ system: 's', code, name: `Name ${code}` });
  const found = {
    run: 3, number: 4, fromStep: 2, status: 'candidate', operation: 'sequences', parameters: { include: [{ system: 's', code: '1' }] },
    question: 'Is it so?', note: 'seen', limits: ['Order is not cause.'], checks: [{ name: 'Denominator', state: 'met', detail: 'd' }],
    result: { runs: [{ patients: 40, steps: [{ operation: 'sequences', windowDays: 30, chains: [{ steps: [side('1'), side('2')], patients: '<5' }] }] }] },
  };
  const ledger = { discoveries: [found], ranking: 'Ranked.', tried: [{ run: 3, ran: 2, refused: 1, deadEnds: 1 }] };
  const html = await render('AgenticLedger.jsx', 'LedgerView', { batch: 7, ledger, onStatus() {} });
  for (const text of [/unverified/, /Denominator/, /Order is not cause/, /Open in Explore/, /Save draft pattern/,
    /&lt;5 patients/, /1 dead end/, /Set status/]) assert.match(html, text);
  assert.match(await render('AgenticLedger.jsx', 'LedgerView', { batch: 7, ledger: { ...ledger, discoveries: [], tried: [] } }),
    /No discoveries saved yet/);
});

test('patients behind a count: links to each page and timeline, and paging', async () => {
  const found = { total: 201, offset: 0, patients: ['p 1'] };
  const html = await render('CountPatients.jsx', 'PatientLinks', { batch: 7, found, onPage() {} });
  assert.match(html, /href="#\/7\/patients\/p%201"/);
  assert.match(html, /href="#\/7\/patients\/p%201\/timeline"/);
  assert.match(html, /201 patients/);
  assert.match(html, />Next</);
});

test('research library: grouped and filtered by category (row P18.2)', async () => {
  const templates = [
    { id: 'a', version: 1, title: 'Plain', question: 'q', mission: 'describe' },
    { id: 'b', version: 1, title: 'After', question: 'q', mission: 'describe', category: 'outcomes' },
  ];
  const all = await render('Research.jsx', 'Library', { templates });
  assert.match(all, /<h2>Outcomes research<\/h2>[\s\S]*After[\s\S]*<h2>Describe<\/h2>[\s\S]*Plain/);
  const one = await render('Research.jsx', 'Library', { templates, only: 'outcomes' });
  assert.doesNotMatch(one, /Plain/);
  assert.doesNotMatch(await render('Research.jsx', 'Library', { templates, only: 'none' }), /After/);
  assert.match(await render('Research.jsx', 'Library', { templates, only: 'pathway' }), /No templates in this category/);
});

test('outcomes: the definition is shown, hidden states stay hidden, and an unsafe breakdown says so (row P18.4)', async () => {
  const result = {
    definition: { index: { system: 's', code: '1', meaning: 'Index' }, outcome: { system: 's', code: '2' }, followUpDays: 90 },
    patients: 40, states: [{ name: 'None recorded, follow-up too short', patients: null }], bySex: null,
    byAge: [{ group: 'unknown', recorded: 40 }], limits: ['Only what is recorded.'],
  };
  const html = await render('OutcomesView.jsx', 'OutcomesView', { result });
  for (const text of [/Index \(s 1\)/, /hidden/, /Not shown by sex/, /Only what is recorded/]) assert.match(html, text);
});

test('comparison: two groups side by side, and a withheld one says why (row P18.6)', async () => {
  const element = (code) => ({ system: 's', code });
  const result = {
    definition: { groupA: element('a'), groupB: element('b') }, groups: { a: 30, b: 40, both: 0, neither: 0 },
    conditions: [{ ...element('x'), a: { patients: 20, share: 2 / 3 }, b: { patients: 10, share: 0.25 } }],
    treatments: [], labs: [], outcomes: null, limits: ['Crude counts.'],
  };
  const html = await render('ComparisonView.jsx', 'ComparisonView', { result });
  for (const text of [/Group A/, /20 \(67%\)/, /10 \(25%\)/, /Crude counts/]) assert.match(html, text);
  assert.match(await render('ComparisonView.jsx', 'ComparisonView', { result: { ...result, withheld: 'Too few' } }), /Not shown. Too few/);
});

test('pathway: each row reads in order with its date kind (row P18.8)', async () => {
  const s = (code) => ({ system: 's', code, kind: 'effective' });
  const track = { patients: 30, order: [{ name: 'ordered', patients: 30 }], first: [{ steps: [s('a')], patients: 30 }],
    transitions: [{ steps: [s('a'), s('b')], patients: 30 }] };
  const result = { investigations: track, treatments: { patients: '<5' }, limits: ['Recorded order only.'] };
  const html = await render('CarePathView.jsx', 'CarePathView', { result });
  for (const text of [/a \(effective date\) then /, /Order known: 30/, /Fewer than 5/, /Recorded order only/]) assert.match(html, text);
});

test('trend: years, change between them and hidden counts (row P18.10)', async () => {
  const result = {
    element: { system: 's', code: 'c' }, dateKinds: ['onset'], leftOut: 1, bySex: null, byAge: null,
    periods: [{ year: '2020', recorded: 40, patients: null, share: null, change: null },
      { year: '2021', recorded: 40, patients: 20, share: 0.5, change: 0.25 }],
    limits: ['One batch is not a population.'],
  };
  const html = await render('TrendView.jsx', 'TrendView', { result });
  for (const text of [/hidden/, /\+25 points/, /not given/, /Not shown by sex/, /not a population/]) assert.match(html, text);
});

test('pattern steps read as names when the name is known, and as codes when not', async () => {
  const words = await vite.ssrLoadModule('/src/words.js');
  const code = { system: 'http://snomed.info/sct', code: '59621000' };
  words.learnNames([{ ...code, meaning: 'Hypertension' }]);
  assert.equal(words.stepText(code), 'Hypertension (SNOMED CT 59621000)');
  words.learnNames([]);
  assert.equal(words.stepText(code), 'SNOMED CT 59621000');
});

test('guided report gives the question, the answer, the limits and the review state', async () => {
  const code = (c) => ({ system: 'http://loinc.org', code: c });
  const result = {
    definition: { a: code('1'), b: code('2'), windowDays: 90 }, patientsWithA: 90, share: 0.6,
    interval: { low: 0.5, high: 0.7 }, counts: { 'B after A': 54 }, limits: ['A limit.'],
  };
  const history = {
    runs: [{ id: 1, version: 1, batch: 1, createdAt: '2026-12-22', result }],
    labels: [{ version: 1, label: 'not reviewed' }], reviews: [],
  };
  const html = await render('Guide.jsx', 'Report', { batch: 1, history });
  for (const text of ['within 90 days?', '60.0%', 'A limit.', 'No review of this result yet']) assert.ok(html.includes(text), text);
});

test('ask a question offers several kinds of question', async () => {
  const elements = [{ system: 's', code: '1', meaning: 'One', kind: 'investigation' }];
  const html = await render('Guide.jsx', 'Question', { batch: 1, elements });
  assert.match(html, /Did A lead to B, then C\?/);
  assert.match(html, /Was one test result followed by another\?/);
});

test('a network line opens evidence for the two elements it joins, only inside an investigation', async () => {
  const { Network } = await vite.ssrLoadModule('/src/Pictures.jsx');
  const { Mode } = await vite.ssrLoadModule('/src/investigation.js');
  const link = (code, meaning) => ({ system: 's', code, meaning, share: 0.5, baseRate: 0.2 });
  const props = {
    element: link('A', 'Alpha'), links: [link('B', 'Beta')], added: [{ from: 's|B', links: [link('C', 'Gamma')] }],
  };
  const draw = (value) => renderToStaticMarkup(createElement(Mode.Provider, { value }, createElement(Network, props)));
  const html = draw({ linked: '', pick: () => {}, open: () => {} });
  assert.match(html, /aria-label="Evidence for Alpha and Beta"/);
  assert.match(html, /aria-label="Evidence for Beta and Gamma"/);
  assert.doesNotMatch(draw(null), /Evidence for/);
});


test('a suggested question fills the form and is labelled unverified', async () => {
  const elements = ['1', '2'].map((code) => ({ system: 's', code, meaning: `Name ${code}`, kind: 'condition' }));
  const suggestion = { kind: 'next', days: 30, reason: 'Worth checking.', steps: [{ picks: ['s|2'] }, { picks: ['s|1'] }] };
  const html = await render('Guide.jsx', 'Question', { batch: 1, elements, suggestion });
  for (const text of ['Suggested by a model, unverified', 'Worth checking.', 'value="30"']) assert.ok(html.includes(text), text);
  assert.match(html, /name="e-0-0"[^]*?value="s\|2" selected/);
});

test('suggesting a question says what is sent before sending', async () => {
  const html = await render('Guide.jsx', 'SuggestAsk', { check: { ready: true, elements: 3, model: 'a/b', characters: 900 } });
  assert.match(html, /never patient rows/);
  assert.match(html, /Suggest a question<\/button>/);
});

test('pair counts the owner asked to see are marked, and print masked (row P21.10d)', async () => {
  const side = { system: 's', code: '1', meaning: 'Placeholder' };
  const pairs = [{ diagnosis: side, treatment: { ...side, code: '2' }, followedBy: 1, followedBySmall: true, startedBefore: 7 }];
  const html = await render('PopulationPairs.jsx', 'PairCounts', { pairs });
  assert.equal(html.match(/under 5, do not share/g).length, 1);
  assert.match(html, /data-masked="&lt;5"/);
});

test('element detail shows a small group only when it was asked for, marked (row P21.10f)', async () => {
  const element = { system: 's', code: '1', meaning: 'Placeholder' };
  const row = { name: '2020', patients: 1, small: true };
  const result = { element, patients: 1, small: true, age: [row], sex: [row], goesWith: [], treatments: [],
    years: [row], values: { units: [], hiddenUnits: 0, range: null } };
  const html = await render('ElementDetail.jsx', 'DetailView', { result });
  assert.ok(!/nothing is shown/.test(html));
  assert.equal(html.match(/under 5, do not share/g).length, 4);
});

test('data coverage marks a small gap that was asked for (row P21.11b)', async () => {
  const result = { patients: 9, gaps: [{ name: 'No record with a date', patients: 2, small: true }] };
  const html = await render('PopulationCoverage.jsx', 'CoverageView', { result });
  assert.equal(html.match(/under 5, do not share/g).length, 1);
  assert.match(html, /data-masked="hidden"/);
});

test('disease burden marks small counts that were asked for, with no printed bar (row P21.11d)', async () => {
  const element = { system: 's', code: '1', meaning: 'Placeholder' };
  const result = { perPatient: [{ name: '2', patients: 1, small: true }], combinations: [{ elements: [element], patients: 1, small: true }] };
  const html = await render('PopulationBurden.jsx', 'BurdenView', { result });
  assert.equal(html.match(/under 5, do not share/g).length, 2);
  assert.match(html, /<meter class="noprint"/);
});

test('overview marks small counts that were asked for, and copes with no spread (row P21.11f)', async () => {
  const one = { name: 'female', patients: 1, small: true };
  const result = { patients: 1, small: true, records: 2, first: null, last: null, recordsPerPatient: null, age: null,
    ageKnown: [], sex: [one], byAge: { bands: ['under 30'], sexes: [{ sex: 'female', bands: [] }], conditions: [] } };
  const html = await render('PopulationOverview.jsx', 'OverviewView', { result });
  assert.equal(html.match(/under 5, do not share/g).length, 2);
  assert.match(html, /no spread for fewer than 5 patients/);
});

test('lab summary marks small counts that were asked for (row P21.12b)', async () => {
  const row = { patients: 1, share: 1, small: true };
  const tests = [{ system: 's', code: '1', meaning: 'Placeholder', unit: '%', patients: 1, small: true,
    range: { judged: 1, small: true, above: row, below: { patients: 0, share: 0 } }, trends: [{ name: 'rising', patients: 1, small: true }] }];
  const html = await render('PopulationLabs.jsx', 'LabSummaryView', { result: { tests } });
  assert.equal(html.match(/under 5, do not share/g).length, 4);
});

test('heatmaps mark and leave unshaded the small cells that were asked for (row P21.12d)', async () => {
  const element = { system: 's', code: '1', meaning: 'Placeholder' };
  const columns = { age: [{ name: 'under 40', patients: 9 }], sex: [{ name: 'female', patients: 9 }] };
  const cells = (name) => [{ name, patients: 1, share: 1 / 9, small: true }];
  const rows = [{ ...element, kind: 'diagnosis', age: cells('under 40'), sex: cells('female') }];
  const conditions = { list: [{ ...element, patients: 1, small: true }], pairs: [[1]], years: { columns: ['2020'], rows: [[1]] } };
  const html = await render('PopulationHeatmaps.jsx', 'HeatmapsView', { result: { columns, rows, conditions } });
  assert.equal(html.match(/under 5, do not share/g).length, 5);
  assert.ok(!/rgba/.test(html));
});

test('lab detail marks small counts that were asked for (row P21.12f)', async () => {
  const flags = [{ source: 'none', flag: null, records: 1, patients: 1, small: true }];
  const result = { element: { system: 's', code: 'L', meaning: 'Lab' }, sameName: [],
    units: [{ unit: 'mg', patients: 1, small: true, records: 1, spread: null, flags }] };
  const html = await render('LabDetail.jsx', 'LabDetailView', { result });
  assert.equal(html.match(/under 5, do not share/g).length, 3);
});

test('patient AI summary says what is sent, and a reply is unverified with sources to open (row P21.9)', async () => {
  const check = { ready: true, model: 'a/b', events: 2, leftOut: 1, characters: 900 };
  const before = await render('AiSummary.jsx', 'SendPanel', { check });
  assert.match(before, /No patient id, name, birth date or calendar date is sent/);
  assert.match(before, /1 event will be left out/);
  assert.match(before, /Confirm and send/);
  const sources = [{ ref: 1, system: 's', code: '1', meaning: 'Placeholder', date: null }];
  const line = [{ text: 'Recorded entry here.', refs: [1] }];
  const result = { model: 'a/b', leftOut: 0, sources, summary: line, timeline: [{ ...line[0], date: null }] };
  const html = await render('AiSummary.jsx', 'SummaryResult', { result, batch: 1, patient: 'SYN-001' });
  for (const text of [/unverified/, /\[<!-- -->1<!-- -->\]|\[1\]/, /date unknown/, /aria-expanded="false"/]) assert.match(html, text);
});

test('histogram and scatter mark small counts that were asked for, with no bar or shade (row P21.12h)', async () => {
  const units = [{ unit: 'mg', patients: 23, edges: [10], counts: [3, 20] }];
  const bars = await render('LabDetail.jsx', 'Histogram', { result: { units } });
  assert.equal(bars.match(/under 5, do not share/g).length, 1);
  assert.equal(bars.match(/<rect /g).length, 1);
  const result = { labs: [{ meaning: 'Alpha' }, { meaning: 'Beta' }],
    grids: [{ xUnit: 'mg', yUnit: null, patients: 23, xEdges: [5], yEdges: [7], grid: [[20, 3], [0, 0]] }] };
  const html = await render('LabDetail.jsx', 'ScatterGrid', { result });
  assert.equal(html.match(/under 5, do not share/g).length, 1);
  assert.equal(html.match(/rgba/g).length, 1);
});

test('linked elements mark small counts that were asked for and open no patient list for them (row P21.13b)', async () => {
  const m = (code) => ({ system: 's', code, meaning: code });
  const result = { element: m('A'), selected: 3, total: 30, compared: 1,
    elements: [{ ...m('B'), patients: 2, both: 2, share: 2 / 3, baseRate: 2 / 30 }] };
  const html = await render('Explore.jsx', 'CoOccurrenceTable', { result, batch: '1', initialView: 'explore' });
  assert.equal(html.match(/under 5, do not share/g).length, 4);
  assert.match(html, /data-masked="Hidden"/);
  assert.doesNotMatch(html, /List these patients/);
});

test('before and after marks small parts that were asked for, and prints the whole row hidden (row P21.13d)', async () => {
  const zero = { under30: 0, under365: 0, more: 0, unknown: 0 };
  const rows = [{ system: 's', code: 'B', meaning: 'B', fromKind: 'onset', toKind: 'onset', patients: 12,
    states: { before: 2, same: 0, after: 10, unknown: 0 },
    gaps: { before: { ...zero, under30: 2 }, after: { ...zero, under30: 10 } } }];
  const html = await render('Explore.jsx', 'TimingTable', { result: { element: { meaning: 'A' }, rows } });
  assert.equal(html.match(/under 5, do not share/g).length, 2);
  assert.equal(html.match(/data-masked="Hidden"/g).length, 6);
});

test('recorded again marks small counts that were asked for (row P21.13f)', async () => {
  const states = { within365: 2, later: 0, closeOnly: 0, oneDay: 10, unknown: 0 };
  const html = await render('Journeys.jsx', 'RecurrenceView', { result: { total: 12, states } });
  assert.equal(html.match(/under 5, do not share/g).length, 1);
  assert.equal(html.match(/data-masked="Hidden"/g).length, 5);
});
