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
