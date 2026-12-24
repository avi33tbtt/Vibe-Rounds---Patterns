// Exploration tracks for one patient (plan section 26, ND-62): the fixed list of operations and the only reply
// shape taken back. The model picks; the app computes. Pure.
const { fields, cited, readable } = require('./story.js');

const MOST_ASKED = 5;
const MOST_PER_PATIENT = 20;

// refs: fewest and most events. kind: the kind of event each must be, or null for any.
const OPERATIONS = {
  element_population: { does: 'who in the whole batch has one element, and what goes with it', refs: [1, 1] },
  similar_group: { does: 'patients of the batch who have the same diagnoses', refs: [1, 4], diagnosis: true },
  order: { does: 'which of 2 to 4 elements are had together, and in what order', refs: [2, 4] },
  lab_spread: { does: 'the spread of one test over the batch', refs: [1, 1], kind: 'investigation' },
  outcomes_after: { does: 'time from the first element to the first record of the second', refs: [2, 2] },
  care_path: { does: 'the order of tests and treatments over the batch', refs: [0, 0] },
  count_patients: { does: 'how many patients have one element, and what is recorded with it', refs: [1, 1] },
  check: { does: 'the list of checks to look at for this patient', refs: [0, 0] },
};
const DIAGNOSIS = ['clinical condition', 'pregnancy'];

const keyOf = (x) => `${x.system}|${x.code}`;
const titleKey = (title) => title.trim().toLowerCase().replace(/\W+/g, ' ');

// events: by position ref - 1, undefined where not sent. True when the events suit the operation.
function suits(operation, refs, events) {
  const rule = OPERATIONS[operation];
  if (!rule || !Array.isArray(refs) || refs.length < rule.refs[0] || refs.length > rule.refs[1]) return false;
  if (refs.length && !cited(refs, events)) return false;
  const chosen = refs.map((r) => events[r - 1]);
  return new Set(chosen.map((e) => e.name)).size === chosen.length
    && chosen.every((e) => (!rule.kind || e.kind === rule.kind) && (!rule.diagnosis || DIAGNOSIS.includes(e.class)));
}

const PROMPT = `You suggest ways to explore the data around one patient. You get a saved journey, its events, the titles already shown and the operations.
Each track is a question plus one operation and the events it works on ("refs"), and one sentence on why it matters for this patient.
No diagnosis or advice. Write no dates and no numbers. Do not repeat a title already shown.
Reply with one JSON object and nothing else: {"tracks": [{"title": "", "why": "", "operation": "", "refs": [ref]}]}`;

const tracksPrompt = (most, again) => `${PROMPT}\nAt most ${most} tracks.\nOperations:\n${Object.entries(OPERATIONS)
  .map(([name, o]) => `${name}: ${o.does}; ${o.refs[0]} to ${o.refs[1]} refs${o.kind ? `, of kind ${o.kind}` : ''}${o.diagnosis ? ', diagnoses only' : ''}`)
  .join('\n')}${again ? '\nYour last reply was refused. Send only the JSON object, in exactly that shape.' : ''}`;

// Returns the tracks, or null to refuse the whole reply. sent: the events given to the model.
function checkTracks(reply, sent, shown = [], most = MOST_ASKED) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  const events = [];
  for (const e of sent) events[e.ref - 1] = e;
  if (!fields(data, 'tracks') || !Array.isArray(data.tracks) || data.tracks.length > most) return null;
  const seen = new Set(shown.map(titleKey));
  for (const t of data.tracks) {
    if (!fields(t, 'operation,refs,title,why') || !suits(t.operation, t.refs, events)
      || !readable(t.title, t.refs, events, 120) || !readable(t.why, t.refs, events) || seen.has(titleKey(t.title))) return null;
    seen.add(titleKey(t.title));
  }
  return data.tracks;
}

module.exports = { OPERATIONS, checkTracks, tracksPrompt, suits, keyOf, MOST_ASKED, MOST_PER_PATIENT };
