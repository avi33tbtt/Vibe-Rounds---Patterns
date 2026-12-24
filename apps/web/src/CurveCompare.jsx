// Two time-to-record curves on one chart, with numbers at risk (row P28.2b). Steps only at points the server gave.
const percent = (x) => `${Math.round(100 * x)}%`;
const WIDTH = 560;
const HEIGHT = 220;

export function CurveCompare({ result: { names: [from, to, group], groups, test, already } }) {
  const labels = [`With ${group} by the start`, `Without ${group} by the start`];
  const last = Math.max(1, ...groups.flatMap((g) => g.points.map((p) => p.day)));
  const x = (day) => 50 + (WIDTH * day) / last;
  const y = (share) => 10 + HEIGHT * (1 - share);
  const path = (points) => points.reduce((d, p) => `${d} H${x(p.day)} V${y(p.survival)}`, `M${x(0)},${y(1)}`);
  return (
    <>
      <p className="warn">Crude and unadjusted: the groups may differ in age and much else. Censored at the last
        record. Not cause.</p>
      <p className="quiet">From first {from} to first {to}. Left out, {to} already recorded: {already}.</p>
      {!groups.some((g) => g.points.length) ? <p>Too few patients or outcomes to draw a curve without showing a small group.</p> : (
        <figure className="chart">
          <figcaption>Share still without {to}</figcaption>
          <p className="legend">{labels.map((label, i) => (
            <span key={label}><i className={`key series-${i}`} />{label} ({groups[i].patients ?? 'under 20, not drawn'})</span>
          ))}</p>
          <div className="scroll">
            <svg viewBox="0 0 630 265" className="curves" role="img" aria-label={`Two curves over ${last} days`}>
              {[0, 0.25, 0.5, 0.75, 1].map((share) => (
                <g key={share}><line className="base" x1={x(0)} x2={x(last)} y1={y(share)} y2={y(share)} />
                  <text x="44" y={y(share) + 4} textAnchor="end">{percent(share)}</text></g>
              ))}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => <text key={t} x={x(last * t)} y="248" textAnchor="middle">{Math.round(last * t)}</text>)}
              <text x={x(last / 2)} y="263" textAnchor="middle">Days</text>
              {groups.map((g, i) => (g.points.length ? <path key={labels[i]} className={`curve series-${i}`} d={path(g.points)} /> : null))}
            </svg>
          </div>
        </figure>
      )}
      <p>{test ? `Log-rank test: chi-square ${test.chiSquare.toFixed(2)}, p ${test.p < 0.001 ? 'below 0.001' : `= ${test.p.toFixed(3)}`}. One test; it does not allow for trying several.`
        : 'No test: a group is too small.'}</p>
      <div className="scroll">
        <table>
          <caption>Numbers at risk</caption>
          <thead><tr><th>Group</th><th>By day</th><th>Still without it</th><th>Still followed</th></tr></thead>
          <tbody>{groups.flatMap((g, i) => g.points.filter((_, j) => j % Math.ceil(g.points.length / 6) === 0).map((p) => (
            <tr key={`${i}.${p.day}`}><td>{labels[i]}</td><td className="num">{p.day}</td>
              <td className="num">{percent(p.survival)}</td><td className="num">{p.atRisk}</td></tr>
          )))}</tbody>
        </table>
      </div>
    </>
  );
}
