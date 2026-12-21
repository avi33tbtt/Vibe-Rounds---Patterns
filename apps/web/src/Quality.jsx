import { Load } from './Load.jsx';
import { codeText } from './words.js';

const COLUMNS = [['all', 'All records'], ['missingDate', 'No date'], ['missingCode', 'No code'],
  ['missingName', 'Code with no name'], ['unknownSystem', 'Unknown code system'],
  ['duplicates', 'Exact repeats']];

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

const PRECISION = [['year', 'Year only'], ['month', 'Month'], ['day', 'Day'], ['time', 'Day and time']];

export function PrecisionTable({ types }) {
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>Record type</th>{PRECISION.map(([id, label]) => <th key={id} className="num">{label}</th>)}
      </tr></thead>
      <tbody>{types.map((t) => (
        <tr key={t.resourceType}>
          <td>{t.resourceType}</td>
          {PRECISION.map(([id]) => <td key={id} className="num">{t.precision ? t.precision[id].records : 'Hidden'}</td>)}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export function LabUnits({ labUnits: { missing, mixed } }) {
  return (
    <>
      <p>Numeric results with no unit: {cell(missing)}.</p>
      {!mixed.length ? <p>No lab code is recorded in more than one unit.</p> : (
        <ul>{mixed.map((m) => (
          <li key={`${m.system}|${m.code}`}>
            {m.meaning ?? codeText(m)}: {m.units.join(', ')} ({m.patients} patients)
          </li>
        ))}</ul>
      )}
    </>
  );
}

export default function Quality({ batch }) {
  return (
    <>
      <p className="quiet">Numbers are records. A gap in the data is not a finding about a patient, and it can look like
        a pattern. Encounters and allergies are not checked yet. The list of known code systems is a demo list.</p>
      <Load path={`/api/batches/${batch}/quality`}>{({ types, labUnits }) => (
        <>
          <QualityTable types={types} />
          <h2>How exact the dates are</h2>
          <PrecisionTable types={types} />
          <h2>Lab units</h2>
          <LabUnits labUnits={labUnits} />
        </>
      )}</Load>
    </>
  );
}
