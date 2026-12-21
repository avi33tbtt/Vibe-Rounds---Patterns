// The shape a model reply must have (ND-21). Anything else is refused whole, never repaired.
const VERDICTS = ['plausible', 'doubtful', 'cannot tell']; // none of them confirms a claim (ND-3)

const text = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;

// Returns { verdict, summary, caveats }, or null. One code fence around the object is allowed.
function checkReply(reply) {
  let data;
  try {
    data = JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (Object.keys(data).sort().join() !== 'caveats,summary,verdict') return null;
  const { verdict, summary, caveats } = data;
  if (!VERDICTS.includes(verdict) || !text(summary, 600)) return null;
  if (!Array.isArray(caveats) || caveats.length > 5 || !caveats.every((c) => text(c, 300))) return null;
  return { verdict, summary, caveats };
}

// Why checkReply refused a reply, in words a person can act on (R9).
function whyRefused(reply) {
  try {
    JSON.parse(String(reply).trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return String(reply).trim() ? 'The model did not reply with a JSON object' : 'The model sent an empty reply';
  }
  return 'The reply did not have the three fields asked for, within their limits';
}

module.exports = { checkReply, whyRefused };
