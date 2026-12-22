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
];

module.exports = { BUILT_IN };
