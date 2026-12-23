// One patient's documented changes in date order (plan section 20): a condition recorded or ended, the first
// record of a treatment or procedure, and a change in a lab's flag as the source gives it (ND-6). What is
// written, not what happened clinically, and never why (ND-1). Pure.
const { DEFAULT_DIAGNOSIS_CLASSES, isIntervention } = require('./classify.js');
const { flagOf } = require('../labs/flag.js');

const keyOf = ({ system, code }) => `${system}|${code}`;
const full = (time) => (time?.length >= 10 ? time.slice(0, 10) : null); // a month or year has no day (ND-17)

// elements: as readElements gives them for one patient. points: that patient's data points.
// Returns { events, undated }: events oldest first, each naming its kind of date (ND-5); undated counts, per
// element, the points that could not be placed.
function trajectoryOf(elements, points) {
  const byElement = Map.groupBy(points, keyOf);
  const events = new Map();
  const undated = [];
  for (const e of elements) {
    const condition = DEFAULT_DIAGNOSIS_CLASSES.includes(e.class);
    const treated = isIntervention(e);
    const lab = e.kind === 'investigation';
    if (!condition && !treated && !lab) continue;
    const name = { system: e.system, code: e.code, meaning: e.meaning };
    const mine = byElement.get(keyOf(e)) ?? [];
    const dated = mine.filter((p) => full(p.time_start)).sort((a, b) => a.time_start.localeCompare(b.time_start));
    if (mine.length > dated.length) undated.push({ ...name, points: mine.length - dated.length });
    const add = (day, what, timeKind, more) => events.set(JSON.stringify([day, what, keyOf(e), timeKind, more]),
      { day, what, timeKind, ...name, ...more });
    if (condition) {
      for (const p of dated) {
        add(full(p.time_start), 'condition recorded', p.time_kind);
        // Only an onset has an end that means the condition ended (its abatement).
        if (p.time_kind === 'onset' && full(p.time_end)) add(full(p.time_end), 'condition ended', 'abatement');
      }
    } else if (treated) {
      if (dated.length) add(full(dated[0].time_start), `first ${e.kind} record`, dated[0].time_kind);
    } else {
      let before = null;
      for (const p of dated) {
        const { flag, source } = flagOf(p.content?.valueQuantity?.value, p.content?.valueQuantity?.unit, p.flag ?? {});
        // No flag says nothing, so it neither shows as a change nor ends the last one.
        if (!flag || flag === before) continue;
        add(full(p.time_start), 'result flag', p.time_kind, { flag, source });
        before = flag;
      }
    }
  }
  return { events: [...events.values()].sort((a, b) => a.day.localeCompare(b.day)), undated };
}

module.exports = { trajectoryOf };
