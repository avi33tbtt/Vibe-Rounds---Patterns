// One patient's trajectory (plan section 20): what is documented, in date order. Unknown dates stay apart.
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const nameOf = (e) => e.meaning ?? codeText(e);

export function TrajectoryView({ trajectory: { events, undated } }) {
  return (
    <>
      <p className="quiet">What the records say, oldest first. It is not the whole history, and order is not cause.
        A result flag is listed when it differs from the last flag of that test.</p>
      {events.length ? (
        <div className="scroll"><table>
          <caption>{count(events.length, 'documented changes')}</caption>
          <thead><tr><th>Date</th><th>Change</th><th>Element</th><th>Kind of date</th></tr></thead>
          <tbody>{events.map((e, i) => (
            <tr key={i}>
              <td>{e.day}</td>
              <td>{e.what}{e.flag && `: ${e.flag} (${e.source})`}</td>
              <td>{nameOf(e)}</td><td>{e.timeKind}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No documented change has a full date.</p>}
      {undated.length > 0 && (
        <>
          <h3>Date unknown</h3>
          <p className="quiet">These have no full date, so their place in the order is not known.</p>
          <ul>{undated.map((u) => (
            <li key={`${u.system}|${u.code}`}>{nameOf(u)}: {count(u.points, 'data points')}</li>
          ))}</ul>
        </>
      )}
    </>
  );
}

export default function Trajectory({ batch, patient }) {
  return (
    <>
      <h2>Trajectory</h2>
      <Load path={`/api/batches/${batch}/patients/${encodeURIComponent(patient)}/trajectory`}>
        {(trajectory) => <TrajectoryView trajectory={trajectory} />}
      </Load>
    </>
  );
}
