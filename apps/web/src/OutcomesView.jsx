// The outcomes step of a research run (row P18.4): the definition used, each state on its own, and by group.
import { codeText, count } from './words.js';

const named = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;
const HEADS = { recorded: 'After', sameDay: 'Same day', before: 'Before', none: 'None, followed', short: 'Too short', unknown: 'Unknown' };

function Groups({ title, rows }) {
  if (!rows) return <p className="quiet">Not shown by {title.toLowerCase()}: a group would have 1 to 4 patients.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th>{Object.values(HEADS).map((h) => <th key={h} className="num">{h}</th>)}</tr></thead>
      <tbody>{rows.map((row) => (
        <tr key={row.group}><td>{row.group}</td>{Object.keys(HEADS).map((k) => <td key={k} className="num">{row[k]}</td>)}</tr>
      ))}</tbody>
    </table></div>
  );
}

export function OutcomesView({ result }) {
  const { definition, patients, states, bySex, byAge, limits } = result;
  return (
    <>
      <p>Outcome: {named(definition.outcome)}, after the first dated record of {named(definition.index)}. Follow-up
        counted as long enough from {definition.followUpDays} days.</p>
      {patients === '<5' ? <p>Fewer than 5 patients, so nothing is shown.</p> : (
        <>
          <p>{count(patients, 'patients')} counted.</p>
          <div className="scroll"><table>
            <thead><tr><th>State</th><th className="num">Patients</th></tr></thead>
            <tbody>{states.map((s) => <tr key={s.name}><td>{s.name}</td><td className="num">{s.patients ?? 'hidden'}</td></tr>)}</tbody>
          </table></div>
          <Groups title="Sex" rows={bySex} />
          <Groups title="Age" rows={byAge} />
        </>
      )}
      <ul className="quiet">{limits.map((l) => <li key={l}>{l}</li>)}</ul>
    </>
  );
}
