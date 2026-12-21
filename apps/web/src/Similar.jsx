// Patients like this one, inside the owner's batch (ND-19, ND-38).
import { Count } from './Explore.jsx';

export function SimilarList({ result: { batch, elements, compared, similar } }) {
  if (!elements) return <p>This patient has no named element, so there is nothing to compare.</p>;
  if (!similar.length) return <p>None of the {compared} other patients compared shares a named element.</p>;
  return (
    <>
      <p className="warn">Overlap of element codes only, not timing, values or outcomes. It does not say these
        patients will do the same.</p>
      <div className="scroll">
        <table>
          <caption>Closest {similar.length} of {compared} other patients; this patient has {elements} elements</caption>
          <thead><tr><th>Patient</th><th>Overlap</th><th>Shared</th><th>Only theirs</th><th>Only this patient</th></tr></thead>
          <tbody>
            {similar.map((s) => (
              <tr key={s.patient}>
                <td><a href={`#/${batch}/patients/${encodeURIComponent(s.patient)}`}>{s.patient}</a></td>
                <td>{Math.round(100 * s.overlap)}%</td><td>{s.shared.join(', ')}</td>
                <td>{s.onlyTheirs}</td><td>{s.onlyMine}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Similar({ batch, patient }) {
  return <Count batch={batch} element={{}} kind={`patients/${encodeURIComponent(patient)}/similar`}
    label="Find similar patients" Result={SimilarList} />;
}
