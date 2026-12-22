import { RowActions } from './SimilarActions.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${Math.round(x * 100)}%`;

// The group beside the whole batch (row P13.6). The figures arrive masked (ND-2).
export function Comorbidities({ result: { comorbidities, perPatient, combinations } }) {
  return (
    <>
      <h3>Group beside batch</h3>
      {comorbidities.length ? (
        <div className="scroll"><table>
          <thead><tr>
            <th>Diagnosis or finding</th><th className="num">In group</th><th className="num">Group share</th>
            <th className="num">In batch</th><th className="num">Batch share</th>
          </tr></thead>
          <tbody>{comorbidities.map((c) => (
            <tr key={key(c)}>
              <td>{name(c)} <small>({c.group})</small>
                <RowActions chip={{ system: c.system, code: c.code, meaning: c.meaning }} /></td>
              <td className="num">{c.patients}</td><td className="num">{percent(c.share)}</td>
              <td className="num">{c.batchPatients}</td><td className="num">{percent(c.batchShare)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>Nothing can be listed without giving away a count under 5.</p>}
      <h3>How many each patient has</h3>
      <div className="scroll"><table>
        <thead><tr><th>Diagnoses and findings</th><th className="num">Patients</th></tr></thead>
        <tbody>{perPatient.map((b) => (
          <tr key={b.name}><td>{b.name}</td><td className="num">{b.patients ?? 'Hidden'}</td></tr>
        ))}</tbody>
      </table></div>
      <h3>Common combinations of diagnoses</h3>
      {combinations.length ? (
        <div className="scroll"><table>
          <thead><tr><th>Exactly these</th><th className="num">Patients</th><th className="num">Share of group</th></tr></thead>
          <tbody>{combinations.map((c) => (
            <tr key={c.elements.map(key).join()}>
              <td>{c.elements.length ? c.elements.map(name).join(' + ') : 'No other diagnosis recorded'}</td>
              <td className="num">{c.patients}</td><td className="num">{percent(c.share)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No combination can be shown without giving away a count under 5.</p>}
      <p className="quiet">
        Biggest gap first. Elements used to match are left out; a profile’s own elements are kept, to show what
        differs. A difference is not a cause, and a missing record is not a negative.
      </p>
    </>
  );
}
