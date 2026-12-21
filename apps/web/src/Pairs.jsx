import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const first = (e) => (e.start ? `${e.timeKind} ${e.start.slice(0, 10)}` : 'no date');
const key = (e) => `${e.system}|${e.code}`;

export function PairView({ linked, background, notLinked }) {
  return (
    <>
      <h2>Followed by</h2>
      <p className="quiet">Order of dates only. It does not show that one caused the other.</p>
      {linked.length ? (
        <div className="scroll"><table>
          <thead><tr><th>Diagnosis</th><th>Treatment first seen later</th><th className="num">Days after</th></tr></thead>
          <tbody>{linked.map(({ diagnosis, treatment, days }) => (
            <tr key={`${key(diagnosis)} ${key(treatment)}`}>
              <td>{name(diagnosis)}<br /><small>{first(diagnosis)}</small></td>
              <td>{name(treatment)}<br /><small>{first(treatment)}</small></td>
              <td className="num">{days ?? 'Not known'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No treatment is first seen after a diagnosis. Items without a loaded name are not paired.</p>}
      <h2>Started before a diagnosis</h2>
      {background.length
        ? <ul>{background.map((t) => <li key={key(t)}>{name(t)}, {first(t)}</li>)}</ul>
        : <p>None.</p>}
      {notLinked.length > 0 && (
        <details>
          <summary>Why {count(notLinked.length, 'pairs')} are not listed</summary>
          <ul>{notLinked.map(({ diagnosis, treatment, reason }) => (
            <li key={`${key(diagnosis)} ${key(treatment)}`}>{name(diagnosis)} and {name(treatment)}: {reason}</li>
          ))}</ul>
        </details>
      )}
    </>
  );
}

export default function Pairs({ batch, patient }) {
  const path = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/treatment-pairs`;
  return <Load path={path}>{(pairs) => <PairView {...pairs} />}</Load>;
}
