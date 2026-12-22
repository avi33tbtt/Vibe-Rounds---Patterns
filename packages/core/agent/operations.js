// The fixed operations of an agent step (row P17.2, ND-47): each checks its arguments and becomes ordinary research
// templates, so it runs with the same cohort rules and masking as a person's run. No SQL, script or unknown field.
// Similar-patient aggregates are not offered: they start from one patient, which the model never sees (ND-19).
const { cleanTemplate } = require('../research/template.js');

const fail = (message) => { throw new Error(message); };

function only(value, fields, what) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`${what} must be an object`);
  if (Object.keys(value).some((key) => !fields.includes(key))) fail(`${what} has an unknown field`);
  return value;
}

// An element of this batch, as { system, code } and nothing else.
function elementOf(ref, known) {
  const { system, code } = only(ref, ['system', 'code'], 'An element');
  return known.some((e) => e.system === system && e.code === code) ? { system, code } : fail('No such element in this batch');
}

// One run of a research template. include and exclude are elements; each becomes a slot.
function run(steps, { include = [], exclude = [], on, windowDays, ...narrow } = {}) {
  const chosen = [...include, ...exclude, ...(on ? [on] : [])];
  const names = chosen.map((_, i) => `e${i + 1}`);
  const template = cleanTemplate({
    id: 'agent-step', version: 1, title: 'Agent step', question: 'One step of an agent run', mission: 'discover',
    slots: names.map((name) => ({ name, label: name })),
    cohort: { include: names.slice(0, include.length), exclude: names.slice(include.length, include.length + exclude.length), ...narrow },
    ...(windowDays !== undefined && { parameters: { windowDays } }),
    steps: steps.map((op) => (op === 'element' ? { op, slot: names.at(-1) } : { op })),
    limits: ['Describes these records only. It is not clinical evidence.',
      'A missing record does not mean the patient had no illness, test or treatment.'],
  });
  return { template, elements: Object.fromEntries(names.map((name, i) => [name, chosen[i]])) };
}

// Operation -> (arguments, known elements) -> { runs }, or what a step does without a run.
const REGISTRY = {
  population: (args) => {
    only(args, [], 'arguments');
    return { runs: [run(['overview', 'burden'])] };
  },
  elements: (args) => {
    const { kind } = only(args, ['kind'], 'arguments');
    if (kind !== undefined && (typeof kind !== 'string' || !/^[a-z -]{1,30}$/.test(kind))) fail('kind is one plain word');
    return { list: { ...(kind && { kind }) } };
  },
  element: (args, known) => {
    const { element } = only(args, ['element'], 'arguments');
    return { runs: [run(['element'], { on: elementOf(element, known) })] };
  },
  cohort: (args, known) => {
    const { include = [], exclude = [], age, sex, dates } = only(args, ['include', 'exclude', 'age', 'sex', 'dates'], 'arguments');
    if (!Array.isArray(include) || !Array.isArray(exclude) || include.length + exclude.length > 10) fail('At most 10 elements');
    const of = (list) => list.map((ref) => elementOf(ref, known));
    const [wanted, unwanted] = [of(include), of(exclude)];
    if (wanted.some((a) => unwanted.some((b) => a.system === b.system && a.code === b.code))) {
      fail('An element cannot be both included and excluded');
    }
    return { runs: [run(['overview', 'burden'],
      { include: wanted, exclude: unwanted, ...(age && { age }), ...(sex && { sex }), ...(dates && { dates }) })] };
  },
  // With an element against without it: the two groups never overlap.
  compare: (args, known) => {
    const element = elementOf(only(args, ['element'], 'arguments').element, known);
    return { runs: [run(['overview', 'burden'], { include: [element] }), run(['overview', 'burden'], { exclude: [element] })] };
  },
  sequences: (args) => {
    const { windowDays } = only(args, ['windowDays'], 'arguments');
    return { runs: [run(['sequences'], { windowDays })] };
  },
  labs: (args, known) => {
    const { element } = only(args, ['element'], 'arguments');
    return { runs: [run(['labs'], element === undefined ? {} : { include: [elementOf(element, known)] })] };
  },
  save_discovery: (args) => {
    const { question, step, note } = only(args, ['question', 'step', 'note'], 'arguments');
    const text = (v, most) => (typeof v === 'string' && v.trim() && v.length <= most ? v.trim() : fail('Text is missing or too long'));
    if (!Number.isInteger(step) || step < 1 || step > 100) fail('step is the number of an earlier step');
    return { save: { question: text(question, 300), step, note: text(note, 600) } };
  },
};

// step: as checkStep gives it. known: the elements of the batch. Returns the plan, or { refused: why }.
function planOperation({ operation, arguments: args }, known) {
  if (!Object.hasOwn(REGISTRY, operation)) return { refused: 'That operation is not on the list' };
  try {
    return { operation, ...REGISTRY[operation](args, known) };
  } catch (error) {
    return { refused: error.message };
  }
}

module.exports = { planOperation, REGISTRY };
