const { test } = require('node:test');
const assert = require('node:assert/strict');
const { journeyBuildJob } = require('../src/journey-build.js');
const { journeyTracksJob } = require('../src/journey-tracks.js');
const { runOne } = require('../src/runner.js');
const { withFixture, skip } = require('./journey-db.js');

const reply = (content) => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }) });

test('tracks are suggested as a job and read once', { skip },
  () => withFixture('journey_tracks_test', async ({ db, batch, request }) => {
    const base = `/api/batches/${batch}/patients/SYN-001`;
    await request('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    assert.equal((await request(`${base}/tracks`, { confirm: true })).status, 409);
    await request(`${base}/journey`, { confirm: true, only: 'frame' });
    await runOne(db, { 'ai-journey': journeyBuildJob(async (_url, options) => {
      const { events } = JSON.parse(JSON.parse(options.body).messages[1].content);
      return reply({ problems: [{ text: 'Recorded.', refs: [events[0].ref] }], phases: [], noise: [] });
    }) });
    assert.equal((await request(`${base}/tracks`, { confirm: true, shown: ['SYN-001'] })).status, 400);
    const { job, key } = await (await request(`${base}/tracks`, { confirm: true })).json();
    const sent = [];
    await runOne(db, { 'ai-tracks': journeyTracksJob(async (_url, options) => {
      sent.push(JSON.parse(options.body).messages[1].content);
      return reply({ tracks: [{ title: 'Order of care', why: 'It may help.', operation: 'care_path', refs: [] }] });
    }) });
    assert.doesNotMatch(sent.join(), /SYN-001|\b20\d\d-\d\d/);
    assert.equal((await (await request(`/api/jobs/${job}`)).json()).result.ok, true);
    assert.equal((await (await request(`${base}/tracks/${key}`)).json()).tracks.length, 1);
    assert.equal((await request(`${base}/tracks/${key}`)).status, 404);
  }));
