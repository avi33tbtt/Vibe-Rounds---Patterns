// Do the topics come back with other seeds on random halves of the patients? (row P29.4b). Same measure and cut
// as for clusters (stability.js), so the two can be read alike.
const { lda } = require('./lda.js');
const { groupStability } = require('./stability.js');

function topicStability(sets, settings = {}, { runs = 5 } = {}) {
  const fit = lda(sets, settings);
  let seed = settings.seed ?? 1;
  const again = (half) => lda(half, { ...settings, seed: (seed += 1) }).groups;
  // Only the patients the fit used can be compared (a large batch is sampled).
  const used = new Set(fit.groups.flat());
  const scores = groupStability(new Map([...sets].filter(([id]) => used.has(id))), fit.groups, again,
    { runs, seed: settings.seed ?? 1 });
  return { ...fit, stability: scores };
}

module.exports = { topicStability };
