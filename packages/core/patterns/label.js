// The lifecycle label of one pattern version (ND-12). Worked out each time it is shown, never stored.
// review: the latest review { human, runId } or null. latestRunId: the newest run of that version.
// ai: 'none' or 'reviewed'. Demo rules: any newer run sends a verified version back for revalidation, even
// with the same numbers; a rejection or "needs investigation" stays until a new review.
const HUMAN = { rejected: 'rejected', 'needs investigation': 'needs investigation' };

function lifecycleLabel({ review = null, latestRunId = null, ai = 'none' } = {}) {
  if (!review) return ai === 'reviewed' ? 'AI reviewed' : 'draft';
  if (Object.hasOwn(HUMAN, review.human)) return HUMAN[review.human];
  if (review.human !== 'verified') throw new Error(`Unknown review decision: ${review.human}`);
  return String(review.runId) === String(latestRunId) ? 'human verified' : 'revalidation required';
}

module.exports = { lifecycleLabel };
