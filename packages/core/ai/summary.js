// One patient's de-identified events for a model, and the only reply shape taken back (plan section 22,
// ND-58). Built field by field: no patient or record id, birth date or calendar date goes out. Pure.
const { sendable } = require('./triage.js');
const { flagOf } = require('../labs/flag.js');

const MOST_EVENTS = 300; // the most recent dated events are sent; older ones, then undated ones, are left out
const MOST = { summary: 12, timeline: 40 };
const MOST_TEXT = 300;

const keyOf = (x) => `${x.system}|${x.code}`;
const full = (time) => (time?.length >= 10 ? time.slice(0, 10) : null); // a month or year has no day (ND-17)
const dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
const short = (text) => (typeof text === 'string' && text.trim() ? text.trim().slice(0, 200) : null);

// Numbers with units and coded answers only. Free text is never sent.
function valueOf(content) {
  const quantity = content?.valueQuantity;
  if (Number.isFinite(quantity?.value)) return `${quantity.value} ${short(quantity.unit) ?? ''}`.trim();
  if (Number.isInteger(content?.valueInteger)) return String(content.valueInteger);
  return short(content?.valueCodeableConcept?.coding?.find((c) => c.display)?.display);
}

// points: that patient's data points (readPoints). elements: readElements for the same patient.
// Returns { payload, sent, leftOut }: sent stays here, to open the source records of a cited event.
function summaryPayload({ points, elements }) {
  const known = new Map(elements.filter(sendable).map((e) => [keyOf(e), e]));
  const all = [];
  for (const p of points) {
    const element = known.get(keyOf(p));
    if (!element) continue;
    const { flag } = flagOf(p.content?.valueQuantity?.value, p.content?.valueQuantity?.unit, p.flag ?? {});
    const event = { element, date: full(p.time_start), value: valueOf(p.content), flag: flag ?? null };
    all.push(event);
    // Only an onset has an end that means the condition ended.
    if (p.resource_type === 'Condition' && p.time_kind === 'onset' && full(p.time_end)) {
      all.push({ element, date: full(p.time_end), value: 'ended', flag: null });
    }
  }
  if (!all.length) throw new Error('Cannot send this to a model: no coded events');
  const dates = all.map((e) => e.date).filter(Boolean).sort();
  const first = dates.length ? dayNumber(dates[0]) : null;
  // Newest first to cut, then back to date order with the undated last.
  const order = (a, b) => (a.date ?? '').localeCompare(b.date ?? '') || keyOf(a.element).localeCompare(keyOf(b.element));
  const kept = [...all].sort((a, b) => order(b, a)).slice(0, MOST_EVENTS)
    .sort((a, b) => Number(!a.date) - Number(!b.date) || order(a, b));
  const sent = kept.map(({ element, date }, i) => ({
    ref: i + 1, system: element.system, code: element.code, meaning: element.meaning ?? null, date,
  }));
  return {
    sent,
    leftOut: all.length - kept.length,
    payload: {
      events: kept.map((e, i) => ({
        ref: i + 1, class: e.element.class, name: short(e.element.meaning) ?? `code ${e.element.code}`,
        value: e.value, flag: e.flag, day: e.date ? dayNumber(e.date) - first : null,
      })),
    },
  };
}

// A calendar date was never sent, so one in a reply is made up. One sentence each, so each is cited.
const readable = (text) => typeof text === 'string' && text.trim() && text.length <= MOST_TEXT
  && !/\b(19|20)\d\d-\d\d(-\d\d)?\b/.test(text) && !/[.!?]\s+[A-Z]/.test(text.trim());

// Reply: { summary: [{ text, refs }], timeline: [{ text, refs }] }. Returns the same, the timeline put in the
// app's date order with each entry's first cited date, or null to refuse the whole reply.
function checkSummary(reply, sent) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  const fields = (v, list) => v && typeof v === 'object' && Object.keys(v).sort().join() === list;
  if (!fields(data, 'summary,timeline')) return null;
  const cited = (refs) => Array.isArray(refs) && refs.length > 0
    && refs.every((r) => Number.isInteger(r) && sent[r - 1] !== undefined);
  const fits = (part) => Array.isArray(data[part]) && data[part].length > 0 && data[part].length <= MOST[part]
    && data[part].every((s) => fields(s, 'refs,text') && readable(s.text) && cited(s.refs));
  if (!fits('summary') || !fits('timeline')) return null;
  const clean = ({ text, refs }) => ({ text: text.trim(), refs: [...new Set(refs)] });
  const dated = (entry) => ({ ...entry, date: entry.refs.map((r) => sent[r - 1].date).filter(Boolean).sort()[0] ?? null });
  return {
    summary: data.summary.map(clean),
    timeline: data.timeline.map(clean).map(dated)
      .sort((a, b) => Number(!a.date) - Number(!b.date) || (a.date ?? '').localeCompare(b.date ?? '')),
  };
}

module.exports = { summaryPayload, checkSummary, MOST_EVENTS };
