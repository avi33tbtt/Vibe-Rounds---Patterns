// The one synthetic patient from docs/fixture-design.md. Invented for testing; not clinical content.
export type Resource = { resourceType: string; id: string; [field: string]: unknown };

const SNOMED = 'http://snomed.info/sct';
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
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
