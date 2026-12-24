// Ways a link between two elements could come from how things are recorded (plan section 12). Counts only,
// no verdict. A missing record is not a negative finding (ND-17); time kinds stay apart for follow-up (ND-5).
const DAY = 86400000;
const SMALL = 5;

const keyOf = ({ system, code }) => `${system}|${code}`;
const fits = (n, of) => [n, of - n].every((x) => x === 0 || x >= SMALL);
// A count out of a total; hidden when either side of it is a small group (ND-2).
// open is for the owner's own screen only (ND-57): the true count is given, marked if it would be hidden.
const part = (n, of, open) => (fits(n, of) && (of === 0 || of >= SMALL) ? { n, of } : open ? { n, of, small: true } : null);

const startChecks = () => ({ patients: [] });

// byPatient: Map(patient -> rows of { system, code, timeKind, records, days }).
// encounters: Map(patient -> rows of { start, end }), days as YYYY-MM-DD.
function addChecks(state, byPatient, encounters, first, second) {
  for (const [patient, rows] of byPatient) {
    const of = (e) => rows.filter((r) => keyOf(r) === keyOf(e));
    const [a, b] = [of(first), of(second)];
    const aDays = a.flatMap((r) => r.days);
    const bDays = new Set(b.flatMap((r) => r.days));
    const stays = encounters.get(patient) ?? [];
    const inside = (days, { start, end }) => days.some((d) => d >= start && d <= (end ?? start));
    // Follow-up: a record of the same time kind a year or more after the first day of the first element.
    const from = aDays.toSorted()[0];
    const kinds = new Set(a.filter((r) => r.days.includes(from)).map((r) => r.timeKind));
    const long = from && rows.some((r) => kinds.has(r.timeKind)
      && r.days.some((d) => Date.parse(d) - Date.parse(from) >= 365 * DAY));
    state.patients.push({
      records: rows.reduce((sum, r) => sum + r.records, 0),
      a: a.length > 0, b: b.length > 0, dated: aDays.length > 0 && bDays.size > 0, long: from ? long : null,
      together: aDays.some((d) => bDays.has(d)) || stays.some((s) => inside(aDays, s) && inside([...bDays], s)),
    });
  }
  return state;
}

function finishChecks({ patients }, open) {
  const count = (list, test) => part(list.filter(test).length, list.length, open);
  const both = patients.filter((p) => p.a && p.b);
  // Heavy users: more records than three quarters of all patients. Demo cut (ND-6).
  const sorted = patients.map((p) => p.records).sort((x, y) => x - y);
  const cut = sorted[Math.ceil(sorted.length * 0.75) - 1] ?? 0;
  const heavy = (p) => p.records > cut;
  const followed = patients.filter((p) => p.a && p.long !== null);
  const rest = patients.filter((p) => !heavy(p));
  // The left-out heavy users are the difference of the two shares, so they must not be a small group.
  const out = patients.filter((p) => p.a && heavy(p));
  const safe = part(out.filter((p) => p.b).length, out.length) !== null;
  const without = () => count(rest.filter((p) => p.a), (p) => p.b);
  return {
    ...(open && { open: true }),
    both: part(both.length, patients.length, open),
    undated: count(both, (p) => !p.dated),
    together: count(both.filter((p) => p.dated), (p) => p.together),
    followUp: {
      withSecond: count(followed.filter((p) => p.b), (p) => p.long),
      without: count(followed.filter((p) => !p.b), (p) => p.long),
    },
    heavy: {
      all: count(patients, heavy), both: count(both, heavy),
      // The share with the second element among those with the first, heavy users left out.
      shareAll: count(patients.filter((p) => p.a), (p) => p.b),
      // Where the left-out users are a small group, this share is marked too.
      shareWithout: safe ? without() : open ? { ...without(), small: true } : null,
    },
  };
}

module.exports = { startChecks, addChecks, finishChecks };
