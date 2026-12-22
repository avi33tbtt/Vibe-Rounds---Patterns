// How a similar group varies in the diagnoses and findings not used to match (row P13.3). Pure.
// Every figure is masked here, so nothing under 5 leaves (ND-2). A difference is not a cause (ND-1).
const { mask } = require('../labs/spread.js');
const { keyOf } = require('./match.js');

const SMALL = 5;
const MOST_SETS = 10; // combinations listed, a demo value (ND-6)
const BANDS = ['0', '1', '2', '3', '4', '5 or more'];

const safe = (n) => n === 0 || n >= SMALL;
const elementOf = (key) => {
  const [system, code] = JSON.parse(key);
  return { system, code };
};

// ND-2. An element's listed count less the shown sets that hold it must not come to 1 to 4, so the smallest of
// those sets is left out until it does not.
function withoutLeaks(shown, listed) {
  let sets = shown;
  for (;;) {
    const leak = listed.map((c) => {
      const holding = sets.filter((s) => s.elements.some((e) => keyOf(e) === keyOf(c)));
      return safe(c.patients - holding.reduce((sum, s) => sum + s.patients, 0)) ? null : holding.at(-1);
    }).find(Boolean);
    if (!leak) return sets;
    sets = sets.filter((s) => s !== leak);
  }
}

// patients: the whole batch, as matchGroup takes them. ids: the group. used: elements used to match, left out.
function variationOf(patients, ids, used = []) {
  const members = new Set(ids);
  const skip = new Set(used.map(keyOf));
  const found = new Map(); // key -> { system, code, group, inBatch, inGroup }
  const perPatient = BANDS.map(() => 0);
  const sets = new Map(); // diagnoses of one member -> patients
  let size = 0;
  for (const patient of patients) {
    const mine = new Map(patient.found.filter((r) => r.group && !skip.has(keyOf(r))).map((r) => [keyOf(r), r]));
    const member = members.has(patient.id);
    for (const [key, { system, code, group }] of mine) {
      const item = found.get(key) ?? { system, code, group, inBatch: 0, inGroup: 0 };
      item.inBatch += 1;
      if (member) item.inGroup += 1;
      found.set(key, item);
    }
    if (!member) continue;
    size += 1;
    perPatient[Math.min(mine.size, BANDS.length - 1)] += 1;
    const diagnoses = JSON.stringify([...mine.values()].filter((r) => r.group === 'diagnosis')
      .map((r) => JSON.stringify([r.system, r.code])).sort());
    sets.set(diagnoses, (sets.get(diagnoses) ?? 0) + 1);
  }
  if (size < SMALL) return { patients: '<5' };

  // Listed only when in group, rest of group, outside with it and outside without are each 0 or 5 or more.
  const comorbidities = [...found.values()]
    .filter(({ inBatch: m, inGroup: b }) => m >= SMALL
      && [b, size - b, m - b, patients.length - size - m + b].every(safe))
    .map(({ system, code, group, inBatch, inGroup }) => ({
      system, code, group, patients: inGroup, share: inGroup / size,
      batchPatients: inBatch, batchShare: inBatch / patients.length,
    }))
    .sort((a, b) => Math.abs(b.share - b.batchShare) - Math.abs(a.share - a.batchShare)
      || keyOf(a).localeCompare(keyOf(b)));

  // Each member is in one band and one set, so hidden ones are hidden together until they hold 5 or more.
  const bands = mask(perPatient);
  const ordered = [...sets].sort(([a, n], [b, m]) => m - n || a.localeCompare(b));
  const counts = mask(ordered.map(([, n]) => n));
  const shown = ordered.map(([set], i) => ({
    elements: JSON.parse(set).map((key) => elementOf(key)), patients: counts[i],
  })).filter((c) => c.patients !== null).slice(0, MOST_SETS);
  return {
    patients: size, batchPatients: patients.length, comorbidities,
    perPatient: BANDS.map((name, i) => ({ name, patients: bands[i] })),
    combinations: withoutLeaks(shown, comorbidities.filter((c) => c.group === 'diagnosis'))
      .map((c) => ({ ...c, share: c.patients / size })),
  };
}

const SPLITS = {
  sex: ['female', 'male', 'other', 'unknown'],
  ageBand: ['under 40', '40 to 64', '65 and over', 'unknown'],
};

// ND-2 for one split of the batch: a name is shown only if its count inside the group and outside it are each
// 0 or 5 or more. Hidden names are at least two, adding up safely, so none comes back by subtraction.
function besideBatch(names, inGroup, inBatch) {
  const outside = names.map((_, i) => inBatch[i] - inGroup[i]);
  const hidden = new Set(names.keys().filter((i) => !safe(inGroup[i]) || !safe(outside[i])));
  const sum = (counts) => [...hidden].reduce((n, i) => n + counts[i], 0);
  const rest = [...names.keys()].filter((i) => inBatch[i]).sort((a, b) => inBatch[a] - inBatch[b]);
  for (const i of rest) {
    if (!hidden.size || (hidden.size > 1 && safe(sum(inGroup)) && safe(sum(outside)))) break;
    hidden.add(i);
  }
  const size = inGroup.reduce((a, b) => a + b, 0);
  const total = inBatch.reduce((a, b) => a + b, 0);
  return names.flatMap((name, i) => (inBatch[i] ? [hidden.has(i)
    ? { name, patients: null, share: null, batchPatients: null, batchShare: null }
    : { name, patients: inGroup[i], share: inGroup[i] / size, batchPatients: inBatch[i], batchShare: inBatch[i] / total }] : []));
}

// Age band and sex of the group beside the batch (row P13.12). patients carry person: { sex, ageBand }.
function demographicsOf(patients, ids) {
  const members = new Set(ids);
  const of = (field) => {
    const count = (who) => SPLITS[field].map((name) => who.filter((p) => (p.person?.[field] ?? 'unknown') === name).length);
    return besideBatch(SPLITS[field], count(patients.filter((p) => members.has(p.id))), count(patients));
  };
  return { sex: of('sex'), age: of('ageBand') };
}

module.exports = { variationOf, demographicsOf, besideBatch };
