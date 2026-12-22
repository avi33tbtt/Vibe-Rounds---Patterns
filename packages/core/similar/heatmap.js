// Patients by elements, so that sub-groups can be seen (plan section 15, row P13.17). Pure.
// One row per patient is patient data for the owner's own session only (ND-36), never a population figure.
const { keyOf } = require('./match.js');

const COLUMNS = 20; // a demo value (ND-6)

// members: the patients listed, each { id, found, treatments }. elements: the columns, already safe to name
// (ND-2). Rows with the same pattern stand together, so the order follows the first columns.
function heatmapOf(members, elements) {
  const columns = elements.slice(0, COLUMNS);
  const rows = members.map(({ id, found, treatments }) => {
    const mine = new Set([...found, ...treatments].filter((r) => r.group).map(keyOf));
    return { id, has: columns.flatMap((e, i) => (mine.has(keyOf(e)) ? [i] : [])) };
  });
  const pattern = ({ has }) => columns.map((_, i) => (has.includes(i) ? 1 : 0)).join('');
  rows.sort((a, b) => pattern(b).localeCompare(pattern(a)) || a.id.localeCompare(b.id));
  return { elements: columns, patients: rows };
}

module.exports = { heatmapOf, COLUMNS };
