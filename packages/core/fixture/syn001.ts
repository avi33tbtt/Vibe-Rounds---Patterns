// The one synthetic patient from docs/fixture-design.md. Invented for testing; not clinical content.
export type Resource = { resourceType: string; id: string; [field: string]: unknown };

const SNOMED = 'http://snomed.info/sct';
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const LOINC = 'http://loinc.org';
const CVX = 'http://hl7.org/fhir/sid/cvx';
const subject = { reference: 'Patient/SYN-001' };
const concept = (system: string, code: string) => ({ coding: [{ system, code }] });

// Ids carry the part letter of the design table.
const condition = (id: string, code: string, onset: string, abated?: string): Resource => ({
  resourceType: 'Condition', id, subject, code: concept(SNOMED, code), onsetDateTime: onset,
  ...(abated && { abatementDateTime: abated }),
});

const medication = (id: string, code: string | null, start: string, end?: string): Resource => ({
  resourceType: 'MedicationRequest', id, subject, status: 'completed', intent: 'order',
  // Part H has no code and no name; FHIR requires the field, so it only says why it is empty.
  medicationCodeableConcept: code
    ? concept(RXNORM, code)
    : { extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/data-absent-reason', valueCode: 'unknown' }] },
  authoredOn: start,
  ...(end && { dispenseRequest: { validityPeriod: { start, end } } }),
});

export const patient: Resource = { resourceType: 'Patient', id: 'SYN-001', gender: 'female', birthDate: '1990-01-01' };

export function conditionsAndMedications(): Resource[] {
  return [
    condition('A-1', '59621000', '2020-03-10'),
    condition('A-2', '271737000', '2017-04-05'),
    condition('B-1', '72892002', '2017-02-01', '2017-10-20'),
    condition('B-2', '72892002', '2023-03-01', '2023-11-15'),
    condition('C-1', '473461003', '2010-06-01'),
    condition('C-2', '160903007', '2019-01-15'),
    condition('C-3', '266948004', '2021-05-04'),
    condition('C-4', '422650009', '2021-05-04'),
    condition('C-5', '314529007', '2022-02-01'),
    medication('D-1', '310798', '2018-01-10'),
    medication('D-2', '310798', '2019-01-10'),
    medication('D-3', '310798', '2021-01-10'),
    medication('E-1', '314076', '2020-03-17'),
    medication('E-2', '314076', '2021-03-17', '2021-03-17'), // part G: start equals end
    medication('F-1', '314076', '2020-03-17'), // exact repeat of E-1
    medication('H-1', null, '2020-06-01'),
  ];
}

const procedure = (id: string, code: string, performed: string): Resource => ({
  resourceType: 'Procedure', id, subject, status: 'completed', code: concept(SNOMED, code), performedDateTime: performed,
});

const observation = (id: string, code: string, date: string, value: number, unit: string, extra = {}): Resource => ({
  resourceType: 'Observation', id, subject, status: 'final', code: concept(LOINC, code), effectiveDateTime: date,
  valueQuantity: { value, unit }, ...extra,
});

const immunization = (id: string, date: string): Resource => ({
  resourceType: 'Immunization', id, patient: subject, status: 'completed', vaccineCode: concept(CVX, '140'),
  occurrenceDateTime: date,
});

export function proceduresObservationsImmunizations(): Resource[] {
  const injections = ['2019-03-01', '2019-06-01', '2019-09-01', '2019-12-01'];
  const screenings = ['2019-04-01', '2020-04-01', '2021-04-01'];
  const bundled = ['104326007', '117010004', '44608003', '47758006', '314098000'];
  const range = { referenceRange: [{ low: { value: 4.0, unit: '%' }, high: { value: 5.6, unit: '%' } }] };
  const flag = {
    interpretation: [concept('http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation', 'H')],
  };
  const day = (n: number) => new Date(Date.UTC(2024, 0, 1 + n)).toISOString().slice(0, 10);
  return [
    ...injections.map((d, n) => procedure(`I-inj-${n + 1}`, '76601001', d)),
    ...screenings.map((d, n) => procedure(`I-scr-${n + 1}`, '171207006', d)),
    ...bundled.map((code, n) => procedure(`J-${n + 1}`, code, '2023-03-20T09:00:00Z')),
    observation('K-1', '4548-4', '2020-03-10', 6.4, '%', range),
    observation('K-2', '4548-4', '2021-03-10', 6.1, '%', flag),
    observation('K-3', '4548-4', '2022-03-10', 5.9, '%'),
    observation('L-1', '18262-6', '2018-05-01', 61.7, 'mg/dL'),
    observation('L-2', '18262-6', '2024-06-01', 101.91, 'mg/dL'),
    ...Array.from({ length: 210 }, (_, n) => observation(`M-${n + 1}`, '2339-0', day(n), 90, 'mg/dL')),
    immunization('N-1', '2019-10-01'),
    immunization('N-2', '2020-10-01'),
  ];
}

export function buildFixture() {
  const resources = [patient, ...conditionsAndMedications(), ...proceduresObservationsImmunizations()];
  return { resourceType: 'Bundle', type: 'collection', entry: resources.map((resource) => ({ resource })) };
}
