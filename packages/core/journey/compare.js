// Fingerprints of saved journeys, their alignment and similarity (plan section 25). Computed by the app,
// never by a model, and never stored. Individual patients only: not a population finding (ND-19). Pure.
const DAY = 86_400_000;
const MODEL = 'suggested by a model';

const keyOf = (x) => `${x.system}|${x.code}`;
const dayOf = (date) => (date ? Date.parse(date.slice(0, 10)) / DAY : null);
const earliest = (dates) => dates.filter(Boolean).sort()[0] ?? null;

// results: this lab's records, [{ date, value, unit, flag }]. One series per unit, never converted.
function seriesOf(results) {
  const dated = results.filter((r) => r.date && Number.isFinite(r.value))
    .toSorted((a, b) => a.date.localeCompare(b.date));
  return [...Map.groupBy(dated, (r) => r.unit ?? 'no unit')].map(([unit, rows]) => {
    const [first, last] = [rows[0], rows.at(-1)];
    const trend = rows.length < 2 ? null : last.value > first.value ? 'up' : last.value < first.value ? 'down' : 'flat';
    return { unit, flag: last.flag ?? null, trend, points: rows.map(({ date, value, flag }) => ({ date, value, flag: flag ?? null })) };
  });
}

// journey: a saved journey ({ sections, events }). results: [{ key, date, value, unit, flag }] of the patient.
// first: the date of the patient's first record. modelLinks: whether links a model suggested count.
function fingerprintOf({ patient, journey, results = [], first = null, modelLinks = false }) {
  const byRef = new Map(journey.events.map((e) => [e.ref, e]));
  const { sections } = journey;
  const names = new Map(journey.events.map((e) => [keyOf(e), e.meaning ?? e.code]));
  const items = new Map();
  const add = (type, key, date, name) => {
    const feature = `${type}:${key}`;
    const before = items.get(feature);
    items.set(feature, { feature, type, name, date: earliest([before?.date, date]) });
  };
  for (const [section, type] of [['diagnoses', 'diagnosis'], ['medicines', 'treatment'], ['labs', 'lab']]) {
    for (const item of sections[section]?.[section] ?? []) {
      const event = byRef.get(item.ref);
      if (event) add(type, keyOf(event), event.date, names.get(keyOf(event)));
    }
  }
  const links = (sections.links ?? []).filter((l) => modelLinks || l.source !== MODEL);
  for (const { from, to } of links) {
    const date = items.get(`treatment:${from}`)?.date ?? items.get(`lab:${from}`)?.date ?? null;
    add('link', `${from}>${to}`, date, `${names.get(from) ?? from} with ${names.get(to) ?? to}`);
  }
  const decisions = (sections.decisions?.decisions ?? []).map((d) => ({ kind: d.kind, event: byRef.get(d.refs[0]) }))
    .filter((d) => d.event).map((d) => ({ kind: d.kind, key: keyOf(d.event), name: names.get(keyOf(d.event)), date: d.event.date }))
    .toSorted((a, b) => Number(!a.date) - Number(!b.date) || (a.date ?? '').localeCompare(b.date ?? ''));
  for (const d of decisions) add('decision', `${d.kind}:${d.key}`, d.date, `${d.kind}: ${d.name}`);
  const phases = (sections.frame?.phases ?? []).map((p) => ({ text: p.text, date: earliest(p.refs.map((r) => byRef.get(r)?.date)) }));
  const labs = [...items.values()].filter((i) => i.type === 'lab').map((i) => {
    const key = i.feature.slice('lab:'.length);
    return { key, name: i.name, series: seriesOf(results.filter((r) => r.key === key)) };
  });
  return { patient, first: first?.slice(0, 10) ?? null, items: [...items.values()], links, decisions, phases, labs };
}

// Day 0 is the first record, or the first record of the chosen diagnosis (anchor, a feature).
// Returns { aligned, notAligned }; every dated item, decision, phase and lab point gets its day.
function alignTo(fingerprints, anchor = null) {
  const aligned = [];
  const notAligned = [];
  for (const f of fingerprints) {
    const zero = dayOf(anchor ? f.items.find((i) => i.feature === anchor)?.date ?? null : f.first);
    if (zero === null) {
      notAligned.push(f.patient);
      continue;
    }
    const on = (x) => ({ ...x, day: x.date ? dayOf(x.date) - zero : null });
    aligned.push({ patient: f.patient, items: f.items.map(on), decisions: f.decisions.map(on), phases: f.phases.map(on),
      labs: f.labs.map((l) => ({ ...l, series: l.series.map((s) => ({ ...s, points: s.points.map(on) })) })) });
  }
  return { aligned, notAligned };
}

// Jaccard overlap of features, with the parts shown (as ND-38). No score when neither has any.
function similarityOf(a, b) {
  const left = new Set(a.items.map((i) => i.feature));
  const right = new Set(b.items.map((i) => i.feature));
  const shared = [...left].filter((f) => right.has(f));
  const all = left.size + right.size - shared.length;
  return { a: a.patient, b: b.patient, score: all ? shared.length / all : null, shared,
    onlyA: [...left].filter((f) => !right.has(f)), onlyB: [...right].filter((f) => !left.has(f)) };
}

// Every pair, closest first.
const pairsOf = (fingerprints) => fingerprints.flatMap((a, i) => fingerprints.slice(i + 1).map((b) => similarityOf(a, b)))
  .sort((x, y) => (y.score ?? -1) - (x.score ?? -1));

module.exports = { fingerprintOf, alignTo, similarityOf, pairsOf };
