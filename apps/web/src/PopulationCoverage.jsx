import { shown } from './PopulationPairs.jsx';

// What is missing, so a gap in the records is not read as absence. Hidden counts stay hidden (ND-2).
export function CoverageView({ result }) {
  const { patients, gaps } = result;
  if (patients === '<5') return <p>Fewer than 5 patients, so nothing is shown.</p>;
  return (
    <>
      <p>Patients counted here: {shown(result.small, patients, '<5')}</p>
      <div className="scroll"><table>
        <thead><tr><th>Gap</th><th className="num">Patients</th></tr></thead>
        <tbody>{gaps.map((g) => (
          <tr key={g.name}><td>{g.name}</td><td className="num">{shown(g.small, g.patients ?? 'hidden', 'hidden')}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">
        A missing record does not mean the patient had no illness or test. This count includes patients with only a
        Patient resource, so it can be higher than in other views.
      </p>
    </>
  );
}
