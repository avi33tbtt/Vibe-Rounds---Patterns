const { test } = require('node:test');
const assert = require('node:assert/strict');
const { journeyBuildJob } = require('../src/journey-build.js');
const { runOne } = require('../src/runner.js');
const { withFixture, skip } = require('./journey-db.js');

// Answers each section from the events it was sent. The labs reply is always unusable.
const fake = (sent) => async (_url, options) => {
  const { messages } = JSON.parse(options.body);
  sent.push(messages[1].content);
  const { events } = JSON.parse(messages[1].content);
  const dx = events.find((e) => e.class === 'clinical condition').ref;
  const rx = events.find((e) => e.kind === 'treatment').ref;
  const item = [{ text: 'Recorded.', refs: [dx] }];
  const system = messages[0].content;
  let reply = { problems: item, phases: item, noise: [] };
  if (system.includes('{"diagnoses"')) reply = { diagnoses: [{ ref: dx, state: 'ongoing', text: 'Recorded.', refs: [dx] }] };
  if (system.includes('{"medicines"')) reply = { medicines: [{ ref: rx, forRefs: [dx], text: 'Recorded.' }] };
  if (system.includes('{"labs"')) reply = { nothing: true };
  if (system.includes('{"decisions"')) reply = { decisions: [{ kind: 'start', text: 'A medicine starts.', refs: [rx] }] };
  return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) };
};

test('a journey is made section by section, saved without the refused one, read and deleted', { skip },
  () => withFixture('journey_build_test', async ({ db, batch, other, request }) => {
    const path = `/api/batches/${batch}/patients/SYN-001/journey`;
    await request('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    assert.equal((await request(path, {})).status, 400);
    assert.equal((await request(`/api/batches/${other}/patients/SYN-001/journey`)).status, 404);
    const { job } = await (await request(path, { confirm: true })).json();
    const sent = [];
    await runOne(db, { 'ai-journey': journeyBuildJob(fake(sent)) });
    const { result } = await (await request(`/api/jobs/${job}`)).json();
    assert.deepEqual(result, { ok: true, failed: ['labs'], error: null });
    assert.doesNotMatch(sent.join(), /SYN-001|\b20\d\d-\d\d/);
    const { journey } = await (await request(path)).json();
    assert.equal(journey.stale, false);
    assert.deepEqual(Object.keys(journey.sections).sort(), ['decisions', 'diagnoses', 'frame', 'links', 'medicines']);
    assert.ok(journey.sections.links.some((l) => l.source === 'suggested by a model'));
    assert.equal((await (await request(`/api/batches/${batch}/journeys`)).json()).journeys.length, 1);
    assert.equal((await request(path, undefined, 'DELETE')).status, 200);
    assert.equal((await (await request(path)).json()).journey, null);
  }));

test('a passing failure is tried once more after a pause, then the next section is still made', { skip },
  () => withFixture('journey_retry_test', async ({ db, batch, request }) => {
    const path = `/api/batches/${batch}/patients/SYN-001/journey`;
    await request('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    const { job } = await (await request(path, { confirm: true })).json();
    const answer = fake([]);
    const waits = [];
    let calls = 0;
    // The first call is rate limited once; the second section is rate limited both times.
    const busy = async (url, options) => ([1, 3, 4].includes(++calls) ? { ok: false, status: 429 } : answer(url, options));
    await runOne(db, { 'ai-journey': journeyBuildJob(busy, async (ms) => { waits.push(ms); }) });
    const { result } = await (await request(`/api/jobs/${job}`)).json();
    assert.deepEqual(result, { ok: true, failed: ['diagnoses', 'labs'], error: null });
    assert.deepEqual(waits, [20_000, 20_000]);
  }));
