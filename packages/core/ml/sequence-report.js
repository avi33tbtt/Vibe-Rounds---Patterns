// What stands beside each frequent order (row P27.2), so a common one is not read as a telling one. Masked (ND-2).
const { prefixSpan } = require('./prefixspan.js');

const SMALL = 5;
const small = (n) => n > 0 && n < SMALL;

// rows: { codes, patients, share, baseRate, reverse }.
//   share: of the patients with the order up to the last step, those who go on to it.
//   baseRate: of all patients, those with the last code at any time.
//   reverse: for two codes, patients with them the other way round. Near equal counts mean no preferred order.
// A share or rate that would give away 1 to 4 patients is null.
function sequenceReport(timelines, options = {}) {
  const least = Math.max(SMALL, options.least ?? SMALL);
  const all = prefixSpan(timelines, { ...options, least: 1, most: Infinity });
  const counts = new Map(all.map((s) => [JSON.stringify(s.codes), s.patients]));
  const having = new Map();
  for (const steps of timelines.values()) {
    for (const code of new Set(steps.flatMap((s) => s.codes))) having.set(code, (having.get(code) ?? 0) + 1);
  }
  const total = timelines.size;
  const part = (n, of) => (small(n) || small(of - n) || of < SMALL ? null : n / of);
  const rows = all.filter((s) => s.patients >= least).slice(0, options.most ?? 100).map(({ codes, patients }) => {
    const before = codes.slice(0, -1);
    const prefix = before.length === 1 ? having.get(before[0]) : counts.get(JSON.stringify(before));
    const reverse = codes.length === 2 ? counts.get(JSON.stringify([codes[1], codes[0]])) ?? 0 : null;
    return {
      codes, patients, share: part(patients, prefix), baseRate: part(having.get(codes.at(-1)), total),
      reverse: reverse === null ? null : small(reverse) ? '<5' : reverse,
    };
  });
  return rows;
}

module.exports = { sequenceReport };
