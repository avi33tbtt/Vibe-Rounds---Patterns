// A research template is data naming only the operations listed here (row P16.1, ND-46). Anything else, such as
// SQL, script or an unknown field, is refused.
const MISSIONS = ['describe', 'characterize', 'compare', 'discover', 'investigate'];

// What a question is about (row P18.1, ND-48). A mission says what kind of analysis it is.
const CATEGORIES = ['outcomes', 'comparison', 'pathway', 'surveillance'];

// Operation -> whether it works on one element slot. Each reuses an analysis the app already has.
const OPERATIONS = {
  coverage: false, overview: false, burden: false, labs: false, heatmaps: false, element: true,
  sequences: false, pairs: false, journey: false,
  outcomes: true, // the slot is the outcome; the index is the first element the cohort includes
  comparison: true, // groups are the slots groupA and groupB; the slot is the outcome
  pathways: false,
  surveillance: true,
  template: false, // another template, by id and version: a pathway
};

const SEXES = ['female', 'male', 'other', 'unknown'];
const MOST_SLOTS = 10;
const MOST_STEPS = 10;

const fail = (message) => { throw new Error(message); };

// The object with no field outside those named.
function only(value, fields, what) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(`${what} must be an object`);
  const extra = Object.keys(value).find((key) => !fields.includes(key));
  if (extra !== undefined) fail(`${what} has an unknown field: ${extra.slice(0, 40)}`);
  return value;
}

const text = (value, what, most = 300) => (typeof value === 'string' && value.trim() && value.trim().length <= most
  ? value.trim() : fail(`${what} needs 1 to ${most} characters`));

const whole = (value, from, to, what) => (Number.isInteger(value) && value >= from && value <= to
  ? value : fail(`${what} must be a whole number from ${from} to ${to}`));

const list = (value, most, what) => (Array.isArray(value) && value.length <= most
  ? value : fail(`${what} must be a list of at most ${most}`));

// A real day written as 2020-01-31.
const day = (value, what) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
  ? value : fail(`${what} must be a date like 2020-01-31`));

// include and exclude name element slots; age, sex and dates narrow the patients.
function cleanCohort(cohort, slots) {
  const { include = [], exclude = [], age, sex, dates } = only(cohort, ['include', 'exclude', 'age', 'sex', 'dates'], 'cohort');
  const names = (value, what) => [...new Set(list(value, MOST_SLOTS, what)
    .map((name) => (slots.includes(name) ? name : fail(`${what} names a slot that is not defined`))))];
  const clean = { include: names(include, 'include'), exclude: names(exclude, 'exclude') };
  if (clean.include.some((name) => clean.exclude.includes(name))) fail('A slot cannot be both included and excluded');
  if (age !== undefined) {
    const { min = 0, max = 130 } = only(age, ['min', 'max'], 'age');
    clean.age = { min: whole(min, 0, 130, 'age.min'), max: whole(max, 0, 130, 'age.max') };
    if (min > max) fail('age.min is above age.max');
  }
  if (sex !== undefined) {
    clean.sex = [...new Set(list(sex, SEXES.length, 'sex').map((s) => (SEXES.includes(s) ? s : fail('Unknown sex'))))];
    if (!clean.sex.length) fail('sex needs at least one value');
  }
  if (dates !== undefined) {
    const { from, to } = only(dates, ['from', 'to'], 'dates');
    clean.dates = {
      ...(from !== undefined && { from: day(from, 'dates.from') }), ...(to !== undefined && { to: day(to, 'dates.to') }),
    };
    if (from > to) fail('dates.from is after dates.to');
  }
  return clean;
}

// The template with only known, checked fields, or throws with what is wrong.
function cleanTemplate(template) {
  const t = only(template, ['id', 'version', 'title', 'question', 'mission', 'category', 'slots', 'cohort', 'parameters', 'steps', 'limits'],
    'template');
  if (typeof t.id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(t.id)) fail('id needs small letters, digits and hyphens');
  if (!MISSIONS.includes(t.mission)) fail('Unknown mission');
  if (t.category !== undefined && !CATEGORIES.includes(t.category)) fail('Unknown category');
  const slots = list(t.slots ?? [], MOST_SLOTS, 'slots').map((slot) => {
    const { name, label } = only(slot, ['name', 'label'], 'slot');
    if (typeof name !== 'string' || !/^[a-z][a-zA-Z0-9]{0,30}$/.test(name)) fail('A slot name is one plain word');
    return { name, label: text(label, 'slot label') };
  });
  const names = slots.map((s) => s.name);
  if (new Set(names).size !== names.length) fail('Slot names must differ');
  const { minFollowUpDays = 90, windowDays = 90 } = only(t.parameters ?? {}, ['minFollowUpDays', 'windowDays'], 'parameters');
  const steps = list(t.steps, MOST_STEPS, 'steps').map((step) => {
    const { op, slot, id, version } = only(step, ['op', 'slot', 'id', 'version'], 'step');
    if (!Object.hasOwn(OPERATIONS, op)) fail('Unknown operation');
    if (op === 'template') {
      if (slot !== undefined || typeof id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(id)) fail('A template step names an id');
      return { op, id, version: whole(version, 1, 1e6, 'step version') };
    }
    if (id !== undefined || version !== undefined) fail(`${op} takes no id or version`);
    if (!OPERATIONS[op]) return slot === undefined ? { op } : fail(`${op} takes no slot`);
    return names.includes(slot) ? { op, slot } : fail(`${op} needs a defined slot`);
  });
  if (!steps.length) fail('A template needs at least 1 step');
  const cohort = cleanCohort(t.cohort ?? {}, names);
  if (steps.some((s) => s.op === 'outcomes' && (!cohort.include.length || cohort.include.includes(s.slot)))) {
    fail('outcomes needs an included index element, and another slot for the outcome');
  }
  if (steps.some((s) => s.op === 'comparison'
    && (!['groupA', 'groupB'].every((n) => names.includes(n)) || ['groupA', 'groupB'].includes(s.slot)))) {
    fail('comparison needs slots groupA and groupB, and another slot for the outcome');
  }
  return {
    id: t.id, version: whole(t.version, 1, 1e6, 'version'), title: text(t.title, 'title', 120),
    question: text(t.question, 'question'), mission: t.mission, ...(t.category && { category: t.category }), slots, cohort,
    parameters: {
      minFollowUpDays: whole(minFollowUpDays, 0, 36500, 'minFollowUpDays'),
      windowDays: whole(windowDays, 1, 36500, 'windowDays'),
    }, steps,
    limits: list(t.limits, 10, 'limits').map((l) => text(l, 'limit')),
  };
}

module.exports = { cleanTemplate, cleanCohort, MISSIONS, OPERATIONS, CATEGORIES };
