// How often another element is recorded among the patients who have one element (row P12.18a). Pure.
const SMALL = 5;

const safe = (n) => n === 0 || n >= SMALL;

// patients: in the batch. chosen: those with the element. found: [{ system, code, patients, both }], where
// patients is everyone in the batch with that element and both is those who have the two. ND-2: an element is
// listed only when both, each one without the other, and neither are each 0 or 5 or more, and both is not 0.
// One that is left out is not said to be absent.
function goesWith(patients, chosen, found) {
  return found
    .filter(({ patients: all, both }) => both >= SMALL
      && [chosen - both, all - both, patients - chosen - all + both].every(safe))
    .map(({ system, code, patients: all, both }) => ({
      system, code, patients: both, share: both / chosen, baseRate: all / patients,
    }))
    .sort((x, y) => y.patients - x.patients || (`${x.system}|${x.code}` < `${y.system}|${y.code}` ? -1 : 1));
}

module.exports = { goesWith };
