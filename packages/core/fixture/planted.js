// A seeded synthetic cohort with known answers, to score methods against (row P26.1, ND-26). Invented codes,
// not clinical content (ND-6). The same seed and size always give the same bundle.
const { random } = require('../ml/random.js');

const SYSTEM = 'urn:viberounds:planted';

// What a method should and should not find.
const TRUTH = {
  order: ['A', 'B'], // B often follows A by 10 to 90 days
  together: ['C', 'D'], // often both, on unrelated days: a link with no order
  none: ['E', 'F'], // independent
  confounded: ['G', 'H'], // both far more common after 65; no link within an age group
};

const day = (n) => new Date(Date.UTC(2020, 0, 1 + n)).toISOString().slice(0, 10);

function plantedBundle(patients = 1000, seed = 1) {
  const next = random(seed);
  const chance = (p) => next() < p;
  const within = (n) => Math.floor(next() * n);
  const entry = [];
  for (let i = 0; i < patients; i += 1) {
    const id = `PLANT-${String(i + 1).padStart(5, '0')}`;
    const old = chance(0.4);
    const born = old ? 1930 + within(25) : 1960 + within(40);
    entry.push({ resourceType: 'Patient', id, gender: chance(0.5) ? 'female' : 'male', birthDate: `${born}-06-15` });
    const add = (code, at) => entry.push({
      resourceType: 'Condition', id: `${id}-${code}`, subject: { reference: `Patient/${id}` },
      code: { coding: [{ system: SYSTEM, code, display: `Planted ${code}` }] }, onsetDateTime: day(at),
    });
    const a = chance(0.4);
    const first = within(700);
    if (a) add('A', first);
    if (a && chance(0.6)) add('B', first + 10 + within(81));
    else if (chance(0.15)) add('B', within(800));
    const c = chance(0.3);
    if (c) add('C', within(800));
    if (chance(c ? 0.6 : 0.1)) add('D', within(800));
    for (const code of ['E', 'F']) if (chance(0.3)) add(code, within(800));
    for (const code of ['G', 'H']) if (chance(old ? 0.6 : 0.1)) add(code, within(800));
  }
  return { resourceType: 'Bundle', entry: entry.map((resource) => ({ resource })) };
}

module.exports = { plantedBundle, TRUTH, SYSTEM };
