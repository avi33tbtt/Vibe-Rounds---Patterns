// Whether the link holds in random halves of the patients, and how few patients carry it (ND-18).
const points = (x) => Math.round(100 * x);

export function StabilityView({ result: { result: r } }) {
  if (!r) return <p>Fewer than 40 patients on one side, or a group under 5, so nothing is shown.</p>;
  return (
    <>
      <p className="warn">Both elements at any time. Halves of the same data are not a replication, and a stable
        link can still be an artifact. Not cause.</p>
      <p>Difference in share with the second element, with and without the first: {points(r.difference)} points.</p>
      <p>Both halves pointed the same way as the whole in {r.held} of {r.splits} splits. Across all halves the
        difference ran from {points(r.low)} to {points(r.high)} points.</p>
      <p>{r.needed === null ? 'The share is not higher with the first element, so no count of carrying patients is given.'
        : `Leaving out ${r.needed === '<5' ? 'fewer than 5' : r.needed} of the ${r.both} patients with both would remove the difference.`}</p>
    </>
  );
}
