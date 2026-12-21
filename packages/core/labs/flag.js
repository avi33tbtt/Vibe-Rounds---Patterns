// Where a flag comes from (R7). There are no default ranges: none has been reviewed, so none is applied.
function flagOf(value, unit, { interpretation, referenceRange } = {}) {
  const code = interpretation?.[0]?.coding?.[0]?.code;
  if (code) return { source: 'result flag', flag: code };
  const { low, high } = referenceRange?.[0] ?? {};
  const bounds = [low, high].filter((b) => Number.isFinite(b?.value));
  if (!bounds.length) return { source: 'none', flag: null };
  // A range in another unit is not applied.
  if (!Number.isFinite(value) || bounds.some((b) => b.unit && b.unit !== unit)) return { source: 'stored range', flag: null };
  const flag = value < low?.value ? 'low' : value > high?.value ? 'high' : 'within range';
  return { source: 'stored range', flag };
}

module.exports = { flagOf };
