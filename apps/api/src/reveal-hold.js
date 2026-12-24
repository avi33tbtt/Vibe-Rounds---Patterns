// Counts with small groups shown (ND-57), held in this process's memory until the owner reads them once.
// Nothing unmasked is stored: the job row holds the masked result only.
const MOST_HELD = 20;
const held = new Map(); // job id -> { user, result }

function hold(job, user, result) {
  held.set(String(job), { user, result });
  if (held.size > MOST_HELD) held.delete(held.keys().next().value);
}

// The held result, once, and only to the account it was counted for. Null otherwise.
function take(job, user) {
  const kept = held.get(String(job));
  if (kept?.user !== user) return null;
  held.delete(String(job));
  return kept.result;
}

module.exports = { hold, take, MOST_HELD };
