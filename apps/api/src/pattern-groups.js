// The same chain split in groups (row P12.14a). A group gives how many have step 1 and how many of them completed.
const { outcomeOf } = require('../../../packages/core/patterns/outcome.js');
const { wilson, LIMITS } = require('../../../packages/core/patterns/statistics.js');
const { patternEvidenceJob, readTimes, PER_CHUNK } = require('./pattern-evidence.js');
const { readDemographics } = require('./elements.js');

const GROUPS = {
  element: ['with', 'without'],
  age: ['under 40', '40 to 64', '65 and over', 'unknown'],
  sex: ['female', 'male', 'other', 'unknown'],
};

// ND-2. A group is shown only when both those who completed and those who did not number 5 or more. The hidden
// groups together can be worked out by taking the shown ones from the whole, so more are hidden, smallest first,
// until that remainder has 5 or more on both sides too. A group with no patient is nobody's data and is left out.
// forced: names of groups that must be hidden whatever their own counts.
function groupsOf(tallies, forced = []) {
  const groups = Object.entries(tallies).filter(([, t]) => t.patients)
    .map(([name, { patients, completed }]) => ({ name, patients, completed }));
  const small = (g) => g.completed < 5 || g.patients - g.completed < 5;
  const hidden = new Set(groups.filter((g) => small(g) || forced.includes(g.name)));
  const unsafe = () => hidden.size > 0 && small([...hidden].reduce(
    (sum, g) => ({ patients: sum.patients + g.patients, completed: sum.completed + g.completed }), { patients: 0, completed: 0 }));
  for (const group of groups.filter((g) => !hidden.has(g)).sort((x, y) => x.patients - y.patients)) {
    if (!unsafe()) break;
    hidden.add(group);
  }
  return groups.map((g) => (hidden.has(g)
    ? { name: g.name, patients: null, completed: null, share: null, interval: null }
    : { ...g, share: g.completed / g.patients, interval: wilson(g.completed, g.patients) }));
}

async function withElement(db, batch, ids, { system, code }) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) AND system = $3 AND code = $4`, [batch, ids, system, code]);
  return new Set(rows.map((r) => r.patient_id));
}

// params: { definition, batch, patients, by, element }. Only tallies are kept between chunks.
const patternGroupsJob = {
  total: patternEvidenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { tallies: Object.fromEntries(GROUPS[p.by].map((name) => [name, { patients: 0, completed: 0 }])) };
    const slice = await readTimes(db, p.batch, p.definition, index * PER_CHUNK, PER_CHUNK);
    const ids = slice.map((x) => x.id);
    let groupOf;
    if (p.by === 'element') {
      const has = await withElement(db, p.batch, ids, p.element);
      groupOf = (id) => (has.has(id) ? 'with' : 'without');
    } else {
      const people = await readDemographics(db, p.batch, ids);
      groupOf = (id) => people.get(id)[p.by === 'age' ? 'ageBand' : 'sex'];
    }
    for (const patient of slice) {
      const found = outcomeOf(patient, p.definition);
      if (!found) continue; // no step 1
      const tally = state.tallies[groupOf(patient.id)];
      tally.patients += 1;
      if (found === 'B after A') tally.completed += 1;
    }
    return state;
  },
  result: ({ tallies }, p) => ({
    batch: p.batch, definition: p.definition, by: p.by, ...(p.element && { element: p.element }), groups: groupsOf(tallies),
    limits: [
      ...LIMITS,
      'A group is hidden when it, or what is left after the shown groups, would give away fewer than 5 patients.',
      ...(p.by === 'element'
        ? ['"With" means the element is recorded at any time, even after the chain, which can favour longer records.'] : []),
      ...(p.by === 'age' ? ['Age is at the latest record, not at step 1.'] : []),
    ],
  }),
};

module.exports = { patternGroupsJob, groupsOf, GROUPS };
