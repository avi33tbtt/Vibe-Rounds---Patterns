// What a model is given to sort ranked links, and the only reply shape taken back (ND-21, ND-37).
// Built field by field, so anything else handed in is left behind.
const LABELS = ['expected', 'possible artifact', 'worth a look']; // none confirms a claim (ND-3)
const CODE = /^[A-Za-z0-9._-]{1,40}$/;
const SYSTEM = /^[A-Za-z0-9:/._-]{1,120}$/;
const PER_CALL = 20;

const sendable = (e) => SYSTEM.test(e?.system) && CODE.test(e?.code);
const cell = (n) => n === '<5' || (Number.isInteger(n) && (n === 0 || n >= 5));
const ratio = (x) => typeof x === 'number' && x >= 0 && x <= 1;
const whole = (l) => sendable(l) && cell(l.patients) && cell(l.both) && ratio(l.share) && ratio(l.baseRate);
const named = ({ system, code }, name) => ({ system, code, name: typeof name === 'string' ? name.slice(0, 200) : null });

// element and links: from a masked co-occurrence result. names: Map("system|code" -> loaded name).
// Ids run from 1 in each call, so a reply can only point at what was sent.
function triagePayload({ element, links, names }) {
  if (!sendable(element) || !links.every(whole)) throw new Error('Cannot send this to a model');
  const of = (e) => named(e, names.get(`${e.system}|${e.code}`));
  return {
    element: of(element),
    links: links.map((l, i) => ({ id: i + 1, ...of(l), patients: l.patients, both: l.both, share: l.share, baseRate: l.baseRate })),
  };
}

const fields = (v, list) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join() === list;

// Returns [{ label, reason }] in the order sent, or null. Every id once, or the whole reply is refused.
function checkTriage(reply, size) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  if (!fields(data, 'links') || !Array.isArray(data.links) || data.links.length !== size) return null;
  const found = new Map();
  for (const row of data.links) {
    if (!fields(row, 'id,label,reason') || !Number.isInteger(row.id) || row.id < 1 || row.id > size || found.has(row.id)) return null;
    const { label, reason } = row;
    if (!LABELS.includes(label) || typeof reason !== 'string' || !reason.trim() || reason.length > 200) return null;
    found.set(row.id, { label, reason });
  }
  return Array.from({ length: size }, (_, i) => found.get(i + 1));
}

module.exports = { triagePayload, checkTriage, sendable, whole, LABELS, PER_CALL };
