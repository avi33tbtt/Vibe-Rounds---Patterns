import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const stepText = (step, elements) => step.map((s) => `${name(elements[s.element])} (${s.kind})`).join(' + ');

export function SequenceView({ result: { elements, any, unordered, sets, paths } }) {
  if (any === '<5') return <p>Fewer than 5 patients have any of these, so nothing is shown.</p>;
  const most = Math.max(1, ...sets.shown.map((s) => s.patients));
  return (
    <>
      <p>{any} patients have at least one of these.</p>
      <h3>Overlap</h3>
      <p className="quiet">Each patient is in one row: exactly those elements and no other of the chosen ones.</p>
      {sets.shown.map((s) => (
        <p key={s.of.join()}>{s.of.map((i) => name(elements[i])).join(' + ')}: {s.patients}<br />
          <svg width="100%" height="8" aria-hidden="true" fill="currentColor">
            <rect height="8" width={`${(100 * s.patients) / most}%`} />
          </svg></p>
      ))}
      {sets.hidden > 0 && <p className="quiet">{sets.hidden} small combinations are hidden.</p>}
      <h3>Order of first records</h3>
      <p className="warn">Order in the records is not cause. A step names the date kind used; different kinds may not
        compare well. "+" means the same day.</p>
      <div className="scroll"><table>
        <thead><tr><th>Path</th><th className="num">Patients</th></tr></thead>
        <tbody>{paths.shown.map((p) => (
          <tr key={JSON.stringify(p.of)}>
            <td>{p.of.map((step) => stepText(step, elements)).join(' → ')}</td><td className="num">{p.patients}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">Order unknown (no day-level date): {unordered ?? 'Hidden'}.
        {paths.hidden > 0 && ` ${paths.hidden} small groups are hidden.`}</p>
    </>
  );
}
