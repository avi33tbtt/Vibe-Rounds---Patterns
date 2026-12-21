import { Load } from './Load.jsx';

const COLUMNS = [['all', 'All records'], ['missingDate', 'No date'], ['missingCode', 'No code'],
  ['missingName', 'Code with no name'], ['unknownSystem', 'Unknown code system']];

// A hidden cell has no record count, only "<5" patients.
const cell = ({ records }) => (records === null ? 'Hidden (<5 patients)' : records);

export function QualityTable({ types }) {
  if (!types.length) return <p>No records to check in this batch.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>Record type</th>{COLUMNS.map(([id, label]) => <th key={id} className="num">{label}</th>)}
      </tr></thead>
      <tbody>{types.map((t) => (
        <tr key={t.resourceType}>
          <td>{t.resourceType}</td>{COLUMNS.map(([id]) => <td key={id} className="num">{cell(t[id])}</td>)}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export default function Quality({ batch }) {
  return (
    <>
      <p className="quiet">Numbers are records. A gap in the data is not a finding about a patient, and it can look like
        a pattern. Encounters and allergies are not checked yet. The list of known code systems is a demo list.</p>
      <Load path={`/api/batches/${batch}/quality`}>{({ types }) => <QualityTable types={types} />}</Load>
    </>
  );
}
