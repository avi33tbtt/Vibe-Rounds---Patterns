// A stored run as a Markdown report (row P16.14). It is written from the masked result only, so it holds no
// count the screen hides, and no patient id.
const HIDDEN = '–';
const HEADS = { baseRate: 'share of everyone', q1: 'lower quartile', q3: 'upper quartile' };

const clean = (text) => String(text).replace(/[\r\n]+/g, ' ').replace(/[\\`*_[\]<>|#]/g, '\\$&');
const words = (key) => HEADS[key] ?? key.replace(/([A-Z])/g, ' $1').toLowerCase();
// A coded element is shown by its name, or its code when no name is loaded.
const isElement = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && 'code' in v;
const named = (e) => clean(e.meaning ?? e.code);

// One value on one line.
function cell(value, key) {
  if (value === null || value === undefined) return HIDDEN;
  if (key === 'change') return `${value > 0 ? '+' : ''}${Math.round(value * 100)} points`;
  if (['share', 'baseRate'].includes(key)) return `${Math.round(value * 100)}%`;
  if (Array.isArray(value)) return value.map((v) => cell(v)).join(', ') || 'none';
  if (isElement(value) && Object.keys(value).every((k) => ['system', 'code', 'meaning', 'kind'].includes(k))) return named(value);
  if (typeof value === 'object') return Object.entries(value).map(([k, v]) => `${words(k)} ${cell(v, k)}`).join('; ');
  return clean(value);
}

function table(rows) {
  // A row of ordered steps reads "A then B", each with its date kind (ND-5).
  if (rows.every((r) => Array.isArray(r.steps))) {
    return ['| recorded order | patients |', '| --- | --- |',
      ...rows.map((r) => `| ${r.steps.map((s) => `${named(s)} (${clean(s.kind)})`).join(' then ')} | ${cell(r.patients)} |`)];
  }
  const element = rows.some(isElement);
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !['system', 'code', 'meaning'].includes(k));
  const heads = [...(element ? ['element'] : []), ...keys.map(words)];
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [line(heads), line(heads.map(() => '---')),
    ...rows.map((r) => line([...(element ? [named(r)] : []), ...keys.map((k) => cell(r[k], k))]))];
}

// A step's result, whatever its shape: lists of objects as tables, the rest as lines.
function section(value, title) {
  if (Array.isArray(value) && value.length && value.every((v) => v && typeof v === 'object' && !Array.isArray(v))) {
    return ['', `**${title}**`, '', ...table(value)];
  }
  if (value && typeof value === 'object' && !Array.isArray(value) && !isElement(value)) {
    return Object.entries(value).filter(([key]) => !['batch', 'limits'].includes(key))
      .flatMap(([key, v]) => section(v, title ? `${title}: ${words(key)}` : words(key)));
  }
  return [`- ${title}: ${cell(value)}`];
}

// run: { id, createdAt, template, elements, result } as stored.
function reportOf({ id, createdAt, template, result }) {
  const { feasibility, cohort, elements, parameters, steps, limits, includes } = result;
  const slots = (names) => names.map((n) => `${n} (${clean(elements[n].system)} ${clean(elements[n].code)})`).join(', ') || 'none';
  return [
    `# ${clean(template.title)}`, '', clean(template.question), '',
    'Synthetic data only. Not for clinical use.', '',
    `- Run ${id}, ${clean(createdAt)}`, `- Batch ${clean(result.batch)}`,
    `- Template ${clean(template.id)}, version ${template.version}`,
    ...(includes?.length ? [`- Includes ${includes.map((i) => `${clean(i.id)} v${i.version}`).join(', ')}`] : []),
    '', '## Cohort criteria', '',
    `- Must have recorded: ${slots(cohort.include)}`, `- Must not have recorded: ${slots(cohort.exclude)}`,
    `- Age: ${cohort.age ? `${cohort.age.min} to ${cohort.age.max}` : 'any'}`, `- Sex: ${cohort.sex?.join(', ') ?? 'any'}`,
    `- Record dates: ${cohort.dates ? `${cohort.dates.from ?? 'start'} to ${cohort.dates.to ?? 'end'}` : 'any'}`,
    `- Follow-up needed: ${parameters.minFollowUpDays} days. Step window: ${parameters.windowDays} days.`,
    '', '## Who is counted, and what is missing', '', ...section(feasibility, ''),
    ...steps.flatMap((step, i) => ['', `## Step ${i + 1}: ${step.op}${step.slot ? ` (${step.slot})` : ''}`, '',
      ...section(step.result, ''), ...(step.result.limits ?? []).map((l) => `- Limit: ${clean(l)}`)]),
    '', '## Method and limits', '',
    '- Each step uses the analysis the app’s tabs use, over the eligible patients only.',
    ...(cohort.dates ? ['- The dates choose who is eligible. The steps then count all of their records.'] : []),
    `- ${HIDDEN} means hidden or not recorded. Groups under 5 patients are hidden.`,
    '- Records show order, not progression, effect or cause.',
    ...limits.map((l) => `- ${clean(l)}`), '',
  ].join('\n');
}

module.exports = { reportOf, clean, section };
