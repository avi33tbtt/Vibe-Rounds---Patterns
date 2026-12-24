// Patients like this one, inside the owner's batch (ND-19, ND-38).
import { AlignedTracks } from './AlignedTracks.jsx';
import { Count } from './Explore.jsx';

// The same patients ranked with rare codes counting for more (row P30.1b). Each bar is split by shared code.
function Weighted({ batch, weighted }) {
  return (
    <figure className="chart">
      <figcaption>Weighted by how rare each shared record is (cosine of TF-IDF, 100% is identical)</figcaption>
      {weighted.map((w) => (
        <div className="bar-row" key={w.patient}>
          <a href={`#/${batch}/patients/${encodeURIComponent(w.patient)}`}>{w.patient}</a>
          <svg viewBox="0 0 100 8" preserveAspectRatio="none" role="img"
            aria-label={w.parts.map((p) => `${p.name} ${Math.round(100 * p.part)}%`).join(', ')}>
            {w.parts.map((p, i) => (
              <rect key={p.name + i} height="8" width={100 * p.part} opacity={1 - (i % 4) * 0.2}
                x={100 * w.parts.slice(0, i).reduce((n, q) => n + q.part, 0)} stroke="var(--card)" strokeWidth="0.3">
                <title>{p.name}: {Math.round(100 * p.part)}%</title>
              </rect>
            ))}
          </svg>
          <strong>{Math.round(100 * w.score)}%</strong>
          <small className="quiet" style={{ gridColumn: '1 / -1' }}>
            {w.parts.slice(0, 4).map((p) => `${p.name} ${Math.round(100 * p.part)}%`).join(' · ')}
            {w.parts.length > 4 && ` · ${w.parts.length - 4} more`}
          </small>
        </div>
      ))}
    </figure>
  );
}

export function SimilarList({ result: { batch, patient, elements, compared, similar, weighted } }) {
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
      {weighted && <Weighted batch={batch} weighted={weighted} />}
      {patient && <AlignedTracks batch={batch} patient={patient} others={similar.map((s) => s.patient)} />}
    </>
  );
}

export function Similar({ batch, patient }) {
  return <Count batch={batch} element={{}} kind={`patients/${encodeURIComponent(patient)}/similar`}
    label="Find similar patients" Result={SimilarList} />;
}
