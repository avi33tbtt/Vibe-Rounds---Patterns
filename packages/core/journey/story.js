// The sections of a model-made patient journey: what is sent and the only reply shapes taken back
// (plan section 24, ND-59). One call per section, so each is checked and retried alone. Pure.
const { summaryPayload } = require('../ai/summary.js');

const keyOf = (x) => `${x.system}|${x.code}`;
const DIAGNOSIS_CLASSES = ['clinical condition', 'pregnancy'];

// The ND-58 event list, with each event's kind so a medicine can be told from a finding.
function storyPayload({ points, elements }) {
  const plan = summaryPayload({ points, elements });
  const kinds = new Map(elements.map((e) => [keyOf(e), e.kind]));
  plan.payload.events.forEach((event, i) => { event.kind = kinds.get(keyOf(plan.sent[i])) ?? 'not set'; });
  return plan;
}

const RULES = `You describe what is recorded for one patient. You get events only: ref, class, kind, name, value, flag and day, counted from the first record (null when the date is unknown).
Say only what is recorded: no diagnosis, advice or cause that is not there. Missing is not negative.
Write no dates and no numbers; the app shows those from the records. Each "text" is one sentence.
"refs" lists the events an item rests on. Reply with one JSON object and nothing else.`;

// DEMO wording, not approved by the content owner (ND-6).
const isDate = /\b(19|20)\d\d-\d\d(-\d\d)?\b/;

// Text with no date and no free-standing number. A number that is part of a cited name is allowed.
function readable(value, refs, events, most = 300) {
  if (typeof value !== 'string' || !value.trim() || value.length > most || isDate.test(value)) return false;
  let rest = value.toLowerCase();
  for (const ref of refs) rest = rest.split(events[ref - 1].name.toLowerCase()).join(' ');
  return !/\b\d+([.,]\d+)?\b/.test(rest.replace(/\b(type|stage|grade|class) \d\b/g, ' '));
}

const fields = (v, list) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join() === list;
const cited = (refs, events) => Array.isArray(refs) && refs.length > 0
  && refs.every((r) => Number.isInteger(r) && events[r - 1] !== undefined);
const listOf = (value, most, ok) => Array.isArray(value) && value.length <= most && value.every(ok);
// { text, refs }
const sentence = (events) => (s) => fields(s, 'refs,text') && cited(s.refs, events) && readable(s.text, s.refs, events);

const isDiagnosis = (ref, events) => DIAGNOSIS_CLASSES.includes(events[ref - 1]?.class);
const kindOf = (ref, events) => events[ref - 1]?.kind;
const DECISIONS = ['start', 'stop', 'change', 'test', 'other'];

// { ref, forRefs, text }: one thing of a kind, and the diagnoses it may go with (ND-61).
const linked = (events, kind) => (x) => fields(x, 'forRefs,ref,text') && kindOf(x.ref, events) === kind
  && Array.isArray(x.forRefs) && x.forRefs.every((r) => Number.isInteger(r) && isDiagnosis(r, events))
  && readable(x.text, [x.ref, ...x.forRefs], events);

const SECTIONS = {
  frame: {
    title: 'Case frame',
    ask: `Give the problems that matter, the phases of the course in order, and what you leave out as noise and why.
{"problems": [{"text": "", "refs": [ref]}], "phases": [{"text": "", "refs": [ref]}], "noise": [{"text": "", "refs": [ref]}]}
At most 8 problems, 8 phases and 12 noise items.`,
    check: (data, events) => fields(data, 'noise,phases,problems') && listOf(data.problems, 8, sentence(events))
      && data.problems.length > 0 && listOf(data.phases, 8, sentence(events)) && listOf(data.noise, 12, sentence(events)),
  },
  diagnoses: {
    title: 'Diagnoses',
    ask: `List each diagnosis once. "ref" is its event of class "clinical condition" or "pregnancy". "state" is "ongoing", "ended" or "unclear". "refs" are the events that support or follow it.
{"diagnoses": [{"ref": ref, "state": "", "text": "", "refs": [ref]}]}
At most 30.`,
    check: (data, events) => fields(data, 'diagnoses') && listOf(data.diagnoses, 30, (d) => fields(d, 'ref,refs,state,text')
      && isDiagnosis(d.ref, events) && ['ongoing', 'ended', 'unclear'].includes(d.state)
      && cited(d.refs, events) && readable(d.text, [d.ref, ...d.refs], events)),
  },
  medicines: {
    title: 'Medicines',
    ask: `List each medicine once. "ref" is its event of kind "treatment". "forRefs" are the diagnosis events it may go with; empty when none is clear.
{"medicines": [{"ref": ref, "forRefs": [ref], "text": ""}]}
At most 40.`,
    check: (data, events) => fields(data, 'medicines') && listOf(data.medicines, 40, linked(events, 'treatment')),
  },
  labs: {
    title: 'Important labs',
    ask: `List only the lab tests that matter for this case, each once. "ref" is an event of kind "investigation". "forRefs" are the diagnosis events it relates to.
{"labs": [{"ref": ref, "forRefs": [ref], "text": ""}]}
At most 12.`,
    check: (data, events) => fields(data, 'labs') && listOf(data.labs, 12, linked(events, 'investigation')),
  },
  decisions: {
    title: 'Key decisions',
    ask: `List the decisions that shaped the course: a start, stop, change or test. "refs" are the event of the decision first, then what was recorded around it. Do not say why unless it is recorded.
{"decisions": [{"kind": "start|stop|change|test|other", "text": "", "refs": [ref]}]}
At most 15.`,
    check: (data, events) => fields(data, 'decisions') && listOf(data.decisions, 15, (d) => fields(d, 'kind,refs,text')
      && DECISIONS.includes(d.kind) && cited(d.refs, events) && readable(d.text, d.refs, events)),
  },
};

const promptFor = (name, again) => `${RULES}\n${SECTIONS[name].ask}${again
  ? '\nYour last reply was refused. Send only the JSON object, in exactly that shape, with refs you were given and no numbers or dates.' : ''}`;

// Returns the section's data, or null to refuse the whole reply. Nothing is repaired.
function checkSection(name, reply, events) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  return SECTIONS[name].check(data, events) ? data : null;
}

module.exports = { SECTIONS, storyPayload, promptFor, checkSection, fields, cited, listOf, readable, isDiagnosis };
