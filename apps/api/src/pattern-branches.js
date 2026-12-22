// The paths patients took after one step of a chain (row P14.5). params: { definition, step, batch, patients }.
const { outcomeOf } = require('../../../packages/core/patterns/outcome.js');
const { pathAfter, startTree, addPath, maskTree, MOST_DEPTH } = require('../../../packages/core/patterns/branches.js');
const { patternEvidenceJob, readTimes, readRecords, stepsReached, PER_CHUNK } = require('./pattern-evidence.js');
const { readElements } = require('./elements.js');

const keyOf = (system, code) => JSON.stringify([system, code]);

// Only the masked tree and the names used in it leave the job (ND-2).
const patternBranchesJob = {
  total: patternEvidenceJob.total,
  chunk: async (index, p, soFar, db) => {
    // Lab and other measured results are left out: they come in large sets that would make every path its own.
    const state = soFar ?? {
      tree: startTree(),
      names: Object.fromEntries((await readElements(db, p.batch)).filter((e) => e.kind !== 'investigation')
        .map((e) => [keyOf(e.system, e.code), { system: e.system, code: e.code, meaning: e.meaning }])),
    };
    const slice = await readTimes(db, p.batch, p.definition, index * PER_CHUNK, PER_CHUNK);
    const records = await readRecords(db, p.batch, slice.map((x) => x.id));
    for (const patient of slice) {
      const reached = [];
      const found = outcomeOf(patient, p.definition, reached);
      // Who is at this step is decided as the funnel decides it, so the two counts agree.
      if (!found || stepsReached(patient, p.definition, found) < p.step) continue;
      const mine = Object.fromEntries(Object.entries(records.get(patient.id)).filter(([key]) => Object.hasOwn(state.names, key)));
      addPath(state.tree, pathAfter({ from: reached[p.step - 1], records: mine, lastSeen: patient.lastSeen }, p.definition));
    }
    return state;
  },
  result: ({ tree, names }, p) => {
    const named = (node) => ({
      ...node, branches: node.branches.map((b) => ({ ...named(b), elements: b.elements.map((key) => names[key]) })),
    });
    return {
      batch: p.batch, definition: p.definition, step: p.step, tree: named(maskTree(tree)),
      limits: [
        `Each level is the next later day with a record, within ${p.definition.windowDays} days of the one before; `
          + `at most ${MOST_DEPTH} levels. Elements on the same day are shown together.`,
        'Lab results and other measurements are left out of the paths.',
        'Paths under 5 patients are pooled as "not listed". Order in these records is not proof of cause.',
      ],
    };
  },
};

module.exports = { patternBranchesJob };
