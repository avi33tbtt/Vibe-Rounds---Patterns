// A small synthetic cohort for trying the app. Invented; not clinical content (ND-6).
// Display names are the usual ones for these codes and are demo wording until approved.
const SNOMED = 'http://snomed.info/sct';
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const LOINC = 'http://loinc.org';

const NAMES = [
  [SNOMED, '59621000', 'Essential hypertension'], [SNOMED, '271737000', 'Anemia'],
  [RXNORM, '314076', 'Lisinopril 10 MG Oral Tablet'], [RXNORM, '310798', 'Hydrochlorothiazide 25 MG Oral Tablet'],
  [LOINC, '4548-4', 'Hemoglobin A1c'], [LOINC, '18262-6', 'LDL cholesterol (direct)'],
].map(([system, code, display]) => ({ system, code, display }));

const concept = (system, code) => ({ coding: [{ system, code }] });
const day = (n) => new Date(Date.UTC(2020, 0, 1 + n)).toISOString().slice(0, 10);

// The same every time: all numbers come from the patient's position.
function demoBundle(patients = 120) {
  const entry = Array.from({ length: patients }, (_, i) => {
    const id = `DEMO-${String(i + 1).padStart(3, '0')}`;
    const subject = { reference: `Patient/${id}` };
    const start = (i * 37) % 900;
    const condition = (key, code) => ({ resourceType: 'Condition', id: `${id}-${key}`, subject, code: concept(SNOMED, code), onsetDateTime: day(start) });
    const drug = (key, code, at) => ({ resourceType: 'MedicationRequest', id: `${id}-${key}`, subject, status: 'completed', intent: 'order',
      medicationCodeableConcept: concept(RXNORM, code), authoredOn: day(at) });
    const lab = (key, code, at, value, unit) => ({ resourceType: 'Observation', id: `${id}-${key}`, subject, status: 'final',
      code: concept(LOINC, code), effectiveDateTime: day(at), valueQuantity: { value, unit } });
    return [
      { resourceType: 'Patient', id, gender: i % 2 ? 'male' : 'female', birthDate: `${1950 + (i % 45)}-06-15` },
      ...(i % 4 === 3 ? [] : [condition('htn', '59621000')]),
      ...(i % 7 === 0 ? [condition('an', '271737000')] : []),
      ...(i % 10 < 6 ? [drug('lis', '314076', start + 5 + (i % 60))] : []),
      ...(i % 9 === 0 ? [drug('hct', '310798', start + 200)] : []),
      lab('a1c', '4548-4', start, 5 + (i % 30) / 10, '%'),
      lab('ldl', '18262-6', start + 400, 70 + (i % 80), 'mg/dL'),
    ];
  }).flat().map((resource) => ({ resource }));
  return { resourceType: 'Bundle', entry };
}

module.exports = { demoBundle, NAMES };
