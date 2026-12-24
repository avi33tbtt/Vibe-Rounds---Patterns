// Fingerprints of chosen saved journeys (plan section 25): computed on request from the journey and the
// records, never stored or exported. Owner only, synthetic data only, one batch.
const express = require('express');
const { alignTo, fingerprintOf, pairsOf } = require('../../../packages/core/journey/compare.js');
const { flagOf } = require('../../../packages/core/labs/flag.js');
const { getBatch } = require('./batches.js');
const { readPoints } = require('./elements.js');
const { planOf } = require('./journey-build.js');
const { hashOf, readJourney } = require('./journey-store.js');

const MOST_PATIENTS = 30;
const full = (time) => (time?.length >= 10 ? time.slice(0, 10) : null);

function resultOf(p) {
  const { value, unit } = p.content?.valueQuantity ?? {};
  return { key: `${p.system}|${p.code}`, date: full(p.time_start), value, unit: unit ?? null,
    flag: flagOf(value, unit, p.flag ?? {}).flag ?? null };
}

// The owner's synthetic batch, or null after answering "not found".
async function ownedBatch(db, req, res) {
  const id = req.params.batch;
  const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
  if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete' || batch.data_kind !== 'synthetic') {
    res.status(404).json({ error: 'No such batch' });
    return null;
  }
  res.locals.auditDetail = { batch: batch.id };
  return batch;
}

const chosen = (patients, most) => Array.isArray(patients) && patients.length > 0 && patients.length <= most
  && new Set(patients).size === patients.length && patients.every((p) => typeof p === 'string' && p.length <= 200);

function journeyCompareRouter(db) {
  const router = express.Router();
  router.post('/api/batches/:batch/journeys/fingerprints', express.json({ limit: '16kb' }), async (req, res) => {
    const batch = await ownedBatch(db, req, res);
    if (!batch) return;
    const { patients, anchor = null, modelLinks = false } = req.body ?? {};
    if (!chosen(patients, MOST_PATIENTS)) return void res.status(400).json({ error: `Choose 1 to ${MOST_PATIENTS} patients` });
    if (anchor !== null && typeof anchor !== 'string') return void res.status(400).json({ error: 'No such diagnosis' });
    res.locals.auditDetail = { batch: batch.id, patients };
    const prints = [];
    const stale = [];
    for (const patient of patients) {
      const journey = await readJourney(db, batch.id, patient);
      if (!journey) return void res.status(404).json({ error: 'No saved journey for a chosen patient' });
      const plan = await planOf(db, batch.id, patient);
      if (!plan || hashOf(plan) !== journey.inputHash) stale.push(patient);
      const points = await readPoints(db, batch.id, patient);
      const first = points.map((p) => full(p.time_start)).filter(Boolean).sort()[0] ?? null;
      prints.push(fingerprintOf({ patient, journey, results: points.map(resultOf), first, modelLinks: modelLinks === true }));
    }
    const anchors = new Map(prints.flatMap((f) => f.items).filter((i) => i.type === 'diagnosis').map((i) => [i.feature, i.name]));
    res.json({ ...alignTo(prints, anchor), stale, pairs: pairsOf(prints),
      anchors: [...anchors].map(([feature, name]) => ({ feature, name })) });
  });
  return router;
}

module.exports = { journeyCompareRouter, ownedBatch, chosen };
