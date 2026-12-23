const { test } = require('node:test');
const assert = require('node:assert/strict');
const { patientGraph } = require('./patient-graph.js');

const element = (code, cls, kind = 'not set', identified = true) => (
  { system: 's', code, meaning: code, class: cls, kind, identified });
const point = (code, start, kind = 'onset') => ({ system: 's', code, time_start: start, time_kind: kind });
const shown = (graph) => graph.edges.map((e) => `${e.from} ${e.type} ${e.to}`);

test('patient graph: same day, before, and a running treatment marked as background', () => {
  const graph = patientGraph([
    element('dm', 'clinical condition'), element('ckd', 'clinical condition'), element('drug', 'other finding', 'treatment'),
    element('lab', 'other finding', 'investigation'), element('new', 'other finding', 'treatment'),
  ], [
    point('dm', '2020-01-01'), point('ckd', '2022-05-01T10:00:00Z'), point('drug', '2019-01-01', 'recorded'),
    point('lab', '2020-01-01', 'effective'), point('new', '2022-06-01', 'recorded'),
  ]);
  assert.deepEqual(shown(graph), ['s|dm same day s|lab', 's|dm before s|ckd', 's|dm before s|new',
    's|lab before s|ckd', 's|ckd before s|new']);
  assert.equal(graph.nodes.find((n) => n.code === 'drug').background, true);
  assert.equal(graph.nodes.find((n) => n.code === 'new').background, false);
  assert.ok(graph.edges.every((e) => e.source === 'computed from dates'));
});

test('patient graph: no full day or no name means no edge, and two non-conditions are not joined', () => {
  const graph = patientGraph([
    element('dm', 'clinical condition'), element('vague', 'clinical condition'), element('noname', 'clinical condition', 'not set', false),
    element('lab', 'other finding', 'investigation'), element('drug', 'other finding', 'treatment'),
  ], [point('vague', '2020'), point('noname', '2020-01-01'), point('lab', '2020-01-01'), point('drug', '2020-02-01')]);
  assert.deepEqual(graph.edges, []);
  assert.equal(graph.undated, 2);
  assert.equal(graph.nodes.find((n) => n.code === 'vague').day, null);
});

test('patient graph: the preferred time kind is used and named', () => {
  const graph = patientGraph([element('dm', 'clinical condition')],
    [point('dm', '2019-01-01', 'recorded'), point('dm', '2020-01-01', 'onset')]);
  assert.deepEqual([graph.nodes[0].day, graph.nodes[0].timeKind], ['2020-01-01', 'onset']);
});

test('monitored by: only pairs on the approved list, only where both are recorded', () => {
  const sct = 'http://snomed.info/sct';
  const loinc = 'http://loinc.org';
  const element = (system, code, cls, kind = 'not set') => ({ system, code, meaning: code, class: cls, kind, identified: true });
  const diabetes = element(sct, '44054006', 'clinical condition');
  const found = patientGraph([
    diabetes, element(sct, '59621000', 'clinical condition'), element(loinc, '4548-4', 'other finding', 'investigation'),
    element(loinc, '718-7', 'other finding', 'investigation'),
  ], []); // no dates at all
  const link = { from: `${sct}|44054006`, to: `${loinc}|4548-4`, type: 'monitored by', source: 'owner-approved list (demo)' };
  assert.deepEqual(found.edges, [{ ...link, level: 2, gap: null, sources: [link] }]);
  assert.deepEqual(patientGraph([diabetes], []).edges, []);
  const unnamed = { ...diabetes, identified: false };
  assert.deepEqual(patientGraph([unnamed, element(loinc, '4548-4', 'other finding', 'investigation')], []).edges, []);
});

test('one line per pair: strongest level first, all sources kept, gap in days, near and far', () => {
  const graph = patientGraph([
    element('dm', 'clinical condition'), element('near', 'other finding', 'treatment'), element('far', 'other finding', 'treatment'),
    element('visit', 'other finding', 'investigation'),
  ], [point('dm', '2020-01-01'), point('near', '2020-01-31'), point('far', '2020-02-01'), point('visit', '2020-03-01')], [
    { type: 'reason', from: 's|far', to: 's|dm' },
    { type: 'encounter', from: 's|dm', encounter: 'e1' }, { type: 'encounter', from: 's|visit', encounter: 'e1' },
  ]);
  assert.deepEqual(graph.edges.map((e) => [e.from, e.to, e.level, e.gap, e.sources.map((x) => x.type)]), [
    ['s|far', 's|dm', 1, 31, ['reason', 'before']],
    ['s|dm', 's|visit', 3, 60, ['same encounter', 'before']],
    ['s|dm', 's|near', 4, 30, ['before']],
  ]);
});
