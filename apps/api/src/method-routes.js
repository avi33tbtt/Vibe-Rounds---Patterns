// One job kind and two routes for every method in methods.js (row P26.4b). Owner only, audited.
const express = require('express');
const { timelines } = require('../../../packages/core/ml/timelines.js');
const { getBatch } = require('./batches.js');
const { countBatch, readElements } = require('./elements.js');
const { addJob } = require('./jobs.js');
const { METHODS } = require('./methods.js');
const { listRuns, saveRun } = require('./method-store.js');

const PER_CHUNK = 200;

// The first day of each code per patient and kind of date, for one slice of patients.
async function readDates(db, batch, offset) {
  const { rows } = await db.query(
    `SELECT patient_id, system, code, time_kind AS "timeKind", min(time_start) FILTER (WHERE length(time_start) >= 10) AS start,
       max(time_start) FILTER (WHERE length(time_start) >= 10) AS last
     FROM element_record WHERE batch_id = $1 AND code IS NOT NULL AND patient_id IN (
       SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3)
     GROUP BY patient_id, system, code, time_kind`, [batch, PER_CHUNK, offset]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

const methodJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      // Elements with no name are left out, as in pairing (R5).
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [`${e.system}|${e.code}`, e.meaning])),
      timelines: new Map(), lastDay: new Map(), leftOut: { patients: 0, codes: 0 }, patients: 0,
    };
    const byPatient = await readDates(db, p.batch, index * PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(`${r.system}|${r.code}`))]));
    const part = timelines(named, p.settings.timeKind);
    for (const [patient, steps] of part.timelines) state.timelines.set(patient, steps);
    for (const [patient, rows] of byPatient) { // follow-up ends at the last record of this kind (ND-5)
      const last = rows.filter((r) => r.timeKind === p.settings.timeKind && r.last).map((r) => r.last.slice(0, 10)).sort().at(-1);
      if (last) state.lastDay.set(patient, last);
    }
    state.leftOut.patients += part.leftOut.patients;
    state.leftOut.codes += part.leftOut.codes;
    state.patients += byPatient.size;
    return state;
  },
  result: (state, p) => ({ batch: p.batch, method: p.method, settings: p.settings, ...METHODS[p.method].result(state, p.settings) }),
  store: (db, job, result) => saveRun(db, {
    owner: job.owner, batch: job.params.batch, job: job.id, method: job.params.method,
    version: METHODS[job.params.method].version, settings: job.params.settings, seed: job.params.settings.seed, result,
  }),
};

function methodRouter(db) {
  const router = express.Router();
  // Only the owner's complete batch and a known method.
  const found = async (req, res) => {
    const { batch: id, method } = req.params;
    const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete' || !Object.hasOwn(METHODS, method)) {
      return void res.status(404).json({ error: 'No such batch or method' });
    }
    res.locals.auditDetail = { batch: batch.id, method };
    return { batch: batch.id, method };
  };

  router.post('/api/batches/:batch/methods/:method', express.json({ limit: '4kb' }), async (req, res) => {
    const at = await found(req, res);
    if (!at) return;
    let settings;
    try {
      settings = METHODS[at.method].settings(req.body ?? {});
    } catch (error) {
      return void res.status(400).json({ error: error.message });
    }
    const { patients } = await countBatch(db, at.batch);
    const job = await addJob(db, res.locals.user, 'method', { ...at, patients, settings });
    res.locals.auditDetail = { ...res.locals.auditDetail, job };
    res.status(202).json({ job });
  });

  router.get('/api/batches/:batch/methods/:method/runs', async (req, res) => {
    const at = await found(req, res);
    if (at) res.json({ runs: await listRuns(db, at.batch, res.locals.user, at.method) });
  });

  return router;
}

module.exports = { methodJob, methodRouter };
