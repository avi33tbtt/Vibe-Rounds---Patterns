import { useState } from 'react';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

// The source's own precision, without the time of day. Kinds of time stay labelled (ND-5).
const when = (dates) => dates.map((d) => {
  const [first, last] = [d.first.slice(0, 10), d.last.slice(0, 10)];
  return `${d.timeKind} ${first === last ? first : `first ${first}, latest ${last}`}`;
}).join('; ') || 'No date';

export function Groups({ groups, empty }) {
  if (!groups.length) return <p>{empty}</p>;
  return groups.map((group) => (
    <div key={group.class} className="scroll">
      <h3>{group.class}</h3>
      <table>
        <thead><tr><th>Element</th><th>Dates</th><th className="num">Data points</th></tr></thead>
        <tbody>{group.elements.map((e) => (
          <tr key={`${e.system}|${e.code}`}>
            <td>{e.meaning ?? <span className="warn">No name loaded</span>}<br /><small>{codeText(e)}</small></td>
            <td>{when(e.dates)}</td><td className="num">{e.dataPoints}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  ));
}

export function Unidentified({ items }) {
  const noCode = items.filter((i) => i.reason === 'no code');
  if (!noCode.length) return null;
  return (
    <>
      <h2>Unidentified</h2>
      <ul>{noCode.map((i) => (
        <li key={i.resourceType}>
          {i.resourceType}: {count(i.dataPoints, 'data points')}, {when(i.dates)}. <span className="warn">{i.note}</span>
        </li>
      ))}</ul>
    </>
  );
}

export default function ConditionsTreatments({ batch, patient }) {
  const [all, setAll] = useState(false);
  const path = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/conditions-treatments`;
  return (
    <>
      <p><label>
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Show every condition class,
        not only clinical conditions and pregnancy
      </label></p>
      <Load path={all ? `${path}?class=all` : path}>{(view) => (
        <>
          <h2>Conditions</h2>
          <Groups groups={view.conditions} empty="No conditions recorded in these classes." />
          <h2>Treatments</h2>
          <p className="quiet">Only elements the demo rules mark as treatment. The rules are not approved.</p>
          <Groups groups={view.treatments} empty="No treatments recorded under these rules." />
          <Unidentified items={view.unidentified} />
        </>
      )}</Load>
    </>
  );
}
