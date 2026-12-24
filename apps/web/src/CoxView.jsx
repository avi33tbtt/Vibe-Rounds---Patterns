// Hazard ratios as a forest plot on a log scale, with the table beside it (row P28.4b).
const fixed = (x) => x.toFixed(2);

export function CoxView({ result: { from, to, refused, terms, patients, events } }) {
  if (refused) return <p>{refused}</p>;
  const span = Math.max(2, ...terms.flatMap((t) => [t.high, 1 / t.low]));
  const x = (ratio) => 300 + (240 * Math.log(ratio)) / Math.log(span);
  const height = 44 * terms.length + 30;
  return (
    <>
      <p className="warn">Exploratory. Adjusted only for the records chosen, not for age, sex or anything else. A ratio is
        an association, not cause.</p>
      <p className="quiet">From first {from} to first {to}: {patients} patients, {events} outcomes.</p>
      <figure className="chart">
        <figcaption>Hazard ratio with 95% interval (1 means no difference)</figcaption>
        <div className="scroll">
          <svg viewBox={`0 0 600 ${height}`} className="curves" role="img" aria-label="Forest plot of hazard ratios">
            <line className="base" x1={x(1)} x2={x(1)} y1="0" y2={height - 20} />
            {terms.map((t, i) => (
              <g key={t.name}>
                <text x="60" y={44 * i + 14}>{t.name}</text>
                <line className="series-0" x1={x(t.low)} x2={x(t.high)} y1={44 * i + 28} y2={44 * i + 28} strokeWidth="2" />
                <rect x={x(t.ratio) - 5} y={44 * i + 23} width="10" height="10" fill="var(--accent)" />
              </g>
            ))}
            {[1 / span, 1, span].map((r) => <text key={r} x={x(r)} y={height - 4} textAnchor="middle">{fixed(r)}</text>)}
          </svg>
        </div>
      </figure>
      <div className="scroll">
        <table>
          <thead><tr><th>Recorded by the start</th><th>Ratio</th><th>95% interval</th><th>Steady over time?</th></tr></thead>
          <tbody>{terms.map((t) => (
            <tr key={t.name}><td>{t.name}</td><td className="num">{fixed(t.ratio)}</td>
              <td className="num">{fixed(t.low)} to {fixed(t.high)}</td>
              <td>{t.proportionalP === null ? 'Not checked' : t.proportionalP < 0.05
                ? 'No: the ratio seems to change with time, so read it with care' : 'No change seen (a simple check)'}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
