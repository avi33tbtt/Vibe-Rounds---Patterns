// Markov chain of the next recorded element (row P30.2): from each code, which codes are first recorded at the
// next step (a later day). Order of first records only, never cause. Counts are patients, each once per link.

// timelines: as timelines.js gives. Returns { from: Map(code -> patients with a next step after it),
// links: [{ from, to, patients, share }] }, share being patients of the link over those in from. A step with
// several codes links each to each, so shares out of a code can add to more than 1.
function transitions(timelines) {
  const from = new Map();
  const links = new Map();
  for (const steps of timelines.values()) {
    steps.slice(0, -1).forEach((step, i) => {
      // Codes are first days only, so each code is in one step and each patient counts once.
      for (const a of step.codes) {
        from.set(a, (from.get(a) ?? 0) + 1);
        for (const b of steps[i + 1].codes) {
          const key = JSON.stringify([a, b]);
          links.set(key, (links.get(key) ?? 0) + 1);
        }
      }
    });
  }
  return {
    from,
    links: [...links].map(([key, patients]) => {
      const [a, b] = JSON.parse(key);
      return { from: a, to: b, patients, share: patients / from.get(a) };
    }).sort((x, y) => y.patients - x.patients || x.from.localeCompare(y.from) || x.to.localeCompare(y.to)),
  };
}

module.exports = { transitions };
