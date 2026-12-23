// Turns what a file holds (Bundle, list of resources or one resource) into the resources this app stores,
// the way VibeRounds Clinical Analytics does: unknown types are passed over and counted, never a reason to
// refuse the file; "urn:uuid:", fullUrl and "Patient/" references all resolve; a repeated id is replaced.
const { createHash } = require('node:crypto');

const TYPES = new Set(['Patient', 'Condition', 'MedicationRequest', 'MedicationStatement', 'Procedure', 'Observation',
  'Immunization', 'Encounter', 'AllergyIntolerance']);

const tail = (ref) => ref.replace(/^urn:uuid:/, '').split('/_history/')[0].split('/').at(-1);

function resourcesOf(input) {
  if (Array.isArray(input)) return input.flatMap(resourcesOf);
  if (input?.resourceType === 'Bundle') {
    return (input.entry ?? []).flatMap((e) => (e?.resource?.resourceType === 'Bundle'
      ? resourcesOf(e.resource) : e?.resource ? [{ resource: e.resource, fullUrl: e.fullUrl }] : []));
  }
  if (input?.resource) return [{ resource: input.resource, fullUrl: input.fullUrl }];
  return input?.resourceType ? [{ resource: input }] : [];
}

// A missing id comes from the content, so the same record sent twice is still one.
const idOf = ({ resource, fullUrl }) => String(resource.id || (fullUrl ? tail(fullUrl) : '')
  || createHash('sha256').update(JSON.stringify(resource)).digest('hex').slice(0, 32)).slice(0, 255);

// Returns { resources, skipped }. Each resource has an id and, unless it is the Patient, subject "Patient/<id>".
// skipped: reason -> count, with no record content.
function normalise(input) {
  const entries = resourcesOf(input).filter((e) => typeof e.resource.resourceType === 'string');
  const byUrl = new Map();
  for (const e of entries) {
    for (const key of [e.fullUrl, `${e.resource.resourceType}/${e.resource.id}`, `urn:uuid:${e.resource.id}`]) {
      if (key) byUrl.set(key, e);
    }
  }
  const skipped = {};
  const skip = (reason) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };
  const kept = new Map();
  for (const entry of entries) {
    const { resource } = entry;
    const type = resource.resourceType;
    if (!TYPES.has(type)) { skip(type.slice(0, 64)); continue; }
    const out = { ...resource, id: idOf(entry) };
    if (type !== 'Patient') {
      const ref = (resource.subject ?? resource.patient)?.reference;
      const target = typeof ref === 'string' && ref ? byUrl.get(ref) : null;
      if (typeof ref !== 'string' || !ref || (target && target.resource.resourceType !== 'Patient')) {
        skip(`${type} without a patient`);
        continue;
      }
      out.subject = { reference: `Patient/${target ? idOf(target) : tail(ref)}` };
      delete out.patient;
      // A medication given by reference takes its code from that Medication.
      const medication = byUrl.get(resource.medicationReference?.reference)?.resource;
      if (!out.medicationCodeableConcept && medication?.code) out.medicationCodeableConcept = medication.code;
    }
    kept.set(`${type}/${out.id}`, out);
  }
  // Why something was done, and in which encounter (row P19.8a, ND-51). Once every record has its id, a
  // reference to one of the same patient's records becomes "Type/id". Any other is left as the source wrote it.
  for (const out of kept.values()) {
    if (out.resourceType === 'Patient') continue;
    const local = (value) => {
      const target = byUrl.get(value?.reference);
      const found = target && kept.get(`${target.resource.resourceType}/${idOf(target)}`);
      return found?.subject?.reference === out.subject.reference
        ? { ...value, reference: `${found.resourceType}/${found.id}` } : value;
    };
    for (const field of ['encounter', 'context']) if (out[field]?.reference) out[field] = local(out[field]);
    if (Array.isArray(out.reasonReference)) out.reasonReference = out.reasonReference.map(local);
  }
  return { resources: [...kept.values()], skipped };
}

module.exports = { normalise };
