const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cleanTemplate } = require('./template.js');

const good = {
  id: 'profile', version: 1, title: 'Profile', question: 'Who has it?', mission: 'characterize',
  slots: [{ name: 'condition', label: 'The condition' }], cohort: { include: ['condition'], age: { min: 18 } },
  steps: [{ op: 'overview' }, { op: 'element', slot: 'condition' }], limits: ['Describes records only.'],
};

test('a good template is kept, with defaults filled in', () => {
  const clean = cleanTemplate(good);
  assert.deepEqual(clean.cohort, { include: ['condition'], exclude: [], age: { min: 18, max: 130 } });
  assert.equal(clean.parameters.minFollowUpDays, 90);
  assert.deepEqual(cleanTemplate(clean), clean);
});

test('anything outside the fixed list is refused (ND-46)', () => {
  for (const change of [
    { sql: 'SELECT 1' }, { steps: [{ op: 'query' }] }, { steps: [{ op: 'overview', script: 'x' }] },
    { steps: [{ op: 'constructor' }] }, { steps: [{ op: 'element' }] }, { steps: [{ op: 'labs', slot: 'condition' }] },
    { steps: [] }, { mission: 'predict' }, { version: 0 }, { cohort: { include: ['other'] } },
    { cohort: { include: ['condition'], exclude: ['condition'] } }, { cohort: { dates: { from: '2020-02-30' } } },
    { cohort: { age: { min: 50, max: 40 } } }, { parameters: { owner: 'ben' } },
  ]) assert.throws(() => cleanTemplate({ ...good, ...change }), undefined, JSON.stringify(change));
});

test('a template may name one of the four categories and no other (row P18.1)', () => {
  const base = { id: 'a', version: 1, title: 't', question: 'q', mission: 'describe', steps: [{ op: 'coverage' }], limits: ['l'] };
  const { cleanTemplate: clean, CATEGORIES } = require('./template.js');
  assert.deepEqual(CATEGORIES, ['outcomes', 'comparison', 'pathway', 'surveillance']);
  assert.equal(clean({ ...base, category: 'pathway' }).category, 'pathway');
  assert.equal(Object.hasOwn(clean(base), 'category'), false);
  assert.throws(() => clean({ ...base, category: 'billing' }), /Unknown category/);
});
