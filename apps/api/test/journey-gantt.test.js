const { test } = require('node:test');
const assert = require('node:assert/strict');
const { withFixture, skip } = require('./journey-db.js');

test('gantt route: grouped lanes for the owner only, audited', { skip }, () => withFixture('gantt_test',
  async ({ db, batch, other, request }) => {
    const of = (id, patient) => `/api/batches/${id}/patients/${patient}/gantt`;
    const body = await (await request(of(batch, 'SYN-001'))).json();
    assert.ok(body.groups.some((g) => g.key === 'diagnoses'));
    assert.ok(body.groups.some((g) => g.key === 'labs'));
    for (const route of [of(other, 'SYN-001'), of(batch, 'nobody')]) assert.equal((await request(route)).status, 404, route);
    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE route LIKE '%gantt%'");
    assert.ok(rows[0].n >= 1);
  }));
