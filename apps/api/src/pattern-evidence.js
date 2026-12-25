const { stepsOf, elementsOf } = require('../../../packages/core/patterns/definition.js');
const { outcomeOf } = require('../../../packages/core/patterns/outcome.js');
const { stepTimes } = require('../../../packages/core/patterns/lab-steps.js');
const { evidenceFromStates } = require('../../../packages/core/patterns/evidence.js');
const { crudeStatistics } = require('../../../packages/core/patterns/statistics.js');
const { order } = require('../../../packages/core/elements/pairs.js');
const { at } = require('../../../packages/core/labs/spread.js');
const { readElements } = require('./elements.js');

const PER_CHUNK = 50;
const DAY = 86400000;

// How many steps a patient with A got through, by the same rule as the outcome, one step longer each time. An absent
// element stops the patient at its gap. The last step counts only when the whole pattern is completed, so it agrees
// with "B after A" even when something must be absent after it.
function stepsReached({ a, b, rest, lastSeen, absent = [] }, rule, found) {
  const last = rest.length + 2;
  let reached = 1;
  while (reached < last && outcomeOf({
    a, b, rest: rest.slice(0, reached - 1), lastSeen, absent: absent.filter((x) => x.after < reached),
  }, rule) === 'B after A') reached += 1;
  return reached === last && found !== 'B after A' ? last - 1 : reached;
}

// Days between the records that took a patient from one step to the next, by the outcome's own choice of record:
// the first of step 2, then the first of each later step that is not before the one reached.
function daysBetweenSteps({ a, b, rest }, reached) {
  const days = [];
  let [from] = a.filter(Boolean).sort();
  for (const [i, times] of [b, ...rest].slice(0, reached - 1).entries()) {
    const next = [...times].sort().find((t) => i === 0 || order(from, t) !== 'before');
    days.push((Date.parse(next.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY);
    from = next;
  }
  return days;
}

// Median and middle half of each gap, nearest rank. tallies: per gap, { days: patients }. A gap reached by
// under 5 patients gives nothing (ND-2). No shortest or longest, which would be one patient's own.
function gapsOf(tallies, least = 5) {
  return tallies.map((tally) => {
    const values = Object.entries(tally).flatMap(([days, n]) => Array(n).fill(Number(days))).sort((x, y) => x - y);
    if (values.length < least) return null;
    const [q1, median, q3] = [0.25, 0.5, 0.75].map((p) => at(values, p));
    return { q1, median, q3 };
  });
}

// Patients at each step, safe to store (ND-2). A number, '<5', or null: hidden because it would show a drop
// under 5 by subtraction. The last step is shown only when the "B after A" count is.
function funnelOf(reached, counts) {
  if (reached[0] < 5) return reached.map(() => '<5');
  const end = counts['B after A'];
  let above = reached[0];
  return reached.map((n, i) => {
    if (i === 0) return n;
    if (i === reached.length - 1) return end;
    if (n < 5) return '<5';
    if (above - n < 5 || (end !== '<5' && n - end < 5)) return null;
    above = n;
    return n;
  });
}

// The times one step was taken at. A plain element: every record. A lab element: only where its results are what
// the step says, each lab of an "any of these" step read on its own.
function timesOf(hits) {
  const plain = hits.filter(([, , , , is]) => !is).map(([, time]) => time);
  const labs = Map.groupBy(hits.filter(([, , , , is]) => is), ([, , system, code, is]) => JSON.stringify([system, code, is]));
  return [...plain, ...[...labs.values()].flatMap((mine) => {
    // The same result recorded twice is read once, as one data point.
    const results = [...new Map(mine.map(([, , , , , r]) => [JSON.stringify(r), r])).values()];
    return stepTimes(results, mine[0][4]);
  })];
}

// Every start time of each step, and the latest record time, for one slice of patients (ND-17).
// A time that is not written down comes back as null and is never skipped. COLLATE "C" makes dates sort as dates.
async function readTimes(db, batch, definition, offset, limit, patient = null) {
  const steps = stepsOf(definition);
  const absent = definition.absent ?? [];
  const wanted = [...steps, ...absent]; // the recorded steps first, then what must be absent
  const { rows } = await db.query(
    `WITH slice AS (SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 AND ($5::text IS NULL OR patient_id = $5)
       ORDER BY patient_id LIMIT $2 OFFSET $3),
     step AS (SELECT * FROM jsonb_to_recordset($4) AS s(i int, system text, code text, "is" text))
     SELECT r.patient_id,
       coalesce(jsonb_agg(jsonb_build_array(s.i, r.time_start, s.system, s.code, s."is", CASE WHEN s."is" IS NOT NULL THEN
         jsonb_build_object('time', r.time_start, 'timeKind', r.time_kind, 'flag', r.flag,
           'value', r.content->'valueQuantity'->'value', 'unit', r.content->'valueQuantity'->>'unit') END))
         FILTER (WHERE s.i IS NOT NULL), '[]') AS hits,
       GREATEST(max(r.time_start COLLATE "C"), max(r.time_end COLLATE "C")) AS "lastSeen"
     FROM element_record r JOIN slice USING (patient_id) LEFT JOIN step s ON s.system = r.system AND s.code = r.code
     WHERE r.batch_id = $1 GROUP BY r.patient_id ORDER BY r.patient_id`,
    [batch, limit, offset, JSON.stringify(wanted.flatMap((step, i) => elementsOf(step).map((element) => ({ i, ...element })))), patient]);
  return rows.map(({ patient_id: id, hits, lastSeen }) => {
    const times = wanted.map((_, i) => timesOf(hits.filter(([at]) => at === i)));
    const [a, b, ...rest] = times.slice(0, steps.length);
    return {
      id, a, b, rest, lastSeen,
      ...(absent.length && { absent: absent.map(({ after, within }, j) => ({ after, within, times: times[steps.length + j] })) }),
    };
  });
}

// Tests one pattern version on one batch (ND-11, ND-18). params: { pattern, version, batch, patients }.
// Only outcome states and tallies are kept between chunks, never a patient's times. The result is already masked (ND-2).
const patternEvidenceJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    let state = soFar;
    if (index === 0) {
      const { rows } = await db.query('SELECT definition, hash FROM pattern_version WHERE pattern_id = $1 AND version = $2',
        [p.pattern, p.version]);
      if (!rows[0]) throw new Error('No such pattern version');
      state = { ...rows[0], states: [], reached: stepsOf(rows[0].definition).map(() => 0),
        gaps: stepsOf(rows[0].definition).slice(1).map(() => ({})) };
    }
    const { definition } = state;
    for (const patient of await readTimes(db, p.batch, definition, index * PER_CHUNK, PER_CHUNK)) {
      const found = outcomeOf(patient, definition);
      if (!found) continue; // no A, not in this pattern
      state.states.push(found);
      // A job begun before the funnel has no tally, and gets none rather than a part one.
      const reached = state.reached ? stepsReached(patient, definition, found) : 0;
      for (let i = 0; i < reached; i += 1) state.reached[i] += 1;
      if (!state.gaps || reached < 2) continue;
      for (const [i, days] of daysBetweenSteps(patient, reached).entries()) {
        state.gaps[i][days] = (state.gaps[i][days] ?? 0) + 1;
      }
    }
    return state;
  },
  result: (state, p) => {
    const evidence = evidenceFromStates(state.states, state.definition);
    return {
      pattern: { id: p.pattern, version: p.version, hash: state.hash }, batch: p.batch, definition: state.definition,
      ...evidence, ...(state.reached && { funnel: funnelOf(state.reached, evidence.counts) }),
      ...(state.gaps && { gaps: gapsOf(state.gaps) }),
    };
  },
  // Called just before the job ends. Adds the run to the append-only table once, and only while this worker still
  // holds the job and the pattern is the job owner's. A restarted job finds its run already stored.
  store: async (db, job, result) => {
    const { rowCount } = await db.query(
      `INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result)
       SELECT j.owner, $3, $4, $5, $6::jsonb || jsonb_build_object('job', j.id::text)
       FROM job j JOIN pattern p ON p.id = $3 AND p.owner = j.owner
       WHERE j.id = $1 AND j.attempt = $2 AND j.state = 'running'
         AND NOT EXISTS (SELECT 1 FROM evidence_run e WHERE e.result->>'job' = j.id::text)`,
      [job.id, job.attempt, result.pattern.id, result.pattern.version, result.batch, JSON.stringify(result)]);
    if (rowCount === 1) return;
    const { rows } = await db.query("SELECT 1 FROM evidence_run WHERE result->>'job' = $1::text", [job.id]);
    if (!rows.length) throw new Error('The run could not be stored');
  },
};

// A stored run counted again with small counts shown (row P21.15a, ND-57). Its own kind, with no store, so nothing
// unmasked is kept: the job row gets the masked result, and the true one is held in memory to be read once.
const patternShownJob = {
  total: patternEvidenceJob.total,
  chunk: patternEvidenceJob.chunk,
  result: patternEvidenceJob.result,
  shown: (state, p) => {
    const crude = crudeStatistics(state.states, state.definition);
    return {
      pattern: { id: p.pattern, version: p.version, hash: state.hash }, batch: p.batch, definition: state.definition,
      ...crude, someHidden: false, funnel: state.reached, gaps: gapsOf(state.gaps, 1),
      // The names of the counts that are under 5, for the screen to mark.
      small: Object.keys(crude.counts).filter((name) => crude.counts[name] > 0 && crude.counts[name] < 5),
    };
  },
};

// What comes next (row P12.13a). An element counts for a patient who completed the chain when adding it as one more
// step would also be completed, by the outcome's own rule, so the count agrees with the pattern once saved.
const MOST_NEXT = 20;
const keyOf = (system, code) => JSON.stringify([system, code]);

// records: { element key: every start time of that element for the patient }.
function nextElements(patient, definition, records) {
  if (outcomeOf(patient, definition) !== 'B after A') return null;
  const steps = stepsOf(definition);
  const { windowDays, minFollowUpDays, stepWindows = Array(steps.length - 1).fill(windowDays) } = definition;
  const rule = { windowDays, minFollowUpDays, stepWindows: [...stepWindows, windowDays] };
  // An element of the last step, or one that must be absent after it, cannot be the next step.
  const barred = new Set([steps.at(-1), ...(definition.absent ?? []).filter((x) => x.after === steps.length - 1)]
    .flatMap(elementsOf).map((e) => keyOf(e.system, e.code)));
  return Object.entries(records).filter(([key, times]) => !barred.has(key)
    && outcomeOf({ ...patient, rest: [...patient.rest, times] }, rule) === 'B after A').map(([key]) => key);
}

// Masked (ND-2): a count under 5 is not listed, and one within 4 of all who completed is hidden, as the funnel does.
// Base rate: patients in the batch with the element at any time, out of all patients.
function nextOf({ completed, tallies, elements }, patients) {
  if (completed < 5) return { completed: '<5', elements: [] };
  const found = new Map(elements.map((e) => [keyOf(e.system, e.code), e]));
  const list = Object.entries(tallies).filter(([, n]) => n >= 5)
    .sort(([x, m], [y, n]) => n - m || (x < y ? -1 : 1)).slice(0, MOST_NEXT).map(([key, n]) => {
      const { system, code, meaning, patients: base } = found.get(key);
      const hidden = completed - n > 0 && completed - n < 5;
      const hiddenBase = base < 5 || (patients - base > 0 && patients - base < 5);
      return {
        system, code, meaning, patients: hidden ? null : n, share: hidden ? null : n / completed,
        baseRate: hiddenBase ? null : base / patients,
      };
    });
  return { completed, elements: list };
}

async function readRecords(db, batch, ids) {
  const { rows } = await db.query(
    `SELECT patient_id AS id, system, code, time_start AS time FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) AND code IS NOT NULL`, [batch, ids]);
  const byPatient = new Map(ids.map((id) => [id, {}]));
  for (const { id, system, code, time } of rows) (byPatient.get(id)[keyOf(system, code)] ??= []).push(time);
  return byPatient;
}

// params: { definition, batch, patients }. Nothing is stored beyond the job's own masked result.
const patternNextJob = {
  total: patternEvidenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { completed: 0, tallies: {} };
    const slice = await readTimes(db, p.batch, p.definition, index * PER_CHUNK, PER_CHUNK);
    const records = await readRecords(db, p.batch, slice.map((x) => x.id));
    for (const patient of slice) {
      const keys = nextElements(patient, p.definition, records.get(patient.id));
      if (!keys) continue;
      state.completed += 1;
      for (const key of keys) state.tallies[key] = (state.tallies[key] ?? 0) + 1;
    }
    // Names and base counts come from the one meaning layer (ND-13), once, at the end.
    if (index === patternEvidenceJob.total(p) - 1) state.elements = await readElements(db, p.batch);
    return state;
  },
  result: (state, p) => ({
    batch: p.batch, definition: p.definition, nextWindowDays: p.definition.windowDays, ...nextOf(state, p.patients),
    limits: [
      `"Next" is a record after the last step, within ${p.definition.windowDays} days of it.`,
      'Base rate is all patients in the batch with the element at any time, so the two are not like for like.',
      'Order in these records is not proof of cause, and a missing record is not a negative finding.',
      // Only those who completed the chain as it stands are counted; a new step can shorten that last absent gap.
      ...(p.definition.absent?.some((x) => x.after === stepsOf(p.definition).length - 1)
        ? ['The chain ends with an absent step, so the count after saving a next step may differ.'] : []),
    ],
  }),
};

// Who stopped at each step and who completed (row P12.14c), by the funnel's own rule. groups[i]: stopped at step
// i + 1; the last: completed every step. Ids are unmasked, for the owner's own session only (ND-2, ND-7).
// params: { definition, batch, patients }.
const patternPatientsJob = {
  total: patternEvidenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { groups: stepsOf(p.definition).map(() => []) };
    for (const patient of await readTimes(db, p.batch, p.definition, index * PER_CHUNK, PER_CHUNK)) {
      const found = outcomeOf(patient, p.definition);
      if (found) state.groups[stepsReached(patient, p.definition, found) - 1].push([patient.id, found]);
    }
    return state;
  },
  result: ({ groups }, p) => ({ batch: p.batch, groups }),
};

module.exports = { patternEvidenceJob, patternShownJob, patternNextJob, patternPatientsJob, funnelOf, gapsOf, readTimes, readRecords, stepsReached, PER_CHUNK };
