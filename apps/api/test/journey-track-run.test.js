const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runOne } = require('../src/runner.js');
const { readElements } = require('../src/elements.js');
const { withFixture, skip } = require('./journey-db.js');

test('every operation runs on this patient’s elements, masked; others are refused', { skip },
  () => withFixture('journey_run_test', async ({ db, batch, request }) => {
    const path = `/api/batches/${batch}/patients/SYN-001/tracks/run`;
    // The fixture has no names loaded, and only a named element is ever paired (R5).
    await db.query(`INSERT INTO concept (system, code, display)
      SELECT DISTINCT system, code, 'Name of ' || code FROM element_record WHERE code IS NOT NULL ON CONFLICT DO NOTHING`);
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const dx = elements.filter((e) => e.class === 'clinical condition');
    const lab = elements.find((e) => e.kind === 'investigation');
    const runs = [['element_population', [dx[0]]], ['similar_group', [dx[0]]], ['order', [dx[0], lab]],
      ['lab_spread', [lab]], ['outcomes_after', [dx[0], lab]], ['care_path', []], ['count_patients', [lab]]];
    assert.equal((await request(path, { operation: 'lab_spread', elements: [dx[0]] })).status, 400);
    assert.equal((await request(path, { operation: 'count_patients', elements: [{ system: 'x', code: 'y' }] })).status, 400);
    assert.equal((await request(path, { operation: 'check', elements: [] })).status, 400);
    for (const [operation, chosen] of runs) {
      const res = await request(path, { operation, elements: chosen, reveal: true });
      assert.equal(res.status, 202, operation);
      const { job } = await res.json();
      await runOne(db);
      assert.equal((await (await request(`/api/jobs/${job}`)).json()).state, 'done', operation);
    }
  }));
