const { addPatients, finishCounts, startCounts } = require('../../../packages/core/elements/co-occurrence.js');
const { startTiming, addTiming, finishTiming, addFollowUp, finishFollowUp, addLabTrend, finishLabTrend } = require('../../../packages/core/elements/timing.js');
const { startComparison, addComparison, finishComparison, finishWithin } = require('../../../packages/core/elements/compare.js');
const { startSequences, addSequences, finishSequences, openSequences } = require('../../../packages/core/elements/sequences.js');
const { startJourneys, addJourneys, finishJourneys } = require('../../../packages/core/elements/medications.js');
const { startRecurrence, addRecurrence, finishRecurrence } = require('../../../packages/core/elements/recurrence.js');
const { startEncounters, addEncounters, finishEncounters } = require('../../../packages/core/elements/encounters.js');
const { pickLinked, startPairs, addPairs, findGroups } = require('../../../packages/core/elements/communities.js');
const { startSurvival, addSurvival, finishSurvival } = require('../../../packages/core/elements/survival.js');
const { startStrata, addStrata, finishStrata } = require('../../../packages/core/elements/strata.js');
const { startSimilar, addSimilar } = require('../../../packages/core/elements/similar.js');
const { weightedMatches } = require('../../../packages/core/similar/tfidf.js');
const { startChecks, addChecks, finishChecks } = require('../../../packages/core/elements/link-checks.js');
const { startStability, addStability, finishStability } = require('../../../packages/core/elements/stability.js');
const { readElements, readFirstTimes, readPatientResources } = require('./elements.js');

const { sliceOf } = require('./population-slice.js');

const { maskSmall } = require('../../../packages/core/elements/small-cells.js');

const PER_CHUNK = 50;
const key = (e) => `${e.system}|${e.code}`;

// What is recorded in the same patients as one element (ND-33). params: { batch, patients, system, code }.
// Elements with no name are left out, as in pairing (R5). The stored result is already masked (ND-2).
const coOccurrenceJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      counts: startCounts(),
      // Years only: a full first or last date would be one patient's.
      period: (await db.query(`SELECT min(left(time_start, 4)) AS "from", max(left(time_start, 4)) AS "to"
        FROM element_record WHERE batch_id = $1`, [p.batch])).rows[0],
      undated: new Map(),
    };
    const byPatient = await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(key(r)))]));
    addPatients(state.counts, named, p);
    for (const rows of named.values()) {
      for (const [id, mine] of Map.groupBy(rows, key)) {
        if (mine.every((r) => !r.start)) state.undated.set(id, (state.undated.get(id) ?? 0) + 1);
      }
    }
    return state;
  },
  result: (state, p) => linkedOf(state, p),
  shown: (state, p) => linkedOf(state, p, true), // held in memory only (ND-57)
};

function linkedOf(state, p, open) {
  const found = finishCounts(state.counts, p.patients, open);
  const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
  // Patients whose records of an element have no date at all (ND-17). Hidden when it, or the rest of the
  // element's patients, would be 1 to 4 (ND-2).
  const undated = (e) => {
    const without = state.undated.get(key(e)) ?? 0;
    const all = state.counts.selected && key(e) === key(p) ? state.counts.selected : state.counts.others.get(key(e))?.patients;
    const rest = all - without;
    if (!without) return 0;
    if (open) return without;
    return rest > 0 && rest < 5 ? '<5' : maskSmall({ patients: without }).patients;
  };
  return {
    batch: p.batch,
    element: withName({ system: p.system, code: p.code }),
    ...found,
    period: state.period,
    undated: undated(p),
    elements: found.elements.map((e) => ({ ...withName(e), undated: undated(e) })),
  };
}

// First time of each element and time kind per patient, for one slice of patients (ND-5).
async function readFirstKindTimes(db, batchId, offset, limit) {
  const { rows } = await db.query(
    `SELECT patient_id, system, code, time_kind AS "timeKind", min(time_start) AS start,
       max(time_start) FILTER (WHERE length(time_start) >= 10) AS last
     FROM element_record
     WHERE batch_id = $1 AND time_kind IS NOT NULL AND patient_id IN (
       SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3)
     GROUP BY patient_id, system, code, time_kind`,
    [batchId, limit, offset]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// Days with a numeric result, per patient, lab code and unit. A result with no unit cannot be compared.
async function readLabDays(db, batchId, patients) {
  const { rows } = await db.query(
    `SELECT patient_id, system, code, content->'valueQuantity'->>'unit' AS unit,
       array_agg(DISTINCT left(time_start, 10)) AS days
     FROM element_record
     WHERE batch_id = $1 AND patient_id::text = ANY($2) AND resource_type = 'Observation' AND code IS NOT NULL
       AND length(time_start) >= 10 AND content->'valueQuantity'->>'value' IS NOT NULL
       AND content->'valueQuantity'->>'unit' IS NOT NULL
     GROUP BY 1, 2, 3, 4`,
    [batchId, patients]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// Before and after one element. Same params and masking rules as the co-occurrence job.
const timingJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      timing: startTiming(),
    };
    const byPatient = await readFirstKindTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(key(r)))]));
    addTiming(state.timing, named, p);
    // Follow-up counts every record, named or not.
    addFollowUp(state.timing, byPatient, p);
    const labs = await readLabDays(db, p.batch, [...byPatient.keys()].map(String));
    for (const [patient, rows] of labs) labs.set(patient, rows.filter((r) => state.names.has(key(r))));
    addLabTrend(state.timing, byPatient, labs, p);
    return state;
  },
  result: (state, p) => timingOf(state, p),
  shown: (state, p) => timingOf(state, p, true),
};

function timingOf(state, p, open) {
  const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
  return {
    batch: p.batch,
    element: withName({ system: p.system, code: p.code }),
    rows: finishTiming(state.timing, open).map(withName),
    followUp: finishFollowUp(state.timing, open),
    labs: finishLabTrend(state.timing, open).map(withName),
  };
}

// Time from one element to another. params: { batch, patients, system, code, other }.
const survivalJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => addSurvival(soFar ?? startSurvival(),
    await readFirstKindTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK), p, p.other),
  result: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishSurvival(state) }),
  shown: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishSurvival(state, true) }), // held in memory only (ND-57)
};

// Sex, birth date and number of element records of the given patients. The table suffix is made by the server.
async function readPeople(db, batchId, patients) {
  const found = await readPatientResources(db, batchId, patients);
  const { rows: counts } = await db.query(
    `SELECT patient_id, count(*)::int AS records FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) GROUP BY patient_id`,
    [batchId, patients]);
  const records = new Map(counts.map((r) => [r.patient_id, r.records]));
  // A patient with no patient resource still has records, so still has a density group.
  return new Map(patients.map((id) => [id, { ...found.get(id), records: records.get(id) ?? 0 }]));
}

// Crude, sex, age and record density strata for two elements. Same params as the survival job.
const strataJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const byPatient = await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const people = await readPeople(db, p.batch, [...byPatient.keys()]);
    return addStrata(soFar ?? startStrata(), byPatient, people, p, p.other);
  },
  result: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishStrata(state) }),
  shown: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishStrata(state, true) }), // held in memory only (ND-57)
};

// Patients like one patient, by named element codes. params: { batch, patients, patient }.
const similarJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    let state = soFar;
    if (!state) {
      const names = new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning]));
      const mine = (await readElements(db, p.batch, { patient: p.patient })).filter((e) => e.identified).map(key);
      state = { names, mine, found: startSimilar(), sets: new Map() };
    }
    const byPatient = await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(key(r)))]));
    addSimilar(state.found, named, state.mine, p.patient);
    for (const [patient, rows] of named) if (rows.length) state.sets.set(patient, rows.map(key));
    return state;
  },
  result: (state, p) => ({
    batch: p.batch, patient: p.patient, elements: new Set(state.mine).size, compared: state.found.compared,
    similar: state.found.best.map((s) => ({ ...s, shared: s.shared.map((k) => state.names.get(k)) })),
    weighted: weightedMatches(state.sets, p.patient).map(({ parts, ...match }) => (
      { ...match, parts: parts.map(({ code, part }) => ({ name: state.names.get(code), part })) })),
  }),
};

// Records and encounter days of one slice of patients, as two Maps by patient.
async function readRecordDays(db, batchId, offset) {
  const slice = `SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3`;
  const { rows } = await db.query(
    `SELECT patient_id, system, code, time_kind AS "timeKind", count(*)::int AS records,
       coalesce(array_agg(DISTINCT left(time_start, 10)) FILTER (WHERE length(time_start) >= 10), '{}') AS days
     FROM element_record WHERE batch_id = $1 AND patient_id IN (${slice})
     GROUP BY patient_id, system, code, time_kind`,
    [batchId, PER_CHUNK, offset]);
  const { rows: stays } = await db.query(
    `SELECT patient_id, left(time_start, 10) AS start,
       CASE WHEN length(time_end) >= 10 THEN left(time_end, 10) END AS "end"
     FROM encounter_record WHERE batch_id = $1 AND length(time_start) >= 10 AND patient_id IN (${slice})`,
    [batchId, PER_CHUNK, offset]);
  return [Map.groupBy(rows, (r) => r.patient_id), Map.groupBy(stays, (r) => r.patient_id)];
}

// Recording checks for one link. Same params as the survival job.
const linkChecksJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) =>
    addChecks(soFar ?? startChecks(), ...await readRecordDays(db, p.batch, index * PER_CHUNK), p, p.other),
  result: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishChecks(state) }),
  shown: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishChecks(state, true) }), // held in memory only (ND-57)
};

// Split stability of one link. Same params as the survival job.
const stabilityJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => addStability(soFar ?? startStability(),
    await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK), p, p.other),
  result: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishStability(state) }),
  shown: (state, p) => ({ batch: p.batch, from: { system: p.system, code: p.code }, to: p.other, ...finishStability(state, true) }), // held in memory only (ND-57)
};

// Two groups, one per element. params: { batch, patients, system, code, other, within? }. With "within", the
// links are those of patients who also have that third element, beside each whole group.
const compareJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      comparison: startComparison(),
      within: startComparison(),
    };
    const byPatient = await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(key(r)))]));
    addComparison(state.comparison, named, [p, p.other]);
    if (p.within) {
      const also = new Map([...named].filter(([, rows]) => rows.some((r) => key(r) === key(p.within))));
      addComparison(state.within, also, [p, p.other]);
    }
    return state;
  },
  result: (state, p) => comparisonOf(state, p),
  shown: (state, p) => comparisonOf(state, p, true), // held in memory only (ND-57)
};

function comparisonOf(state, p, open) {
  const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
  const found = p.within ? finishWithin(state.within, state.comparison, p.within, open)
    : finishComparison(state.comparison, open);
  return {
    batch: p.batch,
    groups: [{ system: p.system, code: p.code }, p.other].map(withName),
    ...(p.within && { within: withName(p.within) }),
    ...found,
    elements: found.elements.map(withName),
  };
}

// Overlap and order for a few elements. params: { batch, patients, system, code, others: [{ system, code }],
// split? }. With "split", patients with and without that element are counted apart, and no overall figure is
// given to subtract from.
const chosenOf = (p) => [{ system: p.system, code: p.code }, ...p.others];
const sequenceJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      sequences: startSequences(),
      without: startSequences(),
    };
    const offset = index * PER_CHUNK;
    const present = await readFirstTimes(db, p.batch, offset, PER_CHUNK);
    const dated = await readFirstKindTimes(db, p.batch, offset, PER_CHUNK);
    const lacks = ([, rows]) => !!p.split && !rows.some((r) => key(r) === key(p.split));
    addSequences(state.sequences, new Map([...present].filter((x) => !lacks(x))), dated, chosenOf(p));
    addSequences(state.without, new Map([...present].filter(lacks)), dated, chosenOf(p));
    return state;
  },
  result: (state, p) => pathwaysOf(state, p, finishSequences),
  shown: (state, p) => pathwaysOf(state, p, openSequences), // held in memory only (ND-57)
};

function pathwaysOf(state, p, finish) {
  const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
  const elements = chosenOf(p).map(withName);
  const of = (sequences) => ({ elements, ...finish(sequences) });
  return p.split
    ? { batch: p.batch, split: withName(p.split), groups: [of(state.sequences), of(state.without)] }
    : { batch: p.batch, ...of(state.sequences) };
}

// Medication records only, for one slice of all patients, as Map(patient -> rows).
async function readMedications(db, batchId, offset, limit, ids = null) {
  const { rows } = await db.query(
    `SELECT patient_id, system, code, time_kind AS "timeKind", min(time_start) AS start
     FROM element_record
     WHERE batch_id = $1 AND resource_type IN ('MedicationRequest', 'MedicationStatement') AND patient_id IN (
       SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 AND ($4::text[] IS NULL OR patient_id = ANY($4))
       ORDER BY patient_id LIMIT $2 OFFSET $3)
     GROUP BY patient_id, system, code, time_kind`,
    [batchId, limit, offset, ids]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// First and next new medication across the batch. params: { batch, patients }.
const journeyJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      journeys: startJourneys(),
    };
    const byPatient = await readMedications(db, p.batch, index * PER_CHUNK, PER_CHUNK, p.ids);
    // A medication with no name could be the first one, so it loses its date and the order is unknown (R5).
    for (const [patient, rows] of byPatient) {
      byPatient.set(patient, rows.map((r) => (state.names.has(key(r)) ? r : { ...r, start: null })));
    }
    addJourneys(state.journeys, byPatient);
    return state;
  },
  result: (state, p) => journeysOf(state, p),
  shown: (state, p) => journeysOf(state, p, true), // held in memory only (ND-57)
};

function journeysOf(state, p, open) {
  const found = finishJourneys(state.journeys, open);
  const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
  const paths = found.paths.map((r) => ({ ...r, first: r.first.map(withName), next: r.next && r.next.map(withName) }));
  return { batch: p.batch, ...found, paths };
}

// The days one element is recorded, for one slice of all patients, as Map(patient -> rows).
async function readDays(db, p, offset, limit) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id, time_kind AS "timeKind",
       CASE WHEN length(time_start) >= 10 THEN left(time_start, 10) END AS day
     FROM element_record
     WHERE batch_id = $1 AND system = $4 AND code = $5 AND patient_id IN (
       SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3)`,
    [p.batch, limit, offset, p.system, p.code]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// The selected element recorded again after a gap. params: { batch, patients, system, code }.
const recurrenceJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      meaning: (await readElements(db, p.batch)).find((e) => key(e) === key(p))?.meaning,
      counts: startRecurrence(),
    };
    addRecurrence(state.counts, await readDays(db, p, index * PER_CHUNK, PER_CHUNK));
    return state;
  },
  result: (state, p) => recurrenceOf(state, p),
  shown: (state, p) => recurrenceOf(state, p, true),
};

const recurrenceOf = (state, p, open) => ({
  batch: p.batch,
  element: { system: p.system, code: p.code, meaning: state.meaning },
  ...finishRecurrence(state.counts, open),
});

// Encounters per patient across the batch, among patients with any element record. params: { batch, patients }.
const encounterJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const { rows } = await db.query(
      `SELECT count(e.resource_id)::int AS n
       FROM unnest($2::text[]) AS x(patient_id)
       LEFT JOIN encounter_record e ON e.batch_id = $1 AND e.patient_id = x.patient_id
       GROUP BY x.patient_id`,
      [p.batch, await sliceOf(db, p, index, PER_CHUNK)]);
    return addEncounters(soFar ?? startEncounters(), rows.map((r) => r.n));
  },
  result: (counts, p) => ({ batch: p.batch, ...finishEncounters(counts) }),
  shown: (counts, p) => ({ batch: p.batch, ...finishEncounters(counts, true) }), // held in memory only (ND-57)
};

// Groups among the elements linked to one element. Two passes over the patients: the first finds the linked
// elements, the second counts them in pairs. params: { batch, patients, system, code }.
const communityJob = {
  total: (p) => 2 * coOccurrenceJob.total(p),
  chunk: async (index, p, soFar, db) => {
    const passes = coOccurrenceJob.total(p);
    if (index < passes) return coOccurrenceJob.chunk(index, p, soFar, db);
    const state = soFar;
    if (!state.pairs) {
      Object.assign(state, pickLinked(finishCounts(state.counts, p.patients)));
      state.pairs = startPairs(state.linked);
    }
    addPairs(state.pairs, await readFirstTimes(db, p.batch, (index - passes) * PER_CHUNK, PER_CHUNK), p, state.linked);
    return state;
  },
  result: (state, p) => {
    const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
    const found = findGroups(state.pairs, state.linked);
    return {
      batch: p.batch,
      element: withName({ system: p.system, code: p.code }),
      available: state.available,
      pairs: found.pairs,
      joins: found.joins,
      groups: found.groups.map((g) => g.map(withName)),
    };
  },
};

module.exports = { coOccurrenceJob, timingJob, compareJob, sequenceJob, journeyJob, recurrenceJob, encounterJob, communityJob, survivalJob, strataJob, similarJob, linkChecksJob, stabilityJob, readPeople };
