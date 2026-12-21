import { useState } from 'react';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const CLASSES = ['clinical condition', 'pregnancy', 'social determinant', 'behavioural', 'clinical workflow',
  'other finding'];

export function ElementTable({ elements }) {
  if (!elements.length) return <p>No elements in the chosen classes.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>Element</th><th>Class</th><th>Kind</th>
        <th className="num">Records</th><th className="num">Data points</th><th className="num">Patients</th>
      </tr></thead>
      <tbody>{elements.map((e) => (
        <tr key={`${e.system}|${e.code}`}>
          <td>{e.meaning ?? <span className="warn">No name loaded</span>}<br /><small>{codeText(e)}</small></td>
          <td>{e.class}</td><td>{e.kind}</td>
          <td className="num">{e.records}</td><td className="num">{e.dataPoints}</td><td className="num">{e.patients}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export default function Dictionary({ batch }) {
  const [chosen, setChosen] = useState(CLASSES);
  const toggle = (name) => setChosen((now) => (now.includes(name) ? now.filter((c) => c !== name) : [...now, name]));
  return (
    <Load path={`/api/batches/${batch}/elements`}>{({ totals, elements }) => {
      const shown = elements.filter((e) => chosen.includes(e.class));
      return (
        <>
          <p className="totals">Whole batch: {count(totals.records, 'records')}, {count(totals.dataPoints, 'data points')},
            {' '}{count(totals.elements, 'elements')}, {count(totals.patients, 'patients')}.</p>
          <fieldset className="filters">
            <legend>Show these classes</legend>
            {CLASSES.map((name) => (
              <label key={name}>
                <input type="checkbox" checked={chosen.includes(name)} onChange={() => toggle(name)} /> {name}
              </label>
            ))}
          </fieldset>
          <p>Showing {shown.length} of {count(elements.length, 'elements')}. Classes come from demo rules that are not approved.</p>
          <ElementTable elements={shown} />
        </>
      );
    }}</Load>
  );
}
