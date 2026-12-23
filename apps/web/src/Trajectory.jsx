// One patient's trajectory (plan section 20): what is documented, in date order. Unknown dates stay apart.
import { useState } from 'react';
import { Load } from './Load.jsx';
import { codeText, count, stepText, windowText } from './words.js';

const nameOf = (e) => e.meaning ?? codeText(e);

export function TrajectoryView({ trajectory: { events, undated } }) {
  return (
    <>
      <p className="quiet">What the records say, oldest first. It is not the whole history, and order is not cause.
        A result flag is listed when it differs from the last flag of that test.</p>
      {events.length ? (
        <div className="scroll"><table>
          <caption>{count(events.length, 'documented changes')}</caption>
          <thead><tr><th>Date</th><th>Change</th><th>Element</th><th>Kind of date</th></tr></thead>
          <tbody>{events.map((e, i) => (
            <tr key={i}>
              <td>{e.day}</td>
              <td>{e.what}{e.flag && `: ${e.flag} (${e.source})`}</td>
              <td>{nameOf(e)}</td><td>{e.timeKind}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No documented change has a full date.</p>}
      {undated.length > 0 && (
        <>
          <h3>Date unknown</h3>
          <p className="quiet">These have no full date, so their place in the order is not known.</p>
          <ul>{undated.map((u) => (
            <li key={`${u.system}|${u.code}`}>{nameOf(u)}: {count(u.points, 'data points')}</li>
          ))}</ul>
        </>
      )}
    </>
  );
}

// The patient beside one saved pattern, step by step (row P19.12b).
function Steps({ base, definition, pattern }) {
  return (
    <Load key={`${pattern.id} ${pattern.version}`} path={`${base}/patterns/${pattern.id}/versions/${pattern.version}`}>
      {({ outcome, steps }) => (
        <>
          <p>Result by the pattern’s rule: {outcome ?? 'not in this pattern, as its first step is not recorded'}.
            Window in days: {windowText(definition)}.</p>
          <div className="scroll"><table>
            <thead><tr><th>Step</th><th>In the records</th><th>Date used</th></tr></thead>
            <tbody>{steps.map((s, i) => (
              <tr key={i}>
                <td>{s.absent && 'Must be absent: '}{stepText(s.step)}</td>
                <td>{s.status}{s.elsewhere && ' at this step (recorded at another time)'}</td>
                <td>{s.day?.slice(0, 10)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </>
      )}
    </Load>
  );
}

function Compare({ base }) {
  const [picked, setPicked] = useState('');
  return (
    <>
      <h3>Compare with a pattern</h3>
      <p className="quiet">“Not recorded” never means it did not happen. “Unknown” means the records cannot say.</p>
      <Load path="/api/patterns">{({ patterns }) => {
        if (!patterns.length) return <p>No saved pattern yet. Make one in the Patterns tab.</p>;
        const found = patterns.find((p) => `${p.id} ${p.version}` === picked);
        return (
          <>
            <p><label>Pattern{' '}
              <select value={picked} onChange={(e) => setPicked(e.target.value)}>
                <option value="">Choose a pattern</option>
                {patterns.map((p) => (
                  <option key={`${p.id} ${p.version}`} value={`${p.id} ${p.version}`}>{p.name}, version {p.version}</option>
                ))}
              </select>
            </label></p>
            {found && <Steps base={base} definition={found.definition} pattern={found} />}
          </>
        );
      }}</Load>
    </>
  );
}

export default function Trajectory({ batch, patient }) {
  const base = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}`;
  return (
    <>
      <h2>Trajectory</h2>
      <Load path={`${base}/trajectory`}>
        {(trajectory) => <TrajectoryView trajectory={trajectory} />}
      </Load>
      <Compare base={base} />
    </>
  );
}
