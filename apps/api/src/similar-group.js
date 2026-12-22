// The similar-patient group of one request (row P13.4): who matches, why, and how their comorbidities differ
// from the batch. Same batch only (ND-38); a group under 5 gives no ids and no figures (ND-2).
const { matchGroup, overlapOf, codesOf, keyOf } = require('../../../packages/core/similar/match.js');
const { variationOf } = require('../../../packages/core/similar/variation.js');
const { readElements } = require('./elements.js');
const { readFound } = require('./population-groups.js');

const PER_CHUNK = 50;
const LISTED = 200; // patients listed, a demo value (ND-6)

const element = ({ system, code }) => ({ system, code });
// The lenses this job reads data for. The lab lenses wait for row P13.8.
const SERVED = ['diagnosis', 'profile'];

// The request with only the fields a lens reads. Throws with what is wrong.
function cleanRequest(body) {
  const { mode, k, features } = body ?? {};
  matchGroup([], { mode, k, features });
  if (!features.every((f) => SERVED.includes(f.lens))) throw new Error('That lens cannot be used here yet');
  return {
    mode, ...(mode === 'atLeast' && { k }),
    features: features.map((f) => ({
      lens: f.lens,
      ...(f.lens === 'profile'
        ? { elements: f.elements.map(element), ...(f.overlap !== undefined && { overlap: f.overlap }) }
        : element(f)),
      ...(f.exclude && { exclude: true }),
    })),
  };
}

function resultOf({ people, names }, { batch, request }) {
  const meaning = new Map(names);
  const named = (e) => ({ ...e, meaning: meaning.get(keyOf(e)) ?? null });
  const asked = {
    batch, mode: request.mode, ...(request.k && { k: request.k }),
    features: request.features.map((f) => (f.elements ? { ...f, elements: f.elements.map(named) } : named(f))),
  };
  const group = matchGroup(people, request);
  // Elements matched one by one are left out of the variation; a profile is kept, to show what differs in it.
  const variation = variationOf(people, group.map((p) => p.id), request.features.filter((f) => f.lens === 'diagnosis'));
  if (variation.patients === '<5') return { ...asked, patients: '<5' };
  const byId = new Map(people.map((p) => [p.id, p]));
  const profile = request.features.find((f) => f.lens === 'profile' && !f.exclude);
  return {
    ...asked,
    patients: variation.patients,
    batchPatients: variation.batchPatients,
    list: group.slice(0, LISTED).map(({ id, matched }) => ({
      id, matched, ...(profile && { overlap: overlapOf(codesOf(byId.get(id)), profile.elements) }),
    })),
    comorbidities: variation.comorbidities.map(named),
    perPatient: variation.perPatient,
    combinations: variation.combinations.map((c) => ({ ...c, elements: c.elements.map(named) })),
  };
}

// params: { batch, patients, request }. The codes read between chunks stay in the worker's memory only.
const similarGroupJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { people: [] };
    const { rows } = await db.query(
      'SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3',
      [p.batch, PER_CHUNK, index * PER_CHUNK]);
    const ids = rows.map((r) => r.patient_id);
    const found = Map.groupBy(await readFound(db, p.batch, ids), (r) => r.id);
    for (const id of ids) {
      state.people.push({ id, found: (found.get(id) ?? []).map((r) => ({ system: r.system, code: r.code, group: r.kind })) });
    }
    if (index === similarGroupJob.total(p) - 1) {
      state.names = (await readElements(db, p.batch)).map((e) => [keyOf(e), e.meaning]);
    }
    return state;
  },
  result: resultOf,
};

module.exports = { similarGroupJob, cleanRequest };
