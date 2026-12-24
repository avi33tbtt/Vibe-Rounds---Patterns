// "Is this code first recorded on or after the index day?" from the codes recorded before it (row P31.4a, ND-65).
// Trained and scored on different patients. The report is about the model: it holds no patient and no score.
const { byPatient, atIndex } = require('./split.js');
const { fitLogistic, predictLogistic } = require('./logistic.js');
const { score } = require('./scoring.js');

const MOST_FEATURES = 30; // demo values (ND-6)
const LEAST_WITH = 10;
const TRAIN_OUTCOMES = 20;
const TEST_OUTCOMES = 10;

const shown = (n) => (n > 0 && n < 5 ? '<5' : n);

// The day with half of all recorded steps before it.
function middleDay(timelines) {
  const days = [...timelines.values()].flatMap((steps) => steps.map((s) => s.day)).sort();
  return days[Math.floor(days.length / 2)] ?? null;
}

function predictionData(timelines, { target, index, seed = 1 }) {
  const { rows, leftOut } = atIndex(timelines, index, target);
  // With nothing recorded on or after the day, "not recorded later" would only mean no follow-up (ND-17).
  const followed = rows.filter((r) => r.lastDay >= index);
  const { test } = byPatient(followed.map((r) => r.patient), 0.3, seed);
  const held = new Set(test);
  const train = followed.filter((r) => !held.has(r.patient));
  const having = new Map();
  for (const r of train) for (const code of r.features) having.set(code, (having.get(code) ?? 0) + 1);
  const features = [...having].filter(([, n]) => n >= LEAST_WITH && train.length - n >= LEAST_WITH)
    .sort(([a, m], [b, n]) => n - m || a.localeCompare(b)).slice(0, MOST_FEATURES).map(([code]) => code);
  const vector = (r) => ({ x: features.map((f) => (r.features.includes(f) ? 1 : 0)), y: r.outcome });
  return {
    features,
    train: train.map(vector),
    test: followed.filter((r) => held.has(r.patient)).map(vector),
    leftOut: { ...leftOut, noFollowUp: rows.length - followed.length },
  };
}

function predictionReport(timelines, { target, index = middleDay(timelines), seed = 1 }) {
  const { features, train, test, leftOut } = predictionData(timelines, { target, index, seed });
  const left = Object.fromEntries(Object.entries(leftOut).map(([k, n]) => [k, shown(n)]));
  const outcomes = (rows) => rows.filter((r) => r.y).length;
  const trained = outcomes(train);
  if (!features.length || trained < TRAIN_OUTCOMES || train.length - trained < TRAIN_OUTCOMES
    || outcomes(test) < TEST_OUTCOMES || test.length - outcomes(test) < TEST_OUTCOMES) {
    return { index, leftOut: left, refused: 'Too few patients, outcomes or earlier records to train and test a model.' };
  }
  const model = fitLogistic(train);
  return {
    index, leftOut: left, features: features.length, trainPatients: train.length,
    // The baseline: give everyone the share seen in training.
    baseRate: trained / train.length,
    logistic: score(test.map((r) => ({ p: predictLogistic(model, r.x), y: r.y }))),
  };
}

module.exports = { predictionReport, predictionData };
