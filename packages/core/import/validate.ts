// Structural checks on a FHIR Bundle before anything is stored. Not a full FHIR validator.
// Problems name entries by position only, so they never quote data.
const TYPES = new Set(['Patient', 'Condition', 'MedicationRequest', 'Procedure', 'Observation', 'Immunization']);
const ID = /^[A-Za-z0-9.-]{1,64}$/;
const MAX_PROBLEMS = 20;

export function validateBundle(bundle: any): string[] {
  if (bundle?.resourceType !== 'Bundle' || !Array.isArray(bundle.entry) || !bundle.entry.length) {
    return ['Not a Bundle with entries'];
  }
  const resources: any[] = bundle.entry.map((e: any) => e?.resource);
  const patients = new Set(resources.filter((r) => r?.resourceType === 'Patient').map((r) => `Patient/${r.id}`));
  const seen = new Set<string>();
  const problems: string[] = [];
  resources.forEach((r, i) => {
    const bad = (text: string) => void problems.push(`Entry ${i + 1}: ${text}`);
    if (!TYPES.has(r?.resourceType)) return bad('resource type is not supported');
    if (typeof r.id !== 'string' || !ID.test(r.id)) return bad('id is missing or not valid');
    const key = `${r.resourceType}/${r.id}`;
    if (seen.has(key)) return bad('repeats an earlier type and id');
    seen.add(key);
    if (r.resourceType !== 'Patient' && !patients.has((r.subject ?? r.patient)?.reference)) {
      bad('does not point at a patient in the Bundle');
    }
  });
  return problems.slice(0, MAX_PROBLEMS);
}
