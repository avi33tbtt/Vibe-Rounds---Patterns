// Round at display, exact in storage (R6). Never store or compare the returned text.
function formatNumber(value, maxDecimals = 2) {
  if (!Number.isFinite(value)) throw new Error('Not a number');
  const rounded = Number(value.toFixed(maxDecimals));
  // A small value must not be shown as zero.
  if (rounded === 0 && value !== 0) return String(Number(value.toPrecision(2)));
  return String(rounded);
}

module.exports = { formatNumber };
