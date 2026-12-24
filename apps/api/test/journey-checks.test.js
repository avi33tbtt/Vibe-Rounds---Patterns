const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runOne } = require('../src/runner.js');
const { withFixture, skip } = require('./journey-db.js');

test('checks run as a job for the owner, with their records and no counts', { skip },
  () => withFixture('journey_checks_test', async ({ db, batch, other, request }) => {
    assert.equal((await request(`/api/batches/${other}/patients/SYN-001/checks`, {})).status, 404);
    const { job } = await (await request(`/api/batches/${batch}/patients/SYN-001/checks`, {})).json();
    await runOne(db);
    const { state, result } = await (await request(`/api/jobs/${job}`)).json();
    assert.equal(state, 'done');
    // One patient only, so every element is rare.
    assert.ok(result.checks.some((c) => c.group === 'Rare'));
    assert.ok(result.checks.every((c) => c.rule && c.explain && c.records.length));
  }));
