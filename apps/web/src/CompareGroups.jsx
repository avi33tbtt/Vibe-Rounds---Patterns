import { useEffect, useState } from 'react';
import { call } from './api.js';
import { codeText } from './words.js';

const percent = (x) => `${(x * 100).toFixed(1)}%`;
const value = (x, show = String) => (x === null ? 'hidden' : show(x));
const name = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;

// The groups as columns. A hidden group stays hidden in every row (ND-2).
export function GroupTable({ result }) {
  const { by, groups, limits } = result;
  const title = (g) => {
    if (by === 'element') return g.name === 'with' ? 'With the element' : 'Without the element';
    return by === 'sex' ? `Sex: ${g.name}` : `Age: ${g.name}`;
  };
  const rows = [
    ['Patients with step 1', (g) => value(g.patients)],
    ['Completed every step', (g) => value(g.completed)],
    ['Share completed', (g) => value(g.share, percent)],
    ['95% interval', (g) => value(g.interval, (i) => `${percent(i.low)} to ${percent(i.high)}`)],
  ];
  return (
    <>
      {groups.length ? (
        <div className="scroll"><table>
          <thead><tr><th />{groups.map((g) => <th key={g.name} className="num">{title(g)}</th>)}</tr></thead>
          <tbody>{rows.map(([label, cell]) => (
            <tr key={label}><th>{label}</th>{groups.map((g) => <td key={g.name} className="num">{cell(g)}</td>)}</tr>
          ))}</tbody>
        </table></div>
      ) : <p>No patient has step 1.</p>}
      <ul className="quiet">{limits?.map((limit) => <li key={limit}>{limit}</li>)}</ul>
    </>
  );
}

// Compares groups for the steps now in the form. stamp changes with every edit of the steps, so an older answer
// is never shown beside newer steps. Field names start "compare-" so that choosing here is not such an edit.
export default function CompareGroups({ batch, stamp, read, elements }) {
  const [by, setBy] = useState('sex');
  const [element, setElement] = useState('');
  const [asked, setAsked] = useState({});
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const current = asked.stamp === stamp;
  const over = error || ['done', 'failed', 'cancelled'].includes(job?.state);
  const running = current && !over;
  const choices = elements.filter((e) => e.code);
  const start = () => {
    const chosen = choices.find((e) => `${e.system}|${e.code}` === element) ?? choices[0];
    setAsked({ stamp });
    setJob(undefined);
    setError('');
    call('/api/pattern-groups', {
      definition: read(), batch, by, ...(by === 'element' && { element: { system: chosen.system, code: chosen.code } }),
    }).then((r) => setAsked({ stamp, id: r.job }), (failure) => setError(failure.message));
  };
  useEffect(() => {
    if (!running || !asked.id) return undefined;
    let live = true;
    const timer = window.setTimeout(() => call(`/api/jobs/${asked.id}`).then(
      (next) => live && setJob(next), (failure) => live && setError(failure.message)), 1000);
    return () => { live = false; window.clearTimeout(timer); };
  }, [asked, job, running]);

  return (
    <section>
      <label>Compare groups by
        <select name="compare-by" value={by} onChange={(e) => setBy(e.target.value)}>
          <option value="sex">Sex</option>
          <option value="age">Age band</option>
          <option value="element">With or without an element</option>
        </select>
      </label>
      {by === 'element' && (
        <label>Element to compare
          <select name="compare-element" value={element} onChange={(e) => setElement(e.target.value)}>
            {choices.map((e) => <option key={`${e.system}|${e.code}`} value={`${e.system}|${e.code}`}>{name(e)}</option>)}
          </select>
        </label>
      )}
      <button type="button" onClick={start} disabled={running || (by === 'element' && !choices.length)}>Compare groups</button>
      {running && <p role="status">Comparing{job?.total ? `: part ${job.progress} of ${job.total}` : ''}…</p>}
      {current && error && <p className="warn" role="alert">{error}</p>}
      {current && (job?.state === 'failed' || job?.state === 'cancelled')
        && <p className="warn" role="alert">No comparison was made. Try again.</p>}
      {current && job?.state === 'done' && <GroupTable result={job.result} />}
    </section>
  );
}
