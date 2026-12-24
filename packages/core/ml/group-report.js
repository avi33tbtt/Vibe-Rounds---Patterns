// Patient groups as a result that can be shown (row P29.5a): sizes, stability and the share of each listed code
// per group. Groups under 5 are left out, and a count of 1 to 4 (or its remainder) is never given (ND-2).
const { cluster } = require('./hcluster.js');
const { groupStability } = require('./stability.js');
const { topicStability } = require('./topic-stability.js');

const PER_GROUP = 6; // codes each group adds to the columns
const small = (n) => n > 0 && n < 5;

function fit(sets, { way, groups, seed }) {
  if (way === 'topics') return topicStability(sets, { topics: groups, seed });
  const found = cluster(sets, { groups, seed });
  const used = new Set(found.groups.flat());
  const scores = groupStability(new Map([...sets].filter(([id]) => used.has(id))), found.groups,
    (half) => cluster(half, { groups, seed }).groups, { seed });
  return { ...found, stability: scores };
}

// sets: Map(patient -> [code]).
function groupReport(sets, { way = 'clusters', groups = 4, seed = 1 } = {}) {
  const found = fit(sets, { way, groups, seed });
  const total = found.groups.flat().length;
  const members = found.groups.map((ids, i) => ({ ids, ...found.stability[i] })).filter((g) => g.ids.length >= 5);
  const counts = members.map(({ ids }) => {
    const having = new Map();
    for (const id of ids) for (const code of new Set(sets.get(id))) having.set(code, (having.get(code) ?? 0) + 1);
    return having;
  });
  const columns = [...new Set(counts.flatMap((having) => [...having].filter(([, n]) => n >= 5)
    .sort(([a, m], [b, n]) => n - m || a.localeCompare(b)).slice(0, PER_GROUP).map(([code]) => code)))];
  const left = total - members.reduce((n, g) => n + g.ids.length, 0);
  return {
    // The total would give away a small remainder.
    used: small(left) || small(total) ? null : total,
    hiddenGroups: found.groups.length - members.length,
    sampled: found.sampled,
    codes: columns,
    groups: members.map(({ ids, score, stable }, i) => ({
      patients: ids.length,
      score, stable,
      shares: columns.map((code) => {
        const n = counts[i].get(code) ?? 0;
        return small(n) || small(ids.length - n) ? null : n / ids.length;
      }),
    })),
  };
}

module.exports = { groupReport };
