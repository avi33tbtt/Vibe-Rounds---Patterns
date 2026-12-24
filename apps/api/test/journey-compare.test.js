const { test } = require('node:test');
const assert = require('node:assert/strict');
const { journeyBuildJob } = require('../src/journey-build.js');
const { runOne } = require('../src/runner.js');
const { withFixture, skip } = require('./journey-db.js');

const reply = (content) => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }) });

test('fingerprints of saved journeys come with their pairs, only for the owner', { skip },
  () => withFixture('journey_compare_test', async ({ db, batch, other, request }) => {
    const path = `/api/batches/${batch}/journeys/fingerprints`;
    await request('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    const patients = ['SYN-001']; // the fixture holds one patient; pairs are tested in core
    assert.equal((await request(path, { patients })).status, 404);
    for (const patient of patients) {
      await request(`/api/batches/${batch}/patients/${patient}/journey`, { confirm: true, only: 'diagnoses' });
      await runOne(db, { 'ai-journey': journeyBuildJob(async (_url, options) => {
        const { events } = JSON.parse(JSON.parse(options.body).messages[1].content);
        const { ref } = events.find((e) => e.class === 'clinical condition');
        return reply({ diagnoses: [{ ref, state: 'ongoing', text: 'Recorded.', refs: [ref] }] });
      }) });
    }
    assert.equal((await request(path, { patients: [] })).status, 400);
    assert.equal((await request(`/api/batches/${other}/journeys/fingerprints`, { patients })).status, 404);
    const got = await (await request(path, { patients })).json();
    assert.equal(got.aligned.length, 1);
    assert.equal(got.pairs.length, 0);
    assert.deepEqual(got.stale, []);
    assert.ok(got.anchors.length > 0);
  }));
