const { test } = require('node:test');
const assert = require('node:assert/strict');
const { deleteJourney, listJourneys, readJourney, saveJourney } = require('../src/journey-store.js');
const { withFixture, skip } = require('./journey-db.js');

const plan = { payload: { events: [] }, sent: [{ ref: 1 }, { ref: 2 }], leftOut: 0 };
const sections = { frame: { problems: [{ text: 'x', refs: [2] }] } };

test('a journey is saved once per patient with only cited events, and goes with its batch', { skip },
  () => withFixture('journey_store_test', async ({ db, batch, request }) => {
    const save = () => saveJourney(db, batch, 'SYN-001', { provider: 'p', model: 'm', plan, sections });
    await save();
    await save();
    assert.equal((await listJourneys(db, batch)).length, 1);
    assert.deepEqual((await readJourney(db, batch, 'SYN-001')).events, [{ ref: 2 }]);
    assert.equal(await deleteJourney(db, batch, 'SYN-001'), true);
    await save();
    const { rows } = await db.query('SELECT name FROM batch WHERE id = $1', [batch]);
    const deleted = await request(`/api/batches/${batch}/delete`, { confirm: rows[0].name });
    assert.equal(deleted.status, 200);
    assert.equal((await readJourney(db, batch, 'SYN-001')), null);
  }));
