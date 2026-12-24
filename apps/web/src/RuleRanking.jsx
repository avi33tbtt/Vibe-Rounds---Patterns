// Records that turn up together, ranked by lift (row P29.2b). Base rate stays beside every share.
import { useState } from 'react';
import { MethodRun } from './method-job.jsx';

const percent = (x) => (x === null ? 'hidden' : `${Math.round(100 * x)}%`);
const text = (r) => `${r.when.map((w) => w.name).join(' + ')} → ${r.then.name}`;

function Rules({ result: { rules, used } }) {
  const ranked = rules.filter((r) => r.lift !== null);
  const most = Math.max(1, ...ranked.map((r) => r.lift));
  if (!rules.length) return <p>No rule reaches that many patients among the {used} used.</p>;
  return (
    <>
      <figure className="chart">
        <figcaption>Lift: how many times more common than in all patients (1 means no more)</figcaption>
        {ranked.slice(0, 12).map((r) => (
          <div className="bar-row" key={text(r)}>
            <span>{text(r)}</span>
            <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
              <rect width={(100 * r.lift) / most} height="8" rx="1" />
              <line className="base" x1={100 / most} x2={100 / most} y1="0" y2="8" style={{ stroke: 'var(--warn)' }} />
            </svg>
            <strong>{r.lift.toFixed(2)}</strong>
          </div>
        ))}
      </figure>
      <div className="scroll">
        <table>
          <thead><tr><th>Those with these also have</th><th>Patients</th><th>Share of those with the first</th><th>Share of all</th><th>Lift</th></tr></thead>
          <tbody>{rules.slice(0, 30).map((r) => (
            <tr key={text(r)}><td>{text(r)}</td><td className="num">{r.patients}</td><td className="num">{percent(r.confidence)}</td>
              <td className="num">{percent(r.base)}</td><td className="num">{r.lift === null ? 'hidden' : r.lift.toFixed(2)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

export function RuleRanking({ batch }) {
  const [least, setLeast] = useState(10);
  return (
    <section>
      <h2>Records found together, ranked by lift</h2>
      <p className="quiet">Uses records with an onset date, across the whole batch. Together is not order or cause; many
        rules are tried, so a high one can be chance.</p>
      <p><label>Least patients{' '}<input type="number" min="5" value={least} onChange={(e) => setLeast(Number(e.target.value))} /></label></p>
      <MethodRun key={least} batch={batch} method="rules" label="Rank links" settings={() => ({ timeKind: 'onset', least })} View={Rules} />
    </section>
  );
}
