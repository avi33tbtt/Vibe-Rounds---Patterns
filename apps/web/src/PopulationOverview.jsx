const round = (x) => Math.round(x * 10) / 10;
const middle = (s) => `median ${s.median} (middle half ${s.q1} to ${s.q3}), average ${round(s.average)}`;
const date = (x) => (x ? x.slice(0, 10) : 'unknown');

function Split({ title, rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th><th className="num">Patients</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.name}><td>{r.name}</td><td className="num">{r.patients ?? 'hidden'}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

// Totals, dates, age and sex of everyone in the batch. Small groups stay hidden (ND-2).
export function OverviewView({ result }) {
  if (result.patients === '<5') return <p>Fewer than 5 patients, so nothing is shown.</p>;
  const { patients, records, first, last, recordsPerPatient, age, ageKnown, sex } = result;
  return (
    <>
      <ul>
        <li>Patients: {patients}</li>
        <li>Records: {records}</li>
        <li>Records dated from {date(first)} to {date(last)}</li>
        <li>Records per patient: {middle(recordsPerPatient)}</li>
        <li>Age in years: {age ? middle(age) : 'hidden or unknown'}
          {age?.range && `. Range ${age.range[0]} to ${age.range[1]}, setting aside the 4 youngest and 4 oldest`}</li>
      </ul>
      <Split title="Sex" rows={sex} />
      <Split title="Age" rows={ageKnown} />
      <p className="quiet">
        Age is at each patient’s latest record. Missing age or sex is counted as unknown. A year-only birth date
        counts from 1 January.
      </p>
    </>
  );
}
