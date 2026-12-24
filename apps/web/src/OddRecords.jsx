// Unusual records as things to check (row P31.2b, ND-63).
import { Count } from './Explore.jsx';

function OddList({ result: { batch, compared, flagged, records } }) {
  if (!records.length) return <p>Nothing stands out among the {compared} patients compared.</p>;
  return (
    <>
      <p>{flagged} of {compared} patients to check{flagged > records.length && `; the first ${records.length} are listed`}.</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Patient</th><th>Why it is listed</th></tr></thead>
          <tbody>{records.map((r) => (
            <tr key={r.patient}>
              <td><a href={`#/${batch}/patients/${encodeURIComponent(r.patient)}`}>{r.patient}</a></td>
              <td>
                {r.pair && <div>{r.pair.join(' with ')}: {r.seen} patients have both, about {r.expected} expected.</div>}
                {r.apart && <div>Set of records unlike most others.</div>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

export function OddRecords({ batch }) {
  return (
    <section>
      <h2>Unusual records to check</h2>
      <p className="quiet">Unusual is not wrong. These are not errors, findings or advice, and they are not clinically
        reviewed.</p>
      <Count batch={batch} element={{}} kind="odd-records" label="Find unusual records" Result={OddList} />
    </section>
  );
}
