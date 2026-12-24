import { ElementName } from './element-links.jsx';
import { shown } from './PopulationPairs.jsx';

const round = (x) => Math.round(x * 10) / 10;
const flagged = (row, value = row.patients) => shown(row.small, value ?? 'hidden', 'hidden');
const middle = (s) => `median ${s.median} (middle half ${s.q1} to ${s.q3}), average ${round(s.average)}`;
const date = (x) => (x ? x.slice(0, 10) : 'unknown');

function Split({ title, rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th><th className="num">Patients</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.name}><td>{r.name}</td><td className="num">{flagged(r)}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

// A band nobody is in is left out of the result, so it counts 0.
const cell = (bands, name) => bands.find((b) => b.name === name) ?? { patients: 0 };

// Age by sex with a bar for each shown count, and the age at which conditions were first recorded.
function ByAge({ byAge: { bands, sexes, conditions } }) {
  const most = Math.max(1, ...sexes.flatMap((s) => s.bands.map((b) => b.patients ?? 0)));
  return (
    <>
      <h3>Age by sex</h3>
      <div className="scroll"><table>
        <thead><tr><th>Age</th>{sexes.map((s) => <th key={s.sex}>Patients: {s.sex}</th>)}</tr></thead>
        <tbody>{bands.map((band) => (
          <tr key={band}><td>{band}</td>{sexes.map((s) => {
            const row = cell(s.bands, band);
            const n = row.patients;
            return (
              <td key={s.sex}>{flagged(row)}{n > 0 && <> <meter className={row.small ? 'noprint' : undefined} min="0"
                max={most} value={n} aria-label={`${n} patients`} /></>}</td>
            );
          })}</tr>
        ))}</tbody>
      </table></div>
      <h3>Age at the first record of a condition</h3>
      {conditions.length ? (
        <div className="scroll"><table>
          <thead><tr>
            <th>Condition</th><th className="num">Patients</th>{bands.map((b) => <th key={b} className="num">{b}</th>)}
          </tr></thead>
          <tbody>{conditions.map((c) => (
            <tr key={`${c.system}|${c.code}`}>
              <td><ElementName element={c} /></td><td className="num">{flagged(c)}</td>
              {bands.map((b) => <td key={b} className="num">{flagged(cell(c.bands, b))}</td>)}
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No condition is recorded for 5 or more patients.</p>}
      <p className="quiet">
        First record in this batch, not when the condition began: the onset date, or the recorded date where no onset
        is written. An undated record puts the patient under unknown.
      </p>
    </>
  );
}

// Totals, dates, age and sex of everyone in the batch. Small groups stay hidden (ND-2).
export function OverviewView({ result }) {
  if (result.patients === '<5') return <p>Fewer than 5 patients, so nothing is shown.</p>;
  const { records, first, last, recordsPerPatient, age, ageKnown, sex, byAge } = result;
  return (
    <>
      <ul>
        <li>Patients: {flagged(result)}</li>
        <li>Records: {records}</li>
        <li>Records dated from {date(first)} to {date(last)}</li>
        <li>Records per patient: {recordsPerPatient ? middle(recordsPerPatient) : 'no spread for fewer than 5 patients'}</li>
        <li>Age in years: {age ? middle(age) : 'hidden or unknown'}
          {age?.range && `. Range ${age.range[0]} to ${age.range[1]}, setting aside the 4 youngest and 4 oldest`}</li>
      </ul>
      <Split title="Sex" rows={sex} />
      <Split title="Age" rows={ageKnown} />
      {byAge && <ByAge byAge={byAge} />}
      <p className="quiet">
        Age is at each patient’s latest record. Missing age or sex is counted as unknown. A year-only birth date
        counts from 1 January.
      </p>
    </>
  );
}
