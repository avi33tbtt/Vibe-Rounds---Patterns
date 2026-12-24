// Runs one track through an existing operation (plan section 26). The same jobs as elsewhere, always masked
// (ND-2): no show-hidden flag is taken here. The server checks the elements against this patient's records.
const express = require('express');
const { suits, keyOf } = require('../../../packages/core/journey/tracks.js');
const { cleanRequest } = require('./similar-group.js');
const { countBatch, readElements } = require('./elements.js');
const { addJob } = require('./jobs.js');
const { ownedSynthetic } = require('./journey-tracks.js');

const side = ({ system, code }) => ({ system, code });

// [job kind, params beside batch and patients] for each operation that counts.
const RUNS = {
  element_population: ([e]) => ['population-element', side(e)],
  similar_group: (es) => ['similar-group', {
    request: cleanRequest({ mode: 'all', features: es.map((e) => ({ lens: 'diagnosis', ...side(e) })) }),
  }],
  order: ([first, ...others]) => ['sequences', { ...side(first), others: others.map(side) }],
  lab_spread: ([e]) => ['lab-spread', side(e)],
  outcomes_after: ([from, to]) => ['survival', { ...side(from), other: side(to) }],
  care_path: () => ['care-path', {}],
  count_patients: ([e]) => ['co-occurrence', side(e)],
};

function journeyTrackRunRouter(db) {
  const router = express.Router();
  router.post('/api/batches/:batch/patients/:patient/tracks/run', express.json({ limit: '4kb' }), async (req, res) => {
    const found = await ownedSynthetic(db, req, res);
    if (!found) return;
    const { operation, elements } = req.body ?? {};
    const mine = new Map((await readElements(db, found.batch, { patient: found.patient }))
      .filter((e) => e.identified).map((e) => [keyOf(e), { ...e, name: keyOf(e) }]));
    const chosen = Array.isArray(elements) ? elements.map((e) => mine.get(keyOf(e ?? {}))) : [null];
    const refs = chosen.map((_e, i) => i + 1);
    if (!Object.hasOwn(RUNS, operation) || chosen.some((e) => !e) || !suits(operation, refs, chosen)) {
      return void res.status(400).json({ error: 'No such track for this patient' });
    }
    const [kind, params] = RUNS[operation](chosen);
    const { patients } = await countBatch(db, found.batch);
    const job = await addJob(db, res.locals.user, kind, { batch: found.batch, patients, ...params });
    res.locals.auditDetail = { ...found, job, operation };
    res.status(202).json({ job });
  });
  return router;
}

module.exports = { journeyTrackRunRouter };
