const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lifecycleLabel } = require('./label.js');

const verified = { human: 'verified', runId: '3' };

test('draft: no review and no AI assessment', () => assert.equal(lifecycleLabel({ latestRunId: '3' }), 'draft'));
test('AI reviewed: an AI assessment and no human review', () => assert.equal(lifecycleLabel({ ai: 'reviewed' }), 'AI reviewed'));
test('human verified: verified on the latest run', () => {
  assert.equal(lifecycleLabel({ review: verified, latestRunId: '3' }), 'human verified');
});
test('revalidation required: a run newer than the verified one', () => {
  assert.equal(lifecycleLabel({ review: verified, latestRunId: '4' }), 'revalidation required');
});
test('rejected: stays after a newer run', () => {
  assert.equal(lifecycleLabel({ review: { human: 'rejected', runId: '3' }, latestRunId: '4' }), 'rejected');
});
test('needs investigation: the reviewer asked for it', () => {
  assert.equal(lifecycleLabel({ review: { human: 'needs investigation', runId: '3' }, latestRunId: '3' }), 'needs investigation');
});
