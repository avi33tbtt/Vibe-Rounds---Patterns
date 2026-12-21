import { Load } from './Load.jsx';
import { codeText } from './words.js';
import PopulationPairs from './PopulationPairs.jsx';

export function PopulationGroups({ groups, empty }) {
  if (!groups.length) return <p>{empty}</p>;
  return groups.map((group) => (
    <div key={group.class} className="scroll">
      <h3>{group.class}</h3>
      <table>
        <thead><tr>
          <th>Element</th><th className="num">Patients</th><th className="num">Data points</th>
        </tr></thead>
        <tbody>{group.elements.map((e) => (
          <tr key={`${e.system}|${e.code}`}>
            <td>{e.meaning ?? <span className="warn">No name loaded</span>}<br /><small>{codeText(e)}</small></td>
            <td className="num">{e.patients}</td><td className="num">{e.dataPoints ?? 'Hidden'}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  ));
}

export default function Population({ batch }) {
  return (
    <Load path={`/api/batches/${batch}/population/conditions-treatments`}>{({ conditions, treatments }) => (
      <>
        <p className="quiet">Counts for groups of fewer than 5 patients are hidden.</p>
        <h2>Conditions</h2>
        <PopulationGroups groups={conditions} empty="No clinical conditions or pregnancies recorded." />
        <h2>Treatments</h2>
        <PopulationGroups groups={treatments} empty="No treatments recorded under the demo rules." />
        <PopulationPairs batch={batch} />
      </>
    )}</Load>
  );
}
