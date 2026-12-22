// The similar-patient group of one request (rows P13.4 and P13.8): who matches, why, how their comorbidities differ
// from the batch, and their labs. Same batch only (ND-38); a group under 5 gives no ids and no figures (ND-2).
const { matchGroup, overlapOf, codesOf, keyOf } = require('../../../packages/core/similar/match.js');
const { variationOf, demographicsOf } = require('../../../packages/core/similar/variation.js');
const { startGroupLabs, addGroupLabs, finishGroupLabs } = require('../../../packages/core/similar/group-labs.js');
const { readElements, readDemographics } = require('./elements.js');
const { readFound } = require('./population-groups.js');

const PER_CHUNK = 50;
const LISTED = 200; // patients listed, a demo value (ND-6)

const element = ({ system, code }) => ({ system, code });

// The fields each lens reads. A field not sent stays not sent.
const FIELDS = {
  diagnosis: ['system', 'code'],
  ageSex: ['sex', 'band'],
  profile: ['elements', 'overlap'],
  labValue: ['system', 'code', 'unit', 'pick', 'min', 'max'],
  labFlag: ['system', 'code', 'unit', 'pick', 'is'],
  labCombination: ['labs', 'is'],
  labTrend: ['system', 'code', 'unit', 'is'],
  labCrossing: ['system', 'code', 'to'],
};
const LISTS = ['elements', 'labs'];

// The request with only the fields a lens reads. Throws with what is wrong.
function cleanRequest(body) {
  const { mode, k, features } = body ?? {};
  matchGroup([], { mode, k, features });
  return {
    mode, ...(mode === 'atLeast' && { k }),
    features: features.map((f) => ({
      lens: f.lens,
      ...Object.fromEntries(FIELDS[f.lens].filter((name) => f[name] !== undefined)
        .map((name) => [name, LISTS.includes(name) ? f[name].map(element) : f[name]])),
      ...(f.exclude && { exclude: true }),
    })),
  };
}

function resultOf({ people, group, labs, names }, { batch, request }) {
  const meaning = new Map(names);
  const named = (e) => ({ ...e, meaning: meaning.get(keyOf(e)) ?? null });
  const asked = {
    batch, mode: request.mode, ...(request.k && { k: request.k }),
    features: request.features.map((f) => {
      const list = LISTS.find((name) => f[name]);
      if (list) return { ...f, [list]: f[list].map(named) };
      return f.code ? named(f) : f;
    }),
  };
  group.sort((a, b) => a.id.localeCompare(b.id));
  // Elements matched one by one are left out of the variation; a profile is kept, to show what differs in it.
  const variation = variationOf(people, group.map((p) => p.id), request.features.filter((f) => f.lens === 'diagnosis'));
  if (variation.patients === '<5') return { ...asked, patients: '<5' };
  const byId = new Map(people.map((p) => [p.id, p]));
  const profile = request.features.find((f) => f.lens === 'profile' && !f.exclude);
  return {
    ...asked,
    patients: variation.patients,
    batchPatients: variation.batchPatients,
    list: group.slice(0, LISTED).map((p) => ({
      ...p, ...(profile && { overlap: overlapOf(codesOf(byId.get(p.id)), profile.elements) }),
    })),
    demographics: demographicsOf(people, group.map((p) => p.id)),
    comorbidities: variation.comorbidities.map(named),
    perPatient: variation.perPatient,
    combinations: variation.combinations.map((c) => ({ ...c, elements: c.elements.map(named) })),
    labs: finishGroupLabs(labs, variation.patients, request.features.filter((f) => !f.exclude)
      .flatMap((f) => (f.lens.startsWith('lab') ? f.labs ?? [f] : []))).map(named),
  };
}

// Observations with a number, or a flag or range from the source, for these patients, as Map(patient -> rows).
async function readLabs(db, batch, ids) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id AS id, resource_id, system, code, time_start AS time, time_kind AS "timeKind",
       (content->'valueQuantity'->>'value')::float8 AS value, content->'valueQuantity'->>'unit' AS unit, flag
     FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) AND resource_type = 'Observation' AND code IS NOT NULL
       AND (content->'valueQuantity'->>'value' IS NOT NULL OR flag ?| array['interpretation', 'referenceRange'])
     ORDER BY patient_id, system, code, time_start, resource_id`, [batch, ids]);
  return Map.groupBy(rows, (r) => r.id);
}

// params: { batch, patients, request }. Each slice is matched as it is read. Between chunks the worker keeps in
// memory only each patient's codes, the matches and the group's lab tallies.
const similarGroupJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { people: [], group: [], labs: startGroupLabs() };
    const { rows } = await db.query(
      'SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3',
      [p.batch, PER_CHUNK, index * PER_CHUNK]);
    const ids = rows.map((r) => r.patient_id);
    const found = Map.groupBy(await readFound(db, p.batch, ids), (r) => r.id);
    const labs = await readLabs(db, p.batch, ids);
    const demographics = await readDemographics(db, p.batch, ids);
    const slice = ids.map((id) => ({
      id, person: { sex: demographics.get(id).sex, ageBand: demographics.get(id).ageBand }, found: (found.get(id) ?? []).map((r) => ({ system: r.system, code: r.code, group: r.kind })),
    }));
    const matched = matchGroup(slice.map((x) => ({ ...x, labs: labs.get(x.id) ?? [] })), p.request);
    state.people.push(...slice);
    state.group.push(...matched);
    addGroupLabs(state.labs, matched.map((m) => labs.get(m.id) ?? []));
    if (index === similarGroupJob.total(p) - 1) {
      state.names = (await readElements(db, p.batch)).map((e) => [keyOf(e), e.meaning]);
    }
    return state;
  },
  result: resultOf,
};

module.exports = { similarGroupJob, cleanRequest };
