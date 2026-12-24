const { createHash } = require('node:crypto');
const express = require('express');
const { reportOf } = require('../../../packages/core/research/report.js');
const { formatNumber } = require('../../../packages/core/format/number.js');
const { episodesOf, GAP_DAYS } = require('../../../packages/core/elements/episodes.js');
const { nodesOf } = require('../../../packages/core/elements/events.js');
const { maskSmall, markSmall } = require('../../../packages/core/elements/small-cells.js');
const { pairTreatments } = require('../../../packages/core/elements/pairs.js');
const { trajectoryOf } = require('../../../packages/core/elements/trajectory.js');
const { patientSteps } = require('../../../packages/core/patterns/patient-steps.js');
const { readTimes } = require('./pattern-evidence.js');
const { flagOf } = require('../../../packages/core/labs/flag.js');
const { DEFAULT_DIAGNOSIS_CLASSES, isIntervention } = require('../../../packages/core/elements/classify.js');
const { MODES, comorbiditiesOf, matchPatients, remainingIds, seriesOf } = require('../../../packages/core/insights/select.js');
const { align } = require('../../../packages/core/ml/align.js');
const { timelines } = require('../../../packages/core/ml/timelines.js');
const { KINDS } = require('./methods.js');
const { getBatch } = require('./batches.js');
const { cleanRequest } = require('./similar-group.js');
const { addJob, getJob } = require('./jobs.js');
const { take } = require('./reveal-hold.js');
const { researchParams } = require('./research.js');
const { templateRouter } = require('./research-templates.js');
const { countBatch, listPatients, readElements, readPoints, readUnidentified } = require('./elements.js');
const { countEveryone } = require('./population-coverage.js');
const { cleanFilter, selectPatients, UNSAFE } = require('./population-filter.js');
const { patientsBehind } = require('./count-patients.js');
const { readInsightPoints, readInsightRows } = require('./insights.js');
const { readQuality } = require('./quality.js');

const byClass = (elements) => [...new Set(elements.map((e) => e.class))].sort()
  .map((name) => ({ class: name, elements: elements.filter((e) => e.class === name) }));

// Observations: those with a number value or listed as a lab, then the rest.
const byValue = (elements) => [['Labs and measurements', true], ['Other observations', false]]
  .map(([title, lab]) => ({ class: title, elements: elements.filter((e) => (e.kind === 'investigation') === lab) }))
  .filter((group) => group.elements.length);

// Treatments are grouped by what was done, not by the finding classes.
const byKind = (elements) => [['treatment', 'Medications and treatments'], ['procedure', 'Procedures']]
  .map(([kind, title]) => ({ class: title, elements: elements.filter((e) => e.kind === kind) }))
  .filter((group) => group.elements.length);

const PAGE = 200;

// Newest first. The change is from the previous value in the same unit; stored values stay exact (R6).
function labRows(points) {
  return points.map((p, i) => {
    const { value, unit } = p.content?.valueQuantity ?? {};
    const before = points.slice(0, i).findLast((q) => q.content?.valueQuantity?.unit === unit)
      ?.content.valueQuantity.value;
    const number = Number.isFinite(value);
    return {
      time: p.time_start, timeKind: p.time_kind, value: value ?? null, unit: unit ?? null,
      shown: number ? formatNumber(value) : null,
      change: number && Number.isFinite(before) ? formatNumber(value - before) : null,
      status: p.content?.status ?? null, ...flagOf(value, unit, p.flag ?? {}),
    };
  }).reverse();
}

// Each element once, at its earliest time.
function firstTimes(elements, points) {
  return elements.map(({ system, code, meaning, resourceType }) => {
    const [first] = points.filter((p) => p.system === system && p.code === code
      && (!resourceType || p.resource_type === resourceType) && p.time_start)
      .sort((a, b) => a.time_start.localeCompare(b.time_start));
    return { system, code, meaning, start: first?.time_start ?? null, timeKind: first?.time_kind ?? null };
  });
}

// Read-only views of one batch. Only its owner sees it; anyone else gets "not found".
function viewRouter(db) {
  const router = express.Router();
  router.use(templateRouter(db));

  router.param('batch', async (req, res, next, id) => {
    const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    res.locals.auditDetail = { batch: batch.id };
    next();
  });

  // The owner's imported batches, newest first, for the screens to choose from.
  router.get('/api/batches', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT id, name, completed_at AS "completedAt" FROM batch
       WHERE owner = $1 AND state = 'complete' ORDER BY id DESC`,
      [res.locals.user]);
    res.json({ batches: rows });
  });

  // Saved investigations: the state of the screen only, so reopening counts again (ND-4: added, never changed).
  router.get('/api/batches/:batch/investigations', async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, name, state, created_at AS "createdAt" FROM saved_investigation
       WHERE owner = $1 AND batch_id = $2 AND state->>'kind' IS NULL ORDER BY id DESC LIMIT 100`,
      [res.locals.user, req.params.batch]);
    res.json({ investigations: rows });
  });

  router.post('/api/batches/:batch/investigations', express.json({ limit: '4kb' }), async (req, res) => {
    const { batch } = req.params;
    const { name, element, linked, lens, mode } = req.body ?? {};
    const title = typeof name === 'string' ? name.trim() : '';
    if (!title || title.length > 120) return void res.status(400).json({ error: 'name needs 1 to 120 characters' });
    if (!['links', 'time', 'cohorts', 'labs', 'evidence'].includes(lens) || !['signal', 'explore'].includes(mode)) {
      return void res.status(400).json({ error: 'Unknown lens or mode' });
    }
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const [from, to] = [element, linked].map((x) => elements.find((e) => e.system === x?.system && e.code === x?.code));
    if (!from || !to || from === to) return void res.status(404).json({ error: 'Two different named elements are needed' });
    const side = ({ system, code }) => ({ system, code });
    // Only these fields are kept, whatever else was sent.
    const state = { element: side(from), linked: side(to), lens, mode };
    const { rows } = await db.query(
      `INSERT INTO saved_investigation (owner, batch_id, name, state) VALUES ($1, $2, $3, $4) RETURNING id`,
      [res.locals.user, batch, title, JSON.stringify(state)]);
    res.locals.auditDetail = { batch, investigation: rows[0].id };
    res.status(201).json(rows[0]);
  });

  // Saved similar views (row P13.18): the conditions only, in the same table, marked by kind.
  router.get('/api/batches/:batch/similar-views', async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, name, state->'request' AS request, created_at AS "createdAt" FROM saved_investigation
       WHERE owner = $1 AND batch_id = $2 AND state->>'kind' = 'similar' ORDER BY id DESC LIMIT 100`,
      [res.locals.user, req.params.batch]);
    res.json({ views: rows });
  });

  router.post('/api/batches/:batch/similar-views', express.json({ limit: '32kb' }), async (req, res) => {
    const { batch } = req.params;
    const title = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!title || title.length > 120) return void res.status(400).json({ error: 'name needs 1 to 120 characters' });
    let request;
    try {
      // Only the fields a lens reads are kept, whatever else was sent.
      request = cleanRequest(req.body.request);
    } catch (error) {
      return void res.status(400).json({ error: error.message });
    }
    const { rows } = await db.query(
      `INSERT INTO saved_investigation (owner, batch_id, name, state) VALUES ($1, $2, $3, $4) RETURNING id`,
      [res.locals.user, batch, title, JSON.stringify({ kind: 'similar', request })]);
    res.locals.auditDetail = { batch, view: rows[0].id };
    res.status(201).json(rows[0]);
  });

  // Element dictionary. ?class=a,b filters the list; totals always cover the whole batch.
  router.get('/api/batches/:batch/elements', async (req, res) => {
    const classes = typeof req.query.class === 'string' ? req.query.class.split(',') : undefined;
    res.json({
      totals: await countBatch(db, req.params.batch),
      elements: await readElements(db, req.params.batch, { classes }),
    });
  });

  router.get('/api/batches/:batch/patients', async (req, res) => {
    const offset = /^\d{1,9}$/.test(req.query.offset) ? Number(req.query.offset) : 0;
    const { search: text, limit: size } = req.query;
    const search = typeof text === 'string' && !text.includes('\0') ? text.trim().slice(0, 100) : '';
    const limit = /^[1-9]\d{0,2}$/.test(size) ? Math.min(Number(size), 200) : 200;
    res.json(await listPatients(db, req.params.batch, { offset, limit, search }));
  });

  router.get('/api/batches/:batch/patients/:patient', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    const { records, dataPoints, elements } = await countBatch(db, batch, { patient });
    if (!records) return void res.status(404).json({ error: 'No such patient' });
    res.json({ patientId: patient, records, dataPoints, elements });
  });

  // Two patients' paths side by side (row P30.5a). One kind of date (ND-5), same batch only (ND-38).
  router.get('/api/batches/:batch/patients/:patient/alignment', async (req, res) => {
    const { batch, patient } = req.params;
    const { other, timeKind = 'onset' } = req.query;
    res.locals.auditDetail = { batch, patient };
    if (typeof other !== 'string' || !other || other.length > 200 || other.includes('\0') || other === patient
      || !KINDS.includes(timeKind)) {
      return void res.status(400).json({ error: 'Another patient and a kind of date are needed' });
    }
    res.locals.auditDetail = { batch, patient, other };
    const { rows } = await db.query(
      `SELECT patient_id, system, code, time_kind AS "timeKind", min(time_start) FILTER (WHERE length(time_start) >= 10) AS start
       FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) AND code IS NOT NULL
       GROUP BY patient_id, system, code, time_kind`, [batch, [patient, other]]);
    const names = new Map((await readElements(db, batch)).filter((e) => e.identified).map((e) => [`${e.system}|${e.code}`, e.meaning]));
    const found = Map.groupBy(rows, (r) => r.patient_id);
    if (!found.has(patient) || !found.has(other)) return void res.status(404).json({ error: 'No such patient' });
    const named = new Map([...found].map(([id, list]) => [id, list.filter((r) => names.has(`${r.system}|${r.code}`))]));
    const { timelines: paths, leftOut } = timelines(named, timeKind);
    const result = align(paths.get(patient) ?? [], paths.get(other) ?? []);
    const step = (s) => s && { day: s.day, names: s.codes.map((c) => names.get(c)) };
    res.json({
      patient, other, timeKind, leftOut: leftOut.codes, distance: result.distance,
      rows: result.rows.map((r) => ({ a: step(r.a), b: step(r.b), shared: r.shared.map((c) => names.get(c)) })),
    });
  });

  // Starts the search for unusual records to check (row P31.2a).
  router.post('/api/batches/:batch/odd-records', async (req, res) => {
    const { batch } = req.params;
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'odd-records', { batch, patients });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  // Starts the search for patients with a similar history, in this batch only.
  router.post('/api/batches/:batch/patients/:patient/similar', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'similar', { batch, patients, patient });
    res.locals.auditDetail = { batch, patient, job };
    res.status(202).json({ job });
  });

  // Starts the similar-patient group (row P13.4). Body: { mode, k, features }, so codes stay out of the address.
  router.post('/api/batches/:batch/similar-group', express.json({ limit: '32kb' }), async (req, res) => {
    const { batch } = req.params;
    let request;
    try {
      request = cleanRequest(req.body);
    } catch (error) {
      return void res.status(400).json({ error: error.message });
    }
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'similar-group', { batch, patients, request });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  // Conditions default to the diagnosis classes (R1); ?class=all or ?class=a,b changes that.
  // Treatments are only elements of kind treatment: unmatched is never a treatment (ND-14).
  router.get('/api/batches/:batch/patients/:patient/conditions-treatments', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    const asked = typeof req.query.class === 'string' ? req.query.class : undefined;
    const classes = asked === 'all' ? undefined : asked?.split(',') ?? DEFAULT_DIAGNOSIS_CLASSES;
    const conditions = await readElements(db, batch, { patient, classes, resourceType: 'Condition' });
    const treatments = (await readElements(db, batch, { patient })).filter(isIntervention);
    res.json({
      conditions: byClass(conditions), treatments: byKind(treatments),
      unidentified: await readUnidentified(db, batch, { patient }),
    });
  });

  // Labs. Without ?system and ?code: one line per element. With them: that element's rows, a page at a time (R13).
  router.get('/api/batches/:batch/patients/:patient/labs', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    const { system, code } = req.query;
    const elements = await readElements(db, batch, { patient, resourceType: 'Observation' });
    if (!code) return void res.json({ elements });
    const element = elements.find((e) => e.code === code && e.system === system);
    if (!element) return void res.status(404).json({ error: 'No such element' });
    const offset = /^\d{1,9}$/.test(req.query.offset) ? Number(req.query.offset) : 0;
    const points = (await readPoints(db, batch, patient, 'Observation'))
      .filter((p) => p.code === code && p.system === system);
    res.json({ element, total: points.length, offset, rows: labRows(points).slice(offset, offset + PAGE) });
  });

  // One patient's data points of one element, each date with its kind (ND-5), a page at a time (row P19.3).
  // Without a date they stay listed, last (ND-17).
  router.get('/api/batches/:batch/patients/:patient/records', async (req, res) => {
    const { batch, patient } = req.params;
    const { system, code } = req.query;
    res.locals.auditDetail = { batch, patient, system, code };
    const points = typeof system === 'string' && typeof code === 'string'
      ? (await readPoints(db, batch, patient)).filter((p) => p.system === system && p.code === code) : [];
    if (!points.length) return void res.status(404).json({ error: 'No such patient or element' });
    points.sort((a, b) => (a.time_start ?? '9999').localeCompare(b.time_start ?? '9999'));
    const offset = /^\d{1,9}$/.test(req.query.offset) ? Number(req.query.offset) : 0;
    res.json({
      system, code, total: points.length, offset,
      records: points.slice(offset, offset + PAGE).map((p) => ({
        resourceType: p.resource_type, timeKind: p.time_kind, start: p.time_start, end: p.time_end,
        value: p.content?.valueQuantity?.value ?? p.content?.valueInteger ?? null,
        unit: p.content?.valueQuantity?.unit ?? null, status: p.content?.status ?? p.content?.clinicalStatus?.coding?.[0]?.code ?? null,
      })),
    });
  });

  // The patient's documented changes in date order (row P19.10).
  router.get('/api/batches/:batch/patients/:patient/trajectory', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    res.json(trajectoryOf(await readElements(db, batch, { patient }), await readPoints(db, batch, patient)));
  });

  // One patient against the steps of one of the owner's patterns (row P19.12a).
  router.get('/api/batches/:batch/patients/:patient/patterns/:pattern/versions/:version', async (req, res) => {
    const { batch, patient, pattern, version } = req.params;
    res.locals.auditDetail = { batch, patient, pattern, version };
    const { rows: [found] } = /^[1-9]\d{0,17}$/.test(pattern) && /^[1-9]\d{0,8}$/.test(version) ? await db.query(
      `SELECT v.definition FROM pattern p JOIN pattern_version v ON v.pattern_id = p.id
       WHERE p.id = $1 AND v.version = $2 AND p.owner = $3 AND p.deleted_at IS NULL`,
      [pattern, version, res.locals.user]) : { rows: [] };
    if (!found) return void res.status(404).json({ error: 'No such pattern version' });
    const [times] = await readTimes(db, batch, found.definition, 0, 1, patient);
    if (!times) return void res.status(404).json({ error: 'No such patient' });
    res.json(patientSteps(times, found.definition));
  });

  // Treatments that follow a diagnosis, those already running, and why a pair is missing (R2).
  router.get('/api/batches/:batch/patients/:patient/treatment-pairs', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    // Elements with no name are never paired (R5).
    const named = async (options) => (await readElements(db, batch, { patient, ...options }))
      .filter((e) => e.identified);
    const diagnoses = await named({ classes: DEFAULT_DIAGNOSIS_CLASSES, resourceType: 'Condition' });
    const treatments = (await named()).filter((e) => e.kind === 'treatment');
    const points = await readPoints(db, batch, patient);
    res.json(pairTreatments(
      firstTimes(diagnoses.map((e) => ({ ...e, resourceType: 'Condition' })), points),
      firstTimes(treatments, points)));
  });

  // Timeline: episodes as bars, one-offs as ticks (R3). Same class filter as the conditions list (R1).
  router.get('/api/batches/:batch/patients/:patient/timeline', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    const conditions = await readElements(db, batch, {
      patient, classes: DEFAULT_DIAGNOSIS_CLASSES, resourceType: 'Condition',
    });
    const treatments = (await readElements(db, batch, { patient })).filter(isIntervention);
    const points = await readPoints(db, batch, patient);
    const lane = (e) => ({
      system: e.system, code: e.code, meaning: e.meaning, class: e.class, kind: e.kind,
      ...episodesOf(points.filter((p) => p.system === e.system && p.code === e.code)),
    });
    res.json({ gapDays: GAP_DAYS, lanes: [...conditions, ...treatments].map(lane) });
  });

  // Decision nodes (R8). Conditions use the default diagnosis classes (R1); unidentified items stay visible (R5).
  router.get('/api/batches/:batch/patients/:patient/events', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    const names = new Map((await readElements(db, batch, { patient })).map((e) => [`${e.system}|${e.code}`, e]));
    const shown = (await readPoints(db, batch, patient)).filter((p) => (p.resource_type === 'Condition'
      ? DEFAULT_DIAGNOSIS_CLASSES.includes(names.get(`${p.system}|${p.code}`)?.class)
      : ['MedicationRequest', 'MedicationStatement', 'Procedure'].includes(p.resource_type)));
    const nodes = nodesOf(shown).map((n) => ({
      ...n, events: n.events.map((e) => ({ ...e, meaning: names.get(`${e.system}|${e.code}`)?.meaning ?? null })),
    }));
    res.json({ nodes });
  });

  // The filter of a Population request (row P15.7): { ids, withRecords }, {} for none, or null once refused.
  async function filtered(req, res) {
    let filter;
    try {
      filter = cleanFilter(req.body?.filter);
    } catch (error) {
      res.status(400).json({ error: error.message });
      return null;
    }
    res.locals.auditDetail = { batch: req.params.batch, ...(filter && { filteredBy: filter.by }) };
    if (!filter) return {};
    const found = await selectPatients(db, req.params.batch, filter);
    return found ?? (res.status(400).json({ error: UNSAFE }), null);
  }
  const filterBody = express.json({ limit: '2kb' });

  // Starts one count over the whole batch, or over the patients the filter picks.
  async function startPopulation(req, res, kind, params = {}) {
    const found = await filtered(req, res);
    if (!found) return;
    const { batch } = req.params;
    const ids = kind === 'population-coverage' ? found.ids : found.withRecords;
    const whole = async () => (kind === 'population-coverage'
      ? countEveryone(db, batch) : (await countBatch(db, batch)).patients);
    const patients = ids ? ids.length : await whole();
    const job = await addJob(db, res.locals.user, kind, { batch, patients, ...params, ...(ids && { ids }) });
    res.locals.auditDetail = { ...res.locals.auditDetail, job, ...(params.reveal && { reveal: true }) };
    res.status(202).json({ job });
  }

  // Starts the feasibility check or a run of a template (rows P16.3, P16.4). Body: { template, elements }.
  for (const [path, kind] of [['feasibility', 'research-feasibility'], ['run', 'research-run']]) {
    router.post(`/api/batches/:batch/research/${path}`, express.json({ limit: '16kb' }), async (req, res) => {
      const { batch } = req.params;
      let params;
      try {
        params = await researchParams(db, batch, req.body, res.locals.user);
      } catch (error) {
        return void res.status(400).json({ error: error.message });
      }
      const job = await addJob(db, res.locals.user, kind, params);
      res.locals.auditDetail = { batch, job, template: params.template.id };
      res.status(202).json({ job });
    });
  }

  // The owner's stored runs on this batch, newest first.
  router.get('/api/batches/:batch/research/runs', async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, template_id AS "templateId", template_version AS "templateVersion", elements, result,
         created_at AS "createdAt"
       FROM research_run WHERE owner = $1 AND batch_id = $2 ORDER BY id DESC LIMIT 100`,
      [res.locals.user, req.params.batch]);
    res.json({ runs: rows });
  });

  // Downloads one of the owner's runs as a masked report (row P16.14). The manifest at the end holds the
  // checksum of everything above it, and the audit log keeps the same one (ND-22).
  router.get('/api/batches/:batch/research/runs/:run/report', async (req, res) => {
    const { batch, run } = req.params;
    const { rows: [found] } = /^[1-9]\d{0,17}$/.test(run) ? await db.query(
      `SELECT id, created_at AS "createdAt", template, result FROM research_run
       WHERE id = $1 AND batch_id = $2 AND owner = $3`, [run, batch, res.locals.user]) : { rows: [] };
    if (!found) return void res.status(404).json({ error: 'No such run' });
    const body = reportOf({ ...found, createdAt: found.createdAt.toISOString() });
    const sha256 = createHash('sha256').update(body).digest('hex');
    res.locals.auditDetail = { batch, run: found.id, export: 'research-report', sha256 };
    res.attachment(`research-run-${found.id}.md`).type('text/markdown; charset=utf-8')
      .send(`${body}\n---\nManifest: research run ${found.id}; SHA-256 of the text above this line: ${sha256}\n`);
  });

  // Population counterpart of the patient tables: aggregate only, small groups masked, no dates (ND-2, ND-19).
  // reveal: the owner asked to see small groups (ND-57). Each use is audited.
  async function tables(req, res, patients, reveal = false) {
    const { batch } = req.params;
    if (reveal) res.locals.auditDetail = { ...res.locals.auditDetail, reveal: true };
    // Every recorded condition, grouped by class, so nothing imported is left out.
    const conditions = await readElements(db, batch, { patients, resourceType: 'Condition' });
    const treatments = (await readElements(db, batch, { patients })).filter(isIntervention);
    const observations = await readElements(db, batch, { patients, resourceType: 'Observation' });
    const safe = (elements, show) => elements.map(({ dates: _dates, ...e }) => show(e));
    const counted = reveal ? markSmall : maskSmall;
    res.json({
      conditions: byClass(safe(conditions, counted)), treatments: byKind(safe(treatments, counted)),
      observations: byValue(safe(observations, counted)),
    });
  }
  router.get('/api/batches/:batch/population/conditions-treatments',
    (req, res) => tables(req, res, undefined, req.query.reveal === '1'));
  router.post('/api/batches/:batch/population/conditions-treatments', filterBody, async (req, res) => {
    const found = await filtered(req, res);
    if (found) await tables(req, res, found.withRecords, req.body?.reveal === true);
  });

  // The Population counts (rows P12.16, P12.17a, P15.2, P15.4, P15.6). Body: { filter } or nothing. Owner only.
  for (const name of ['overview', 'groups', 'burden', 'labs', 'coverage', 'treatment-pairs']) {
    const kind = name === 'treatment-pairs' ? 'population-pairs' : `population-${name}`;
    // Pair counts, coverage, burden, overview, lab summary, heatmaps and element detail below can also be asked with small groups shown (ND-57).
    router.post(`/api/batches/:batch/population/${name}`, filterBody, (req, res) => startPopulation(req, res, kind,
      ['treatment-pairs', 'coverage', 'burden', 'overview', 'labs', 'groups'].includes(name) && req.body?.reveal === true ? { reveal: true } : {}));
  }

  // The shown result of a reveal count: once, to the batch owner who asked, and audited (ND-57).
  router.get('/api/batches/:batch/population/shown/:job', async (req, res) => {
    const { batch, job: id } = req.params;
    res.locals.auditDetail = { batch, job: id, reveal: true };
    const job = /^[1-9]\d{0,17}$/.test(id) ? await getJob(db, id, res.locals.user) : null;
    const result = job?.params.batch === batch && job.state === 'done' ? take(id, res.locals.user) : null;
    if (!result) return void res.status(404).json({ error: 'The shown counts are no longer held; count again' });
    res.json(result);
  });

  // Starts the detail of one element (rows P12.18a and b). Body: { system, code }. Owner only.
  router.post('/api/batches/:batch/population/element', filterBody, async (req, res) => {
    const { batch } = req.params;
    const { system, code } = req.body ?? {};
    if (typeof system !== 'string' || typeof code !== 'string') {
      return void res.status(400).json({ error: 'system and code are needed' });
    }
    if (!(await readElements(db, batch)).some((e) => e.system === system && e.code === code)) {
      return void res.status(404).json({ error: 'No element with that code in this batch' });
    }
    await startPopulation(req, res, 'population-element',
      { system, code, ...(req.body.reveal === true && { reveal: true }) });
  });

  // The patients behind a count, to open their pages (row P10.7a). POST, so codes stay out of the address.
  router.post('/api/batches/:batch/count-patients', express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const found = await patientsBehind(db, batch, req.body);
    if (found.error) return void res.status(found.status).json({ error: found.error });
    const { element, with: other, filter } = req.body;
    // Codes and counts only: no patient ids go into the audit log.
    res.locals.auditDetail = {
      batch, element: `${element.system}|${element.code}`, ...(other && { with: `${other.system}|${other.code}` }),
      ...(filter && { filtered: filter.by }), total: found.total, offset: found.offset,
    };
    res.json(found);
  });

  // Compares two cohorts, each named by an element (row P18.5). Body: { a, b, outcome?, minFollowUpDays? }.
  router.post('/api/batches/:batch/comparison', express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const { a, b, outcome, minFollowUpDays = 90 } = req.body ?? {};
    const known = await readElements(db, batch);
    const picked = [a, b, ...(outcome === undefined ? [] : [outcome])]
      .map((ref) => known.find((e) => e.system === ref?.system && e.code === ref?.code));
    if (picked.includes(undefined) || new Set(picked).size !== picked.length) {
      return void res.status(400).json({ error: 'Pick different elements of this batch' });
    }
    if (!Number.isInteger(minFollowUpDays) || minFollowUpDays < 0 || minFollowUpDays > 36500) {
      return void res.status(400).json({ error: 'minFollowUpDays is a whole number from 0 to 36500' });
    }
    const [first, second, third] = picked.map(({ system, code }) => ({ system, code }));
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'cohort-comparison',
      { batch, patients, a: first, b: second, ...(third && { outcome: third }), minFollowUpDays });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  // Investigation order and treatment transitions over the whole batch (row P18.7).
  router.post('/api/batches/:batch/care-path', async (req, res) => {
    const { batch } = req.params;
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'care-path', { batch, patients });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  // Counts by year, sex and age band for one element (row P18.9). Body: { system, code }.
  router.post('/api/batches/:batch/surveillance', express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const found = (await readElements(db, batch))
      .find((e) => e.system === req.body?.system && e.code === req.body?.code);
    if (!found) return void res.status(400).json({ error: 'Pick an element of this batch' });
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'surveillance',
      { batch, patients, system: found.system, code: found.code });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  // Insights (plan section 14). POST, so ticked codes and unticked comorbidities stay out of the address.
  // Body: selected and excluded as [{system, code}], mode "both" or "any". Replies 400 or 404 itself.
  async function insightMatch(req, res) {
    const { batch } = req.params;
    const { selected, mode, excluded = [] } = req.body ?? {};
    const isList = (list) => Array.isArray(list)
      && list.every((e) => typeof e?.system === 'string' && typeof e.code === 'string');
    if (!MODES.includes(mode) || !isList(selected) || !isList(excluded) || !selected.length || selected.length > 50) {
      return void res.status(400).json({ error: 'mode both or any, and 1 to 50 selected elements, are needed' });
    }
    const elements = await readElements(db, batch);
    const names = new Map(elements.map((e) => [`${e.system}|${e.code}`, e]));
    if (!selected.every((e) => names.has(`${e.system}|${e.code}`))) {
      return void res.status(404).json({ error: 'No element with that code in this batch' });
    }
    const byPatient = await readInsightRows(db, batch, selected);
    return { byPatient, ids: matchPatients(byPatient, selected, mode), selected, excluded, names };
  }
  const insightBody = express.json({ limit: '256kb' });

  // The ids left after the unticked comorbidities, a page at a time. matched counts them before that.
  router.post('/api/batches/:batch/insights/patients', insightBody, async (req, res) => {
    const found = await insightMatch(req, res);
    if (!found) return;
    const ids = remainingIds(found.byPatient, found.ids, found.excluded);
    const offset = Number.isSafeInteger(req.body.offset) && req.body.offset > 0 ? req.body.offset : 0;
    res.locals.auditDetail = { batch: req.params.batch, patients: ids.length, offset };
    res.json({ matched: found.ids.length, total: ids.length, offset, patientIds: ids.slice(offset, offset + PAGE) });
  });

  // Counted over every matched patient, so an unticked item stays listed and can be ticked again.
  router.post('/api/batches/:batch/insights/comorbidities', insightBody, async (req, res) => {
    const found = await insightMatch(req, res);
    if (!found) return;
    const comorbidities = comorbiditiesOf(found.byPatient, found.ids, found.selected).map((c) => {
      const { meaning, class: name } = found.names.get(`${c.system}|${c.code}`);
      return { ...c, meaning, class: name };
    });
    res.locals.auditDetail = { batch: req.params.batch, patients: found.ids.length };
    res.json({ matched: found.ids.length, comorbidities });
  });

  // Data points of the ticked elements for the remaining ids, a page of patients at a time.
  router.post('/api/batches/:batch/insights/data', insightBody, async (req, res) => {
    const found = await insightMatch(req, res);
    if (!found) return;
    const ids = remainingIds(found.byPatient, found.ids, found.excluded);
    const offset = Number.isSafeInteger(req.body.offset) && req.body.offset > 0 ? req.body.offset : 0;
    const patientIds = ids.slice(offset, offset + PAGE);
    const rows = await readInsightPoints(db, req.params.batch, found.selected, patientIds);
    const series = seriesOf(rows).map((s) => {
      const { meaning } = found.names.get(`${s.system}|${s.code}`);
      return { ...s, meaning };
    });
    res.locals.auditDetail = { batch: req.params.batch, patients: ids.length, offset };
    res.json({ total: ids.length, offset, patientIds, series });
  });

  // Gaps in the imported records, by resource type.
  router.get('/api/batches/:batch/quality', async (req, res) => {
    res.json(await readQuality(db, req.params.batch));
  });

  // Starts a comparison of two groups, one per named element.
  router.post('/api/batches/:batch/compare', express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const find = (x) => elements.find((e) => e.system === x?.system && e.code === x?.code);
    const [first, second] = [find(req.body), find(req.body?.other)];
    if (!first || !second || first === second) {
      return void res.status(404).json({ error: 'Two different named elements from this batch are needed' });
    }
    const third = req.body.within === undefined ? null : find(req.body.within);
    if (req.body.within !== undefined && (!third || third === first || third === second)) {
      return void res.status(404).json({ error: 'The third element must be another named element' });
    }
    const side = ({ system, code }) => ({ system, code });
    const { patients } = await countBatch(db, batch);
    const reveal = req.body.reveal === true; // small groups shown (ND-57)
    const job = await addJob(db, res.locals.user, 'compare',
      { batch, patients, ...side(first), other: side(second), ...(third && { within: side(third) }), ...(reveal && { reveal }) });
    res.locals.auditDetail = { batch, job, ...(reveal && { reveal }) };
    res.status(202).json({ job });
  });

  // Starts one lab's values in the two compared groups. The names kept with the groups are for the screen.
  router.post('/api/batches/:batch/lab-groups', express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const [lab, first, second] = [req.body, req.body?.first, req.body?.second]
      .map((x) => elements.find((e) => e.system === x?.system && e.code === x?.code));
    if (!lab || !first || !second || first === second) {
      return void res.status(404).json({ error: 'A named lab and two different named elements are needed' });
    }
    const side = ({ system, code, meaning }) => ({ system, code, meaning });
    const { patients } = await countBatch(db, batch);
    const job = await addJob(db, res.locals.user, 'lab-groups',
      { batch, patients, system: lab.system, code: lab.code, first: side(first), second: side(second) });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  // Starts a grid of two labs against each other.
  router.post('/api/batches/:batch/lab-scatter', express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const [first, second] = [req.body?.first, req.body?.second]
      .map((x) => elements.find((e) => e.system === x?.system && e.code === x?.code));
    if (!first || !second || first === second) {
      return void res.status(404).json({ error: 'Two different named labs are needed' });
    }
    const side = ({ system, code, meaning }) => ({ system, code, meaning });
    const { patients } = await countBatch(db, batch);
    const reveal = req.body.reveal === true; // small cells shown (ND-57)
    const job = await addJob(db, res.locals.user, 'lab-scatter',
      { batch, patients, first: side(first), second: side(second), ...(reveal && { reveal }) });
    res.locals.auditDetail = { batch, job, ...(reveal && { reveal }) };
    res.status(202).json({ job });
  });

  // Starts time-to-event, the age and sex strata, the recording checks or split stability, from the first element to the other.
  for (const kind of ['survival', 'strata', 'link-checks', 'stability']) router.post(`/api/batches/:batch/${kind}`, express.json({ limit: '2kb' }), async (req, res) => {
    const { batch } = req.params;
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const [from, to] = [req.body, req.body?.other]
      .map((x) => elements.find((e) => e.system === x?.system && e.code === x?.code));
    if (!from || !to || from === to) {
      return void res.status(404).json({ error: 'Two different named elements are needed' });
    }
    const { patients } = await countBatch(db, batch);
    const reveal = ['survival', 'strata', 'link-checks', 'stability'].includes(kind) && req.body.reveal === true; // small groups shown (ND-57)
    const job = await addJob(db, res.locals.user, kind,
      { batch, patients, system: from.system, code: from.code, other: { system: to.system, code: to.code }, ...(reveal && { reveal }) });
    res.locals.auditDetail = { batch, job, ...(reveal && { reveal }) };
    res.status(202).json({ job });
  });

  // Starts overlap and order for 2 to 4 named elements.
  router.post('/api/batches/:batch/sequences', express.json({ limit: '4kb' }), async (req, res) => {
    const { batch } = req.params;
    const elements = (await readElements(db, batch)).filter((e) => e.identified);
    const asked = [req.body, ...(Array.isArray(req.body?.others) ? req.body.others : [])];
    const found = new Set(asked.map((x) => elements.find((e) => e.system === x?.system && e.code === x?.code)));
    if (asked.length < 2 || asked.length > 4 || found.size !== asked.length || found.has(undefined)) {
      return void res.status(404).json({ error: '2 to 4 different named elements from this batch are needed' });
    }
    const [first, ...others] = [...found].map(({ system, code }) => ({ system, code }));
    const third = elements.find((e) => e.system === req.body.split?.system && e.code === req.body.split?.code);
    if (req.body.split !== undefined && (!third || found.has(third))) {
      return void res.status(404).json({ error: 'The element to split by must be another named element' });
    }
    const split = third && { system: third.system, code: third.code };
    const { patients } = await countBatch(db, batch);
    const reveal = req.body.reveal === true; // small groups shown (ND-57)
    const job = await addJob(db, res.locals.user, 'sequences',
      { batch, patients, ...first, others, ...(split && { split }), ...(reveal && { reveal }) });
    res.locals.auditDetail = { batch, job, ...(reveal && { reveal }) };
    res.status(202).json({ job });
  });

  // Starts a count over the whole batch: first and next new medication, or encounters per patient.
  for (const kind of ['medication-journey', 'encounters']) {
    router.post(`/api/batches/:batch/${kind}`, filterBody, async (req, res) => {
      if (!(await countBatch(db, req.params.batch)).patients) return void res.status(404).json({ error: 'No data in this batch' });
      await startPopulation(req, res, kind, req.body?.reveal === true ? { reveal: true } : {});
    });
  }

  // Starts the co-occurrence count, the before-and-after count or the lab detail for one named element.
  // Progress and result are on the job routes.
  for (const kind of ['co-occurrence', 'timing', 'lab-detail', 'recurrence', 'communities', 'lab-spread']) {
    router.post(`/api/batches/:batch/${kind}`, express.json({ limit: '2kb' }), async (req, res) => {
      const { batch } = req.params;
      const { system, code } = req.body ?? {};
      const known = (await readElements(db, batch)).some((e) => e.identified && e.system === system && e.code === code);
      if (!known) return void res.status(404).json({ error: 'No named element with that code in this batch' });
      const { patients } = await countBatch(db, batch);
      const reveal = ['co-occurrence', 'timing', 'recurrence', 'lab-detail', 'lab-spread'].includes(kind) && req.body.reveal === true; // small groups shown (ND-57)
      const job = await addJob(db, res.locals.user, kind, { batch, patients, system, code, ...(reveal && { reveal }) });
      res.locals.auditDetail = { batch, job, ...(reveal && { reveal }) };
      res.status(202).json({ job });
    });
  }

  return router;
}

module.exports = { viewRouter };
