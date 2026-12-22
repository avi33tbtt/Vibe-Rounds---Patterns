// A pathway is a template with steps that include other templates (row P16.13). It is expanded before it runs.
// The pathway's cohort and parameters apply to every step, so a template whose own criteria the pathway would
// drop is refused, as is a pathway inside a pathway.
const fail = (message) => { throw new Error(message); };
const MOST_STEPS = 10;

// template and find's results: cleaned templates. find(id, version) -> template or undefined.
function expandPathway(template, find) {
  if (!template.steps.some((s) => s.op === 'template')) return { template, includes: [] };
  const steps = new Map();
  const limits = new Set(template.limits);
  const includes = [];
  const add = (step) => steps.set(`${step.op}|${step.slot ?? ''}`, step);
  for (const step of template.steps) {
    if (step.op !== 'template') {
      add(step);
      continue;
    }
    const part = find(step.id, step.version) ?? fail(`No template ${step.id} version ${step.version}`);
    if (part.steps.some((s) => s.op === 'template')) fail('A pathway cannot include another pathway');
    const { exclude, age, sex, dates, include } = part.cohort;
    if (exclude.length || age || sex || dates) fail(`${part.id} has its own criteria, so it cannot be included`);
    if (!include.every((name) => template.cohort.include.includes(name))) {
      fail(`The pathway must require the same elements as ${part.id}`);
    }
    if (!part.slots.every((s) => template.slots.some((mine) => mine.name === s.name))) {
      fail(`The pathway is missing a slot of ${part.id}`);
    }
    part.steps.forEach(add);
    part.limits.forEach((limit) => limits.add(limit));
    includes.push({ id: part.id, version: part.version });
  }
  if (steps.size > MOST_STEPS) fail(`A pathway can run at most ${MOST_STEPS} steps`);
  return { template: { ...template, steps: [...steps.values()], limits: [...limits] }, includes };
}

module.exports = { expandPathway };
