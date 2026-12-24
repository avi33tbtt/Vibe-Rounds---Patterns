const { test } = require('node:test');
const assert = require('node:assert/strict');
const { journeyBuildJob } = require('../src/journey-build.js');
const { journeyChatJob } = require('../src/journey-chat.js');
const { runOne } = require('../src/runner.js');
const { withFixture, skip } = require('./journey-db.js');

const reply = (content) => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }) });

test('a question about a saved journey is answered once, and its text is in no row', { skip },
  () => withFixture('journey_chat_test', async ({ db, batch, other, request }) => {
    const base = `/api/batches/${batch}/patients/SYN-001/journey`;
    const path = `${base}/chat`;
    await request('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    const ask = { confirm: true, question: 'What is planted here?' };
    assert.equal((await request(path, ask)).status, 409);
    await request(base, { confirm: true, only: 'frame' });
    await runOne(db, { 'ai-journey': journeyBuildJob(async (_url, options) => {
      const { events } = JSON.parse(JSON.parse(options.body).messages[1].content);
      return reply({ problems: [{ text: 'Recorded.', refs: [events[0].ref] }], phases: [], noise: [] });
    }) });
    assert.equal((await request(path, { question: 'q' })).status, 400);
    assert.equal((await request(path, { confirm: true, question: 'SYN-001?' })).status, 400);
    assert.equal((await request(`/api/batches/${other}/patients/SYN-001/journey/chat`, ask)).status, 404);
    const { job, key } = await (await request(path, ask)).json();
    const sent = [];
    await runOne(db, { 'ai-journey-chat': journeyChatJob(async (_url, options) => {
      const user = JSON.parse(options.body).messages[1].content;
      sent.push(user);
      return reply({ answer: [{ text: 'It is recorded.', refs: [JSON.parse(user).events[0].ref] }] });
    }) });
    assert.doesNotMatch(sent.join(), /SYN-001|\b20\d\d-\d\d/);
    const { rows } = await db.query('SELECT params, result FROM job WHERE id = $1', [job]);
    assert.doesNotMatch(JSON.stringify(rows), /planted|It is recorded/);
    const read = await (await request(`${path}/${key}`)).json();
    assert.equal(read.answer.length, 1);
    assert.equal(read.sources.length, 1);
    assert.equal((await request(`${path}/${key}`)).status, 404);
    // The fixture holds one patient, so only the refusals of the comparison chat are checked here.
    const compared = `/api/batches/${batch}/journeys/chat`;
    assert.equal((await request(compared, { ...ask, patients: ['SYN-001'] })).status, 400);
    assert.equal((await request(compared, { ...ask, patients: ['SYN-001', 'SYN-002'] })).status, 409);
    assert.equal((await request(`/api/batches/${other}/journeys/chat`, { ...ask, patients: ['SYN-001', 'SYN-002'] })).status, 404);
  }));
