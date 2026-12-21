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

const FOLLOW_UP = [['unknown', 'Unknown (no day-level date)'], ['oneDay', 'One day only'],
  ['underYear', 'Under 1 year'], ['yearOrMore', '1 year or more']];
const DENSITY = [['under10', '1 to 9 records'], ['under100', '10 to 99'], ['more', '100 or more']];

// One row of patient counts per group; a group with a small band has no numbers at all.
function Bands({ first, columns, rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>{first}</th>{columns.map(([id, label]) => <th key={id} className="num">{label}</th>)}
      </tr></thead>
      <tbody>{rows.map(({ group, bands }) => (
        <tr key={group}>
          <td>{group}</td>{columns.map(([id]) => <td key={id} className="num">{bands ? bands[id] : 'Hidden'}</td>)}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export function Reach({ followUp, density, coverage }) {
  if (!followUp.length && !coverage.length) return <p>No records to measure in this batch.</p>;
  return (
    <>
      <h2>Follow-up available (patients)</h2>
      <Bands first="Time kind" columns={FOLLOW_UP} rows={followUp} />
      <h2>Records per patient (patients)</h2>
      <Bands first="Records" columns={DENSITY} rows={[{ group: 'All checked types', bands: density }]} />
      <h2>Coverage by year</h2>
      {coverage.map(({ timeKind, years }) => (
        <p key={timeKind}>{timeKind}: {years
          ? years.map((y) => `${y.year}: ${y.records} records, ${y.patients} patients`).join('; ')
          : 'Hidden (a year has <5 patients)'}</p>
      ))}
    </>
  );
}

export default function Quality({ batch }) {
  return (
    <>
      <p className="quiet">Numbers are records. A gap in the data is not a finding about a patient, and it can look like
        a pattern. Encounters and allergies are not checked yet. The list of known code systems is a demo list.</p>
      <Load path={`/api/batches/${batch}/quality`}>{({ types, labUnits, ...reach }) => (
        <>
          <QualityTable types={types} />
          <h2>How exact the dates are</h2>
          <PrecisionTable types={types} />
          <h2>Lab units</h2>
          <LabUnits labUnits={labUnits} />
          <Reach {...reach} />
        </>
      )}</Load>
    </>
  );
}
