import { Fragment } from 'react';
import { ElementName } from './element-links.jsx';
import { shown } from './PopulationPairs.jsx';

// How many conditions each patient has, and the commonest whole sets of them. Hidden counts stay hidden (ND-2).
export function BurdenView({ result }) {
  const { perPatient, combinations } = result;
  if (!perPatient) return <p>Fewer than 5 patients, so nothing is shown.</p>;
  const most = Math.max(1, ...perPatient.map((r) => r.patients ?? 0));
  return (
    <>
      <h3>Conditions per patient</h3>
      <div className="scroll"><table>
        <thead><tr><th>Different conditions</th><th className="num">Patients</th><th /></tr></thead>
        <tbody>{perPatient.map((r) => (
          <tr key={r.name}>
            <td>{r.name}</td><td className="num">{shown(r.small, r.patients ?? 'hidden', 'hidden')}</td>
            <td>{r.patients !== null && <meter className={r.small ? 'noprint' : undefined} min="0" max={most} value={r.patients} aria-label={`${r.patients} patients`} />}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <h3>Commonest combinations</h3>
      {combinations.length ? (
        <div className="scroll"><table>
          <thead><tr><th>Exactly these conditions</th><th className="num">Patients</th></tr></thead>
          <tbody>{combinations.map((c, i) => (
            <tr key={i}><td>{c.elements.map((e, j) => <Fragment key={j}>{j > 0 && ' + '}<ElementName element={e} /></Fragment>)}</td><td className="num">{shown(c.small, c.patients, '<5')}</td></tr>
          ))}</tbody>
        </table></div>
      ) : <p>No combination of 2 or more conditions can be listed.</p>}
      <p className="quiet">
        Conditions are clinical conditions recorded at any time, not only ones still active. A patient is in one
        combination only, the whole set recorded. None recorded does not mean the patient has no condition.
      </p>
    </>
  );
}
