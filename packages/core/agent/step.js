// The only reply an agent step may be (row P17.1, ND-47): run one operation from the fixed list, or finish.
// Anything else is refused whole, never repaired, and runs nothing. Arguments are checked by the operation itself.
const OPERATIONS = ['population', 'elements', 'element', 'cohort', 'compare', 'sequences', 'labs', 'save_discovery'];
const MOST_REPLY = 8000;
const MOST_REASON = 500;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const hasOnly = (v, names) => Object.keys(v).sort().join() === [...names].sort().join();

// Returns { step } or { refused: why }. The words never repeat what the model sent. One code fence is allowed.
function checkStep(reply) {
  const text = String(reply).trim();
  if (text.length > MOST_REPLY) return { refused: 'The reply is too long' };
  let data;
  try {
    data = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return { refused: 'The reply is not a JSON object' };
  }
  if (!isObject(data) || !['run', 'finish'].includes(data.action)) return { refused: 'action must be run or finish' };
  const fields = data.action === 'run' ? ['action', 'operation', 'arguments', 'reason'] : ['action', 'reason'];
  if (!hasOnly(data, fields)) return { refused: `A ${data.action} reply has exactly these fields: ${fields.join(', ')}` };
  const { action, operation, arguments: args, reason } = data;
  if (typeof reason !== 'string' || !reason.trim() || reason.length > MOST_REASON) {
    return { refused: `reason needs 1 to ${MOST_REASON} characters` };
  }
  if (action === 'finish') return { step: { action, reason: reason.trim() } };
  if (!OPERATIONS.includes(operation)) return { refused: 'That operation is not on the list' };
  if (!isObject(args)) return { refused: 'arguments must be an object' };
  return { step: { action, operation, arguments: args, reason: reason.trim() } };
}

module.exports = { checkStep, OPERATIONS };
