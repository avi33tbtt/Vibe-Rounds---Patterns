// The similar-patient group of one request (rows P13.4 and P13.8): who matches, why, how their comorbidities differ
// from the batch, and their labs. Same batch only (ND-38); a group under 5 gives no ids and no figures (ND-2).
const { matchGroup, overlapOf, codesOf, keyOf } = require('../../../packages/core/similar/match.js');
const { variationOf, demographicsOf } = require('../../../packages/core/similar/variation.js');
const { cleanSplit, sideOf, splitViewOf } = require('../../../packages/core/similar/split.js');
const { heatmapOf } = require('../../../packages/core/similar/heatmap.js');
const { startGroupLabs, addGroupLabs, finishGroupLabs } = require('../../../packages/core/similar/group-labs.js');
const { addJourneys, finishJourneys, startJourneys } = require('../../../packages/core/elements/medications.js');
const { isIntervention } = require('../../../packages/core/elements/classify.js');
const { readElements, readDemographics, readPatientResources } = require('./elements.js');
const { readFound } = require('./population-groups.js');

const PER_CHUNK = 50;
const LISTED = 200; // patients listed, a demo value (ND-6)
const SMALL = 5;

const element = ({ system, code }) => ({ system, code });

// The fields each lens reads. A field not sent stays not sent.
const FIELDS = {
  diagnosis: ['system', 'code'],
  treatment: ['system', 'code'],
  sequence: ['elements', 'within'],
  ageAtFirst: ['system', 'code', 'min', 'max'],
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
  const split = cleanSplit(body.split);
  return {
    mode, ...(mode === 'atLeast' && { k }), ...(split && { split }),
    features: features.map((f) => ({
      lens: f.lens,
      ...Object.fromEntries(FIELDS[f.lens].filter((name) => f[name] !== undefined)
        .map((name) => [name, LISTS.includes(name) ? f[name].map(element) : f[name]])),
      ...(f.exclude && { exclude: true }),
      ...(f.require && !f.exclude && { require: true }),
    })),
  };
}

// What was given: group beside batch, and the first medication then the next. The order is left out when those
// with no medication could be counted and number 1 to 4 (ND-2).
function treatmentsOf(people, ids, journeys, named) {
  const given = variationOf(people.map((p) => ({ id: p.id, found: p.treatments })), ids).comorbidities;
  const order = finishJourneys(journeys);
  const none = ids.length - journeys.any;
  const step = (found) => found?.map(named) ?? null;
  return {
    given: given.map(named),
    order: none > 0 && none < SMALL ? null
      : { ...order, paths: order.paths.map((path) => ({ ...path, first: step(path.first), next: step(path.next) })) },
  };
}

function resultOf({ people, group, labs, names, journeys, sides }, { batch, request }) {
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
  const profile = request.features.find((f) => f.lens === 'profile' && !f.exclude);
  const byId = new Map(people.map((p) => [p.id, p]));
  const view = request.split && splitViewOf(group.map((p) => ({ ...byId.get(p.id), side: sides[p.id] })), request.split);
  const treatments = treatmentsOf(people, group.map((p) => p.id), journeys, named);
  const listed = group.slice(0, LISTED);
  return {
    ...asked,
    heatmap: heatmapOf(listed.map((p) => byId.get(p.id)), [...variation.comorbidities.map(named), ...treatments.given]),
    ...(view && { split: { ...view, ...(request.split.code && { element: named(request.split) }), rows: view.rows.map(named) } }),
    patients: variation.patients,
    batchPatients: variation.batchPatients,
    list: listed.map((p) => ({
      ...p, ...(profile && { overlap: overlapOf(codesOf(byId.get(p.id)), profile.elements) }),
    })),
    demographics: demographicsOf(people, group.map((p) => p.id)),
    comorbidities: variation.comorbidities.map(named),
    treatments,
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

// The first record of each element and kind of time, for these patients, as Map(patient -> events).
async function readEvents(db, batch, ids) {
  const { rows } = await db.query(
    `SELECT patient_id AS id, system, code, time_kind AS "timeKind", min(time_start) AS time,
       bool_or(resource_type IN ('MedicationRequest', 'MedicationStatement')) AS medication
     FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) AND code IS NOT NULL
     GROUP BY patient_id, system, code, time_kind ORDER BY patient_id, system, code, time_kind`, [batch, ids]);
  return Map.groupBy(rows, (r) => r.id);
}

// params: { batch, patients, request }. Each slice is matched as it is read. Between chunks the worker keeps in
// memory only each patient's codes, the matches and the group's lab tallies.
const similarGroupJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { people: [], group: [], labs: startGroupLabs(), journeys: startJourneys(), sides: {} };
    if (!soFar) {
      // Names and which elements are treatments come from the one meaning layer (ND-13, ND-14).
      const elements = await readElements(db, p.batch);
      state.names = elements.map((e) => [keyOf(e), e.meaning]);
      state.interventions = new Set(elements.filter(isIntervention).map(keyOf));
    }
    const { rows } = await db.query(
      'SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3',
      [p.batch, PER_CHUNK, index * PER_CHUNK]);
    const ids = rows.map((r) => r.patient_id);
    const found = Map.groupBy(await readFound(db, p.batch, ids), (r) => r.id);
    const labs = await readLabs(db, p.batch, ids);
    const demographics = await readDemographics(db, p.batch, ids);
    const births = await readPatientResources(db, p.batch, ids);
    const events = await readEvents(db, p.batch, ids);
    const slice = ids.map((id) => ({
      id, person: { sex: demographics.get(id).sex, ageBand: demographics.get(id).ageBand },
      found: (found.get(id) ?? []).map((r) => ({ system: r.system, code: r.code, group: r.kind })),
      treatments: [...new Map((events.get(id) ?? []).filter((e) => state.interventions.has(keyOf(e)))
        .map((e) => [keyOf(e), { system: e.system, code: e.code, group: 'treatment' }])).values()],
    }));
    const full = slice.map((x) => ({
      ...x, labs: labs.get(x.id) ?? [], events: events.get(x.id) ?? [], birth: births.get(x.id)?.birth,
    }));
    const matched = matchGroup(full, p.request);
    if (p.request.split) {
      const members = new Set(matched.map((m) => m.id));
      for (const x of full.filter((f) => members.has(f.id))) state.sides[x.id] = sideOf(x, p.request.split);
    }
    state.people.push(...slice);
    state.group.push(...matched);
    addGroupLabs(state.labs, matched.map((m) => labs.get(m.id) ?? []));
    addJourneys(state.journeys, new Map(matched.map((m) => [m.id, (events.get(m.id) ?? []).filter((e) => e.medication)
      .map((e) => ({ system: e.system, code: e.code, timeKind: e.timeKind, start: e.time }))])));
    return state;
  },
  result: resultOf,
};

module.exports = { similarGroupJob, cleanRequest };
