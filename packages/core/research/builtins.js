// The built-in research templates. Demo content until the content owner approves it (ND-6).
const CONDITION = { name: 'condition', label: 'The condition' };

const DESCRIBES = 'Describes these records only. It is not clinical evidence.';
const NOT_ABSENT = 'A missing record does not mean the patient had no illness, test or treatment.';

const template = (id, mission, title, question, steps, { slots = [], limits = [] } = {}) => ({
  id, version: 1, title, question, mission, slots, cohort: { include: slots.map((s) => s.name) },
  steps: steps.map((s) => (s === 'element' ? { op: s, slot: slots[0].name } : { op: s })),
  limits: [DESCRIBES, NOT_ABSENT, ...limits],
});

const BUILT_IN = [
  template('data-feasibility', 'describe', 'Data feasibility', 'Can this batch support a study?', ['coverage']),
  template('population-profile', 'describe', 'Population profile', 'Who is in this population?', ['overview', 'burden']),
  template('condition-profile', 'characterize', 'Condition profile', 'Who has this condition, and what is recorded with it?',
    ['element', 'overview'], { slots: [CONDITION] }),
  template('comorbidity', 'characterize', 'Comorbidity', 'Which other conditions are recorded in these patients?',
    ['element', 'burden', 'heatmaps'], { slots: [CONDITION], limits: ['Recorded together at any time, not in order and not cause.'] }),
  template('lab-research', 'characterize', 'Lab research', 'How is this test recorded, and what do its results look like?',
    ['element', 'labs'], { slots: [{ name: 'lab', label: 'The lab test' }],
      limits: ['Above and below range come only from the source file. Units are not converted.'] }),
  template('phenotype', 'discover', 'Phenotype exploration', 'What do patients with this condition look like?',
    ['element', 'labs', 'heatmaps'], { slots: [CONDITION],
      limits: ['No clustering is done. Use Similar on the Patients tab to compare single patients.'] }),
  template('sequence-discovery', 'discover', 'Sequence discovery', 'Which chains of records are most frequent?', ['sequences']),
  template('treatment-patterns', 'discover', 'Treatment patterns', 'Which treatments are recorded after which diagnoses?',
    ['pairs', 'journey'], { limits: ['A treatment recorded after a diagnosis is not proof it was given for it.'] }),
  {
    ...template('condition-pathway', 'characterize', 'Condition pathway', 'What is this condition like, and what goes with it?',
      [], { slots: [CONDITION] }),
    steps: [{ op: 'template', id: 'condition-profile', version: 1 }, { op: 'template', id: 'comorbidity', version: 1 }],
  },
  // Templates of a research category (phase P18, ND-48).
  {
    ...template('outcomes-after-condition', 'describe', 'Outcomes after a condition',
      'Among patients with this condition, how often is an outcome or complication recorded afterwards, by group?', [], {
        limits: ['No record is not recovery. Only outcomes recorded as elements can be picked.'] }),
    category: 'outcomes',
    slots: [CONDITION, { name: 'outcome', label: 'The outcome or complication' }],
    cohort: { include: ['condition'] },
    steps: [{ op: 'outcomes', slot: 'outcome' }],
  },
  {
    ...template('two-group-comparison', 'compare', 'Comparison of two groups',
      'How do patients with one element differ from those with another, in records, lab flags and an outcome?', [], {
        limits: ['Crude and unadjusted: no test is run and no treatment effect can be read.',
          'Lab results stand in for biomarkers; units are not converted.'] }),
    category: 'comparison',
    slots: [{ name: 'groupA', label: 'Group A: patients with' }, { name: 'groupB', label: 'Group B: patients with' },
      { name: 'outcome', label: 'The outcome' }],
    steps: [{ op: 'comparison', slot: 'outcome' }],
  },
  {
    ...template('diagnostic-care-pathway', 'discover', 'Diagnostic and care pathway',
      'In patients with this condition, in what order are tests and treatments first recorded?', ['pathways'], {
        slots: [CONDITION], limits: ['All of each patient’s records count, including those before the condition.'] }),
    category: 'pathway',
  },
  {
    ...template('trend-by-period', 'describe', 'Trend and change between years',
      'How many patients have this element recorded each year, by group, and how does the share change?', [], {
        limits: ['A change in share may come from what was recorded. It is not an outbreak signal.'] }),
    category: 'surveillance',
    slots: [{ name: 'condition', label: 'The condition or signal' }],
    steps: [{ op: 'surveillance', slot: 'condition' }],
  },
];

module.exports = { BUILT_IN };
