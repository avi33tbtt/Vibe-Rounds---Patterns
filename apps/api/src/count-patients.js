// The patients behind an element count, or behind the count of two elements together (row P10.7a, ND-36). For the
// batch owner's own session only, never an export. The route checks ownership and records each view (ND-7).
const { cleanFilter, selectPatients, UNSAFE } = require('./population-filter.js');

const SMALL = 5;
const PAGE = 200;

const isElement = (e) => typeof e?.system === 'string' && typeof e.code === 'string';

const holdersOf = async (db, batch, { system, code }) => new Set((await db.query(
  'SELECT DISTINCT patient_id AS id FROM element_record WHERE batch_id = $1 AND system = $2 AND code = $3',
  [batch, system, code])).rows.map((r) => r.id));

// body: { element, with?, filter?, offset? }. Returns { status, error } or { total, offset, patients }.
async function patientsBehind(db, batch, { element, with: other, filter, offset = 0 } = {}) {
  if (!isElement(element) || (other !== undefined && !isElement(other)) || !Number.isInteger(offset) || offset < 0) {
    return { status: 400, error: 'element needs a system and a code; offset is a whole number' };
  }
  let chosen;
  try {
    chosen = cleanFilter(filter);
  } catch (error) {
    return { status: 400, error: error.message };
  }
  const within = chosen && await selectPatients(db, batch, chosen);
  if (chosen && !within) return { status: 409, error: UNSAFE };
  const allowed = within && new Set(within.withRecords);
  const first = [...await holdersOf(db, batch, element)].filter((id) => !allowed || allowed.has(id));
  const second = other && await holdersOf(db, batch, other);
  const found = second ? first.filter((id) => second.has(id)) : first;
  // A count the screens hide opens nothing, and nor does one that would give a hidden rest away (ND-2).
  const rest = first.length - found.length;
  if (found.length < SMALL || (rest > 0 && rest < SMALL)) {
    return { status: 409, error: 'This count is hidden, so its patients are not listed' };
  }
  return { total: found.length, offset, patients: found.sort().slice(offset, offset + PAGE) };
}

module.exports = { patientsBehind };
