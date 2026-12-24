// Groups of patients with alike records (row P29.5b): a heatmap of codes, size bars and stability. A hidden share
// is never drawn.
import { useState } from 'react';
import { MethodRun } from './method-job.jsx';

const shade = (x) => ({ background: `rgba(59, 130, 246, ${(x * 0.45).toFixed(2)})`, printColorAdjust: 'exact' });

export function Groups({ result: { used, groups, codes, hiddenGroups, sampled } }) {
  if (!groups.length) return <p>No group of 5 patients or more can be shown.</p>;
  const most = Math.max(...groups.map((g) => g.patients));
  return (
    <>
      <p>{used === null ? 'The number of patients is hidden.' : `${used} patients used.`}
        {sampled && ' A sample of a large batch was grouped.'}
        {hiddenGroups > 0 && ` ${hiddenGroups} small groups are hidden.`}</p>
      <figure className="chart">
        <figcaption>Patients in each group</figcaption>
        {groups.map((g, i) => (
          <div className="bar-row" key={i}>
            <span>Group {i + 1}{g.stable ? '' : ' (unstable)'}</span>
            <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
              <rect width={(100 * g.patients) / most} height="8" rx="1" />
            </svg>
            <strong>{g.patients}</strong>
          </div>
        ))}
      </figure>
      <h3>Share of each group with a record</h3>
      <div className="scroll">
        <table>
          <thead><tr><th>Record</th>{groups.map((g, i) => <th key={i} className="num">Group {i + 1}</th>)}</tr></thead>
          <tbody>
            {codes.map((code, at) => (
              <tr key={code.key}>
                <td>{code.name}</td>
                {groups.map((g, i) => (g.shares[at] === null
                  ? <td key={i} className="num">hidden</td>
                  : <td key={i} className="num" style={shade(g.shares[at])}>{Math.round(100 * g.shares[at])}%</td>))}
              </tr>
            ))}
            <tr><th>Comes back on other halves</th>{groups.map((g, i) => (
              <td key={i} className={g.stable ? 'num' : 'num warn'}>{g.stable ? 'Stable' : 'Unstable'} ({g.score.toFixed(2)})</td>
            ))}</tr>
          </tbody>
        </table>
      </div>
      <p className="quiet">A group has no clinical name. An unstable group is not a profile: it changed when the
        patients were split.</p>
    </>
  );
}

export function PatientGroups({ batch }) {
  const [form, setForm] = useState({ timeKind: 'onset', way: 'clusters', groups: 4 });
  return (
    <section>
      <h2>Patient groups</h2>
      <p className="quiet">Patients with alike sets of records, using records with an onset date.</p>
      <p className="filters">
        <label>Way{' '}<select value={form.way} onChange={(e) => setForm({ ...form, way: e.target.value })}>
          <option value="clusters">Clusters</option><option value="topics">Topics</option>
        </select></label>
        <label>Groups{' '}<input type="number" min="2" max="8" value={form.groups}
          onChange={(e) => setForm({ ...form, groups: Number(e.target.value) })} /></label>
      </p>
      <MethodRun key={JSON.stringify(form)} batch={batch} method="groups" label="Find groups" settings={() => form} View={Groups} />
    </section>
  );
}
