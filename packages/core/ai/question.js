// What a model is given to suggest a question, and the only reply shape taken back (ND-21, ND-37).
// Built field by field, so anything else handed in is left behind. The reply only fills the form.
const { sendable } = require('./triage.js');
const { maskSmall } = require('../elements/small-cells.js');

// The same kinds, in the same order, as the Ask a question form (apps/web/src/Guide.jsx).
// picks: element choices in the step; lab: a test with a result; absent: must not be recorded.
const one = (extra) => ({ picks: 1, ...extra });
const KINDS = [
  { id: 'next', title: 'Was B recorded after A?', steps: [one(), one()] },
  { id: 'either', title: 'Was either of two things recorded after A?', steps: [one(), { picks: 2 }] },
  { id: 'chain', title: 'Did A lead to B, then C?', steps: [one(), one(), one()] },
  { id: 'without', title: 'Without X in between, was B still recorded after A?', steps: [one(), one({ absent: true }), one()] },
  { id: 'start-either', title: 'After either of two starting points, was B recorded?', steps: [{ picks: 2 }, one()] },
  { id: 'lab-next', title: 'After A, was a test result high, low, rising or falling?', steps: [one(), one({ lab: true })] },
  { id: 'lab-first', title: 'After a high, low, rising or falling test result, was B recorded?', steps: [one({ lab: true }), one()] },
  { id: 'lab-lab', title: 'Was one test result followed by another?', steps: [one({ lab: true }), one({ lab: true })] },
];
const RESULTS = ['above', 'below', 'rising', 'falling'];
const MOST_ELEMENTS = 200; // the commonest are sent; the rest are left out

const slots = (kind) => kind.steps.flatMap((step) => Array.from({ length: step.picks }, () => Boolean(step.lab)));
const isTest = (e) => e.kind === 'investigation';

// elements: the batch's elements with their counts. names: Map("system|code" -> loaded name).
// Returns { payload, sent }: payload goes to the model, sent stays here to read the reply against.
function questionPayload({ elements, names }) {
  const sent = elements.filter((e) => sendable(e) && Number.isInteger(e.patients) && e.patients >= 0)
    .sort((a, b) => b.patients - a.patients).slice(0, MOST_ELEMENTS);
  if (sent.length < 2) throw new Error('Cannot send this to a model: fewer than two coded elements');
  const tests = sent.some(isTest);
  return {
    sent,
    payload: {
      kinds: KINDS.filter((k) => tests || !slots(k).includes(true))
        .map((k) => ({ id: k.id, title: k.title, picks: slots(k).map((lab) => (lab ? 'test' : 'any')) })),
      results: RESULTS,
      elements: sent.map((e, i) => {
        const name = names.get(`${e.system}|${e.code}`);
        return {
          id: i + 1, system: e.system, code: e.code, name: typeof name === 'string' ? name.slice(0, 200) : null,
          test: isTest(e), patients: maskSmall(e).patients,
        };
      }),
    },
  };
}

// Reply: { kind, picks: [element id], results: [result or null], days, reason }, picks and results in slot order.
// Returns { kind, days, reason, steps: [{ picks: ["system|code"], is }] }, or null to refuse the whole reply.
function checkQuestion(reply, sent) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Object.keys(data).sort().join() !== 'days,kind,picks,reason,results') return null;
  const { kind, picks, results, days, reason } = data;
  const found = KINDS.find((k) => k.id === kind);
  if (!found || !Array.isArray(picks) || !Array.isArray(results)) return null;
  const labs = slots(found);
  if (picks.length !== labs.length || results.length !== labs.length || new Set(picks).size !== picks.length) return null;
  const fits = (lab, i) => Number.isInteger(picks[i]) && sent[picks[i] - 1] !== undefined
    && (lab ? isTest(sent[picks[i] - 1]) && RESULTS.includes(results[i]) : results[i] === null);
  if (!labs.every(fits) || !Number.isInteger(days) || days < 1 || days > 36500) return null;
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 200) return null;
  let at = 0;
  const steps = found.steps.map((step) => {
    const from = at;
    at += step.picks;
    return {
      picks: picks.slice(from, at).map((id) => `${sent[id - 1].system}|${sent[id - 1].code}`),
      is: step.lab ? results[from] : null,
    };
  });
  return { kind, days, reason: reason.trim(), steps };
}

module.exports = { questionPayload, checkQuestion, KINDS, RESULTS, MOST_ELEMENTS };
