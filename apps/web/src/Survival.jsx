// Kaplan-Meier curves, one per time kind (ND-38). The line moves only where the server gave a point.
import { shown } from './PopulationPairs.jsx';

const KINDS = { onset: 'onset', recorded: 'date recorded' };
const percent = (x) => (x === null ? 'none' : `${Math.round(100 * x)}%`);

function Curve({ points }) {
  const last = points.at(-1).day || 1;
  let path = 'M0,0';
  for (const p of points) path += ` H${(300 * p.day) / last} V${100 * (1 - p.survival)}`;
  return (
    <svg viewBox="-2 -2 304 104" width="100%" role="img"
      aria-label={`Share still without the outcome, from 100% down, over ${last} days`}>
      <path d="M0,0 V100 H300" fill="none" stroke="currentColor" opacity="0.3" />
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

// Only an asked-shown result holds small groups (ND-57): every figure then prints as hidden, 1 to 4 warned.
const num = (open, value) => {
  if (!open) return value;
  if (typeof value === 'number' && value > 0 && value < 5) return shown(true, value, 'Hidden');
  return <span className="revealed" data-masked="Hidden">{value}</span>;
};

export function SurvivalView({ result: { curves, open } }) {
  if (!curves.length) return <p>No patient has the first element with a time kind, so nothing is shown.</p>;
  return (
    <>
      <p className="warn">Crude and unadjusted. Censored at the last record, so care or death elsewhere is not
        known. Not cause.</p>
      {curves.map(({ timeKind, patients, excluded, points }) => (
        <section key={timeKind}>
          <h3>By {KINDS[timeKind] ?? timeKind}</h3>
          {patients === null ? <p>Fewer than 20 patients can be followed, so no curve is shown.</p> : (
            <>
              <p>{patients} patients followed. Left out: {excluded
                ? <>{num(open, excluded.already)} with the outcome already or on the same day, {num(open, excluded.unknown)} with
                  dates that cannot be compared.</>
                : 'small groups, numbers hidden.'}</p>
              {!points.length ? <p>Too few outcomes to show a point without revealing a small group.</p> : (
                <>
                  {open ? <p className="quiet">The curve is left out while hidden values are shown.</p>
                    : <Curve points={points} />}
                  <div className="scroll">
                    <table>
                      <caption>Still without the outcome; counts are since the row above</caption>
                      <thead><tr><th>By day</th><th>Share</th><th>95% interval</th><th>Outcomes</th>
                        <th>Censored</th><th>Still followed</th></tr></thead>
                      <tbody>
                        {points.map((p) => (
                          <tr key={p.day}><td>{p.day}</td><td>{num(open, percent(p.survival))}</td>
                            <td>{num(open, p.low === null ? 'none' : `${percent(p.low)} to ${percent(p.high)}`)}</td>
                            <td>{num(open, p.events)}</td><td>{num(open, p.censored)}</td><td>{num(open, p.atRisk)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      ))}
    </>
  );
}
