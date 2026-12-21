import { codeText } from './words.js';

const flagText = ({ source, flag }) => (source === 'none' ? 'no range or flag in the source'
  : `${flag ?? 'not applied (no number or another unit)'} (${source})`);

export function LabDetailView({ result: { element, units, sameName } }) {
  if (!units.length) return <p>No numeric lab results are recorded for this element.</p>;
  return (
    <>
      <p className="quiet">Each unit is kept apart and nothing is converted. Flags are only those the source gave.
        Low and high are the 5th and 95th percentile of records, not a normal range.</p>
      {units.length > 1 && <p className="warn">Recorded in more than one unit. Do not compare across them.</p>}
      <div className="scroll"><table>
        <thead><tr>
          <th>Unit</th><th className="num">Patients</th><th className="num">Records</th>
          <th className="num">5th percentile</th><th className="num">Median</th><th className="num">95th percentile</th>
          <th>Source flags (records)</th>
        </tr></thead>
        <tbody>{units.map((u) => (
          <tr key={u.unit ?? ''}>
            <td>{u.unit ?? 'No unit'}</td><td className="num">{u.patients}</td>
            {[u.records, u.spread?.low, u.spread?.median, u.spread?.high].map((x, i) => (
              <td key={i} className="num">{x ?? 'Hidden'}</td>
            ))}
            <td>{u.flags ? u.flags.map((f) => `${flagText(f)}: ${f.records}`).join('; ') : 'Hidden'}</td>
          </tr>
        ))}</tbody>
      </table></div>
      {sameName.length > 0 && (
        <p className="warn">Other codes with the same name, not included here: {sameName
          .map((e) => `${codeText(e)} (${e.patients} patients)`).join(', ')}.</p>
      )}
      <p className="quiet">{element.meaning}: {codeText(element)}</p>
    </>
  );
}
