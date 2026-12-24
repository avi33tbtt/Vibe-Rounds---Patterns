// Whether the link holds in random halves of the patients, and how few patients carry it (ND-18).
import { shown } from './PopulationPairs.jsx';

const points = (x) => Math.round(100 * x);
// A marked result comes only from an asked-shown count (ND-57): it prints as hidden, and 1 to 4 are warned.
const num = (marked, value) => {
  if (!marked) return value;
  if (typeof value === 'number' && value > 0 && value < 5) return shown(true, value, 'Hidden');
  return <span className="revealed" data-masked="Hidden">{value}</span>;
};

export function StabilityView({ result: { open, result: r } }) {
  if (!r) {
    return <p>{open ? 'Fewer than 40 patients on one side, so nothing is shown.'
      : 'Fewer than 40 patients on one side, or a group under 5, so nothing is shown.'}</p>;
  }
  const { small } = r;
  return (
    <>
      <p className="warn">Both elements at any time. Halves of the same data are not a replication, and a stable
        link can still be an artifact. Not cause.</p>
      <p>Difference in share with the second element, with and without the first: {num(small, points(r.difference))} points.</p>
      <p>Both halves pointed the same way as the whole in {num(small, r.held)} of {r.splits} splits. Across all halves the
        difference ran from {num(small, points(r.low))} to {num(small, points(r.high))} points.</p>
      <p>{r.needed === null ? 'The share is not higher with the first element, so no count of carrying patients is given.'
        : <>Leaving out {r.needed === '<5' ? 'fewer than 5' : num(small, r.needed)} of the {num(small, r.both)} patients with both would
          remove the difference.</>}</p>
    </>
  );
}
