// Disease burden (plan section 16, row P15.2): conditions per patient and the most common combinations. Pure.
// A combination is a patient's whole set of 2 or more conditions, so no patient is in two of them.
const SMALL = 5;
const MOST = 15; // combinations listed, a demo value (ND-6)
const SIZES = ['0', '1', '2', '3', '4', '5 or more'];

const sizeOf = (n) => SIZES[Math.min(n, SIZES.length - 1)];
const add = (tally, key) => { tally[key] = (tally[key] ?? 0) + 1; };
const startBurden = () => ({ sizes: {}, sets: {} });

// keys: one patient's condition keys, repeats allowed.
function addBurden(state, keys) {
  const set = [...new Set(keys)].sort();
  add(state.sizes, sizeOf(set.length));
  if (set.length >= 2) add(state.sets, JSON.stringify(set));
  return state;
}

// ND-2. perPatient: the masked sizes, from splitOf. A combination is listed only with 5 or more patients, and what
// is left of its size after the listed ones must be 0 or 5 or more.
function burdenOf({ sizes, sets }, splitOf) {
  const perPatient = splitOf(Object.fromEntries(SIZES.map((s) => [s, sizes[s] ?? 0])));
  const listed = Object.entries(sets).filter(([, n]) => n >= SMALL)
    .sort(([x, m], [y, n]) => n - m || (x < y ? -1 : 1)).slice(0, MOST)
    .map(([name, patients]) => ({ keys: JSON.parse(name), patients }));
  for (const size of SIZES.slice(2)) {
    const left = () => (sizes[size] ?? 0) - listed.filter((c) => sizeOf(c.keys.length) === size)
      .reduce((sum, c) => sum + c.patients, 0);
    while (left() > 0 && left() < SMALL) {
      const at = listed.findLastIndex((c) => sizeOf(c.keys.length) === size);
      if (at < 0) break; // none of this size is listed, so there is no listed count to subtract from
      listed.splice(at, 1);
    }
  }
  return { perPatient, combinations: listed };
}

module.exports = { startBurden, addBurden, burdenOf, SIZES };
