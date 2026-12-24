// "Checks to look at" for one synthetic patient (plan section 26, ND-63). They rest on the whole batch, so they
// run as a job; its result is for the owner only. No model is used.
const express = require('express');
const { labChecks } = require('../../../packages/core/journey/checks-lab.js');
const { careChecks, pairOf } = require('../../../packages/core/journey/checks-care.js');
const { flagOf } = require('../../../packages/core/labs/flag.js');
const { readElements, readPoints } = require('./elements.js');
const { addJob } = require('./jobs.js');
const { ownedPatient } = require('./journey-gantt.js');

const keyOf = (x) => `${x.system}|${x.code}`;

// Quartiles of every number result in the batch, for the tests this patient has.
async function readSpread(db, batch, keys) {
  const { rows } = await db.query(
    `SELECT system || '|' || code || '|' || coalesce(content->'valueQuantity'->>'unit', 'no unit') AS key, count(*)::int AS n,
       percentile_cont(0.25) WITHIN GROUP (ORDER BY (content->'valueQuantity'->>'value')::float8) AS q1,
       percentile_cont(0.75) WITHIN GROUP (ORDER BY (content->'valueQuantity'->>'value')::float8) AS q3
     FROM element_record
     WHERE batch_id = $1 AND system || '|' || code = ANY($2) AND jsonb_typeof(content->'valueQuantity'->'value') = 'number'
     GROUP BY 1`, [batch, keys]);
  return new Map(rows.map(({ key, ...rest }) => [key, rest]));
}

// Patients of the batch per element of this patient, and per pair of them.
async function readHeld(db, batch, keys) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id, system || '|' || code AS key FROM element_record
     WHERE batch_id = $1 AND system || '|' || code = ANY($2)`, [batch, keys]);
  const held = new Map();
  const add = (key) => held.set(key, (held.get(key) ?? 0) + 1);
  for (const mine of Map.groupBy(rows, (r) => r.patient_id).values()) {
    mine.forEach((a, i) => {
      add(a.key);
      mine.slice(i + 1).forEach((b) => add(pairOf(a.key, b.key)));
    });
  }
  return held;
}

async function checksOf(db, batch, patient) {
  const elements = new Map((await readElements(db, batch, { patient })).map((e) => [keyOf(e), e]));
  const points = (await readPoints(db, batch, patient)).filter((p) => elements.has(keyOf(p))).map((p) => {
    const { value, unit } = p.content?.valueQuantity ?? {};
    const element = elements.get(keyOf(p));
    return { system: p.system, code: p.code, name: element.meaning, kind: element.kind, class: element.class,
      start: p.time_start, end: p.time_end, value, unit, copies: p.copies, flag: flagOf(value, unit, p.flag ?? {}).flag };
  });
  const keys = [...elements.keys()];
  return [...labChecks(points, await readSpread(db, batch, keys)), ...careChecks(points, await readHeld(db, batch, keys))];
}

// params: { batch, patient }.
const journeyChecksJob = {
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => ({ checks: await checksOf(db, p.batch, p.patient) }),
  result: (soFar) => soFar,
};

function journeyChecksRouter(db) {
  const router = express.Router();
  router.post('/api/batches/:batch/patients/:patient/checks', async (req, res) => {
    const found = await ownedPatient(db, req, res);
    if (!found) return;
    if (found.batch.data_kind !== 'synthetic') return void res.status(404).json({ error: 'No such batch' });
    const params = { batch: found.batch.id, patient: found.patient };
    const job = await addJob(db, res.locals.user, 'journey-checks', params);
    res.locals.auditDetail = { ...params, job };
    res.status(202).json({ job });
  });
  return router;
}

module.exports = { journeyChecksRouter, journeyChecksJob, checksOf };
