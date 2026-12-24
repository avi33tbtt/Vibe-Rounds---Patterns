// Lab data checks for one patient (plan section 26, ND-63). Each item is "to check", never an error or advice.
// Pure. points: [{ system, code, name, start, value, unit, copies }].
// DEMO RULES, NOT APPROVED (ND-6). Far outside: this many interquartile ranges beyond the batch quartiles.
const FAR = 3;
const FEWEST_FOR_SPREAD = 20;

const keyOf = (x) => `${x.system}|${x.code}`;
const unitOf = (p) => p.unit ?? 'no unit';

// records open the source; only what is needed to find them.
const item = (group, rule, first, rows, explain) => ({ group, rule, system: first.system, code: first.code,
  meaning: first.name ?? null, explain, records: rows.map((p) => ({ date: p.start?.slice(0, 10) ?? null,
    value: p.value ?? null, unit: p.unit ?? null })) });

// spread: Map("system|code|unit" -> { q1, q3, n }) over the batch.
function labChecks(points, spread = new Map()) {
  const numbers = points.filter((p) => Number.isFinite(p.value));
  const found = [];
  const add = (rule, rows, explain) => found.push(item('Lab data', rule, rows[0], rows, explain));
  for (const rows of Map.groupBy(numbers, keyOf).values()) {
    const times = Map.groupBy(rows.filter((p) => p.start?.length >= 10), (p) => `${p.start}|${unitOf(p)}`);
    for (const same of times.values()) {
      if (new Set(same.map((p) => p.value)).size > 1) {
        add('Same test, same time, different values', same, 'Two samples or analysers, or a corrected result');
      }
    }
    if (new Set(rows.map(unitOf)).size > 1) {
      const one = [...Map.groupBy(rows, unitOf).values()].map((r) => r[0]);
      add('More than one unit for one test', one, 'Different laboratories or a change of unit');
    }
    for (const [unit, mine] of Map.groupBy(rows, unitOf)) {
      const s = spread.get(`${keyOf(mine[0])}|${unit}`);
      if (!s || s.n < FEWEST_FOR_SPREAD || !(s.q3 > s.q1)) continue;
      const reach = FAR * (s.q3 - s.q1);
      const far = mine.filter((p) => p.value < s.q1 - reach || p.value > s.q3 + reach);
      if (far.length) add('Value far outside the batch spread', far, 'A real extreme value, another unit or a typing slip');
    }
  }
  for (const p of points.filter((x) => x.copies > 1)) {
    add('Duplicate records', [p], 'The same result sent twice, or imported twice');
  }
  return found;
}

module.exports = { labChecks, item, FEWEST_FOR_SPREAD };
