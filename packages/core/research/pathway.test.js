const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BUILT_IN } = require('./builtins.js');
const { expandPathway } = require('./pathway.js');
const { cleanTemplate } = require('./template.js');

const all = BUILT_IN.map(cleanTemplate);
const find = (id, version) => all.find((t) => t.id === id && t.version === version);
const pathway = all.find((t) => t.id === 'condition-pathway');

test('pathway: the steps of its templates, each once, with their limits', () => {
  const { template, includes } = expandPathway(pathway, find);
  assert.deepEqual(template.steps.map((s) => s.op), ['element', 'overview', 'burden', 'heatmaps']);
  assert.deepEqual(includes.map((i) => i.id), ['condition-profile', 'comorbidity']);
  assert.ok(template.limits.some((l) => /not cause/.test(l)));
});

test('pathway: nothing that would drop a criterion or nest is accepted', () => {
  const part = find('condition-profile', 1);
  for (const change of [{ cohort: { ...part.cohort, age: { min: 1, max: 2 } } }, { steps: [{ op: 'template' }] }]) {
    assert.throws(() => expandPathway(pathway, () => ({ ...part, ...change })));
  }
  assert.throws(() => expandPathway(pathway, () => undefined));
  assert.throws(() => expandPathway({ ...pathway, cohort: { include: [], exclude: [] } }, find));
});
