// Data timing between diagnoses and treatments (R2, ND-17, ND-20). "Followed by" is never a causal claim.
const DAY = 86400000;

// Compares at the precision both times have; a coarser time cannot say which came first.
function order(diagnosis, treatment) {
  if (!diagnosis || !treatment) return 'unknown';
  const a = diagnosis.slice(0, 10);
  const b = treatment.slice(0, 10);
  const n = Math.min(a.length, b.length);
  if (a.slice(0, n) !== b.slice(0, n)) return b.slice(0, n) > a.slice(0, n) ? 'after' : 'before';
  return n === 10 ? 'same time' : 'unknown';
}

const WHY = {
  before: 'The treatment had already started before this diagnosis was recorded.',
  'same time': 'Both are on the same day, so neither is before the other.',
  unknown: 'The dates are too imprecise to order.',
};

// Earliest first, then by code, so the same data always gives the same order and one diagnosis stays together.
const rank = (e) => `${e.start ?? '9999'}|${e.system}|${e.code}`;
const sorted = (list) => [...list].sort((a, b) => (rank(a) < rank(b) ? -1 : 1));

// Each input is { system, code, meaning, start, timeKind }: one element with its first time.
function pairTreatments(diagnoses, treatments) {
  const linked = [];
  const notLinked = [];
  const background = new Map();
  for (const diagnosis of sorted(diagnoses)) {
    for (const treatment of sorted(treatments)) {
      const found = order(diagnosis.start, treatment.start);
      if (found === 'after') {
        const full = diagnosis.start.length >= 10 && treatment.start.length >= 10;
        const days = full
          ? (Date.parse(treatment.start.slice(0, 10)) - Date.parse(diagnosis.start.slice(0, 10))) / DAY : null;
        linked.push({ diagnosis, treatment, days });
      } else {
        notLinked.push({ diagnosis, treatment, relation: found, reason: WHY[found] });
        if (found === 'before') background.set(`${treatment.system}|${treatment.code}`, treatment);
      }
    }
  }
  return { linked, background: sorted(background.values()), notLinked };
}

module.exports = { order, pairTreatments };
