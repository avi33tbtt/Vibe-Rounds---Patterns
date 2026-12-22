// Patients by elements for one similar group (row P13.17).
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;

export function Heatmap({ result: { batch, patients: size, heatmap: { elements, patients } } }) {
  if (!elements.length) return <p>No element can be shown without giving away a count under 5.</p>;
  return (
    <>
      <h3>Patients by elements</h3>
      {size > patients.length && <p>The first {patients.length} of {size} patients are shown.</p>}
      <div className="scroll"><table className="heat">
        <thead><tr>
          <th>Patient</th>{elements.map((e, i) => <th key={key(e)} title={name(e)}>{i + 1}</th>)}
        </tr></thead>
        <tbody>{patients.map((p) => (
          <tr key={p.id}>
            <th scope="row"><a href={`#/${batch}/patients/${encodeURIComponent(p.id)}`}>{p.id}</a></th>
            {elements.map((e, i) => (p.has.includes(i)
              ? <td key={key(e)} className="on" title={`${p.id}: ${name(e)}`} aria-label={`${name(e)} recorded`}>■</td>
              : <td key={key(e)} aria-label={`No record of ${name(e)}`} />))}
          </tr>
        ))}</tbody>
      </table></div>
      <ol>{elements.map((e) => <li key={key(e)}>{name(e)}</li>)}</ol>
      <p className="quiet">Rows with the same pattern stand together. An empty square is no record, not a negative.</p>
    </>
  );
}
