// Groups under 5 patients are masked (ND-2). Records and data points go too, as they hint at the group.
const SMALL = 5;

function maskSmall(element) {
  if (element.patients >= SMALL) return element;
  return { ...element, patients: '<5', records: null, dataPoints: null };
}

module.exports = { maskSmall };
