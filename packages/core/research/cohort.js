// Who is in a template's cohort (row P16.2). A missing record is never a negative (ND-17): whoever cannot be
// judged is left out and counted with the reason.
const keyOf = ({ system, code }) => `${system}|${code}`;
const dayOf = (time) => (time?.length >= 10 ? time.slice(0, 10) : null);

const startCohort = () => ({
  ids: [], patients: 0, left: { notIncluded: 0, excluded: 0, age: 0, ageUnknown: 0, sex: 0, noneInDates: 0 },
});

// cohort: cleaned by the template validator. elements: { slot: { system, code } }.
// patient: { id, sex, age, records: [{ system, code, start }] }.
function reasonToLeave(cohort, elements, { sex, age, records }) {
  if (cohort.sex && !cohort.sex.includes(sex)) return 'sex';
  if (cohort.age) {
    if (age === null) return 'ageUnknown';
    if (age < cohort.age.min || age > cohort.age.max) return 'age';
  }
  const { from = '0000-00-00', to = '9999-99-99' } = cohort.dates ?? {};
  const within = (r) => {
    const day = dayOf(r.start);
    return day !== null && day >= from && day <= to;
  };
  const counted = cohort.dates ? records.filter(within) : records;
  if (cohort.dates && !counted.length) return 'noneInDates';
  const has = (list, slot) => list.some((r) => keyOf(r) === keyOf(elements[slot]));
  if (!cohort.include.every((slot) => has(counted, slot))) return 'notIncluded';
  // An undated record of an excluded element could fall inside the dates, so it excludes too.
  const possible = cohort.dates ? records.filter((r) => dayOf(r.start) === null || within(r)) : records;
  return cohort.exclude.some((slot) => has(possible, slot)) ? 'excluded' : null;
}

function addToCohort(state, cohort, elements, patients) {
  for (const patient of patients) {
    const reason = reasonToLeave(cohort, elements, patient);
    state.patients += 1;
    if (reason) state.left[reason] += 1;
    else state.ids.push(patient.id);
  }
  return state;
}

module.exports = { startCohort, addToCohort, reasonToLeave };

// Days between a patient's first and last day-dated record: 'enough', 'short', or 'unknown' with none dated.
function followUpOf(records, minDays) {
  const days = records.map((r) => dayOf(r.start)).filter((d) => d !== null).sort();
  if (!days.length) return 'unknown';
  return (Date.parse(days.at(-1)) - Date.parse(days[0])) / 86400000 >= minDays ? 'enough' : 'short';
}

module.exports.followUpOf = followUpOf;
