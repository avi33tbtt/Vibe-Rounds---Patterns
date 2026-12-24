// Topic model (LDA) over patient code sets, by collapsed Gibbs sampling from a fixed seed (row P29.4a). A code
// counts once per patient. A topic is a list of codes seen together: it has no clinical name.
const { random } = require('./random.js');

const MOST_PATIENTS = 2000; // a guard on time

// sets: Map(patient -> codes). alpha and beta are the usual smoothing values, demo defaults (ND-6).
// Returns { topics: [{ top: [{ code, weight }] }], groups: [[patient]] by each one's main topic, sampled }.
function lda(sets, { topics = 5, sweeps = 200, seed = 1, alpha = 0.1, beta = 0.01, top = 8 } = {}) {
  const next = random(seed);
  let ids = [...sets.keys()].sort();
  const sampled = ids.length > MOST_PATIENTS;
  if (sampled) ids = ids.map((id) => [next(), id]).sort(([a], [b]) => a - b).slice(0, MOST_PATIENTS).map(([, id]) => id);
  const vocabulary = [...new Set(ids.flatMap((id) => [...sets.get(id)]))].sort();
  const number = new Map(vocabulary.map((code, i) => [code, i]));
  const docs = ids.map((id) => [...new Set(sets.get(id))].sort().map((code) => number.get(code)));

  const inDoc = docs.map(() => new Array(topics).fill(0));
  const ofCode = vocabulary.map(() => new Array(topics).fill(0));
  const total = new Array(topics).fill(0);
  const move = (d, w, k, by) => { inDoc[d][k] += by; ofCode[w][k] += by; total[k] += by; };
  const where = docs.map((words, d) => words.map((w) => {
    const k = Math.floor(next() * topics);
    move(d, w, k, 1);
    return k;
  }));

  const weight = new Array(topics);
  for (let sweep = 0; sweep < sweeps; sweep += 1) {
    docs.forEach((words, d) => words.forEach((w, i) => {
      move(d, w, where[d][i], -1);
      let sum = 0;
      for (let k = 0; k < topics; k += 1) {
        sum += (inDoc[d][k] + alpha) * (ofCode[w][k] + beta) / (total[k] + vocabulary.length * beta);
        weight[k] = sum;
      }
      const draw = next() * sum;
      let k = 0;
      while (k < topics - 1 && weight[k] <= draw) k += 1;
      where[d][i] = k;
      move(d, w, k, 1);
    }));
  }

  const found = [...Array(topics).keys()].map((k) => ({
    top: vocabulary.map((code, w) => ({ code, weight: (ofCode[w][k] + beta) / (total[k] + vocabulary.length * beta), used: ofCode[w][k] }))
      .filter((c) => c.used > 0)
      .sort((a, b) => b.weight - a.weight || a.code.localeCompare(b.code))
      .slice(0, top).map(({ code, weight: share }) => ({ code, weight: share })),
    patients: [],
  }));
  // A patient with no codes belongs to no topic.
  docs.forEach((words, d) => { if (words.length) found[inDoc[d].indexOf(Math.max(...inDoc[d]))].patients.push(ids[d]); });
  const kept = found.filter((t) => t.patients.length).sort((a, b) => b.patients.length - a.patients.length);
  return { topics: kept.map(({ top: codes }) => ({ top: codes })), groups: kept.map((t) => t.patients), sampled };
}

module.exports = { lda };
