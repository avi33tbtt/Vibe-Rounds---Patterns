// Chat about one saved journey (plan section 24, ND-60): what may be typed, what is sent and the only reply
// shape taken back. Pure.
const { fields, cited, listOf, readable } = require('./story.js');

const MOST_TURNS = 6;
const MOST_QUESTION = 500;
const MOST_REPLY = 2000;

// A calendar date as people type one.
const DATE = /\b(19|20)\d\d[-/.]\d{1,2}([-/.]\d{1,2})?\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}(st|nd|rd|th)?,? )?(19|20)\d\d\b/i;

const text = (value, most) => typeof value === 'string' && !!value.trim() && value.length <= most;

// body: { confirm, question, history: [{ question, reply }] }. ids: the patient ids that must not be sent.
// Returns { question, history } or { error }.
function checkTyped(body, ids) {
  const { question, history = [] } = body ?? {};
  if (!text(question, MOST_QUESTION)) return { error: `Type a question of up to ${MOST_QUESTION} characters` };
  if (!Array.isArray(history) || history.length > MOST_TURNS
    || !history.every((t) => text(t?.question, MOST_QUESTION) && text(t?.reply, MOST_REPLY))) {
    return { error: `The history holds at most ${MOST_TURNS} turns` };
  }
  const turns = history.map((t) => ({ question: t.question, reply: t.reply }));
  const typed = [question, ...turns.flatMap((t) => [t.question, t.reply])].join('\n').toLowerCase();
  if (ids.some((id) => typed.includes(String(id).toLowerCase())) || DATE.test(typed)) {
    return { error: 'Take out patient ids and dates: they are never sent' };
  }
  return { question: question.trim(), history: turns };
}

const PROMPT = `You answer a question about what is recorded for one patient. You get a saved journey, its events (ref, class, kind, name, value, flag and day, counted from the first record), earlier turns and the question.
Answer only from these: no diagnosis, advice or cause that is not recorded. Missing is not negative.
Write no dates and no numbers. Each "text" is one sentence and "refs" lists the events it rests on.
Reply with one JSON object and nothing else: {"answer": [{"text": "", "refs": [ref]}]}
At most 8 sentences. An empty list means these records do not answer the question.`;

const COMPARED = `You get several patients, called P1, P2 and so on, each with a saved journey and events. A difference is not a cause.`;

const chatPrompt = (again, compared = false) => [PROMPT, compared && COMPARED,
  again && 'Your last reply was refused. Send only the JSON object, with refs you were given and no numbers or dates.']
  .filter(Boolean).join('\n');

// events: by ref, as sent. Returns [{ text, refs }], or null to refuse the whole reply.
function checkAnswer(reply, events) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  const byRef = [];
  for (const e of events) byRef[e.ref - 1] = e;
  const ok = fields(data, 'answer') && listOf(data.answer, 8,
    (s) => fields(s, 'refs,text') && cited(s.refs, byRef) && readable(s.text, s.refs, byRef));
  return ok ? data.answer : null;
}

// The saved sections and the events they cite, taken from what a new journey would send.
function chatPayload({ plan, sections }) {
  const { links: _links, ...written } = sections;
  const used = new Set(Object.values(written).flatMap((section) => Object.values(section).flat())
    .flatMap((item) => [item.ref, ...item.refs ?? [], ...item.forRefs ?? []]).filter(Boolean));
  return { journey: written, events: plan.payload.events.filter((e) => used.has(e.ref)) };
}

// One context per patient, in the order chosen. Refs are renumbered so each points at one patient's event.
// Returns what to send, and in `sent` what stays here to open the records.
function comparePayload(contexts) {
  let offset = 0;
  const events = [];
  const sent = [];
  const patients = contexts.map((context, i) => {
    const label = `P${i + 1}`;
    const move = (ref) => ref + offset;
    const moved = (item) => ({ ...item, ...(item.ref && { ref: move(item.ref) }),
      ...(item.refs && { refs: item.refs.map(move) }), ...(item.forRefs && { forRefs: item.forRefs.map(move) }) });
    const journey = Object.fromEntries(Object.entries(context.journey).map(([name, section]) => [name,
      Object.fromEntries(Object.entries(section).map(([part, list]) => [part, list.map(moved)]))]));
    events.push(...context.events.map((e) => ({ ...e, ref: move(e.ref), patient: label })));
    sent.push(...context.sent.map((s) => ({ ...s, ref: move(s.ref), patient: context.patient, label })));
    offset += context.sent.length;
    return { patient: label, journey };
  });
  return { patients, events, sent };
}

module.exports = { checkTyped, checkAnswer, chatPrompt, chatPayload, comparePayload, MOST_TURNS };
