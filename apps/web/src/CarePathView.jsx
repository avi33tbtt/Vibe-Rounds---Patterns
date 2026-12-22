// The pathway step of a research run (row P18.8): what is recorded first, and what next.
import { codeText, count } from './words.js';

const step = (s) => `${s.meaning ?? codeText(s)} (${s.kind} date)`;
const TRACKS = [['investigations', 'Tests'], ['treatments', 'Treatments and procedures']];

function Rows({ title, rows }) {
  if (!rows.length) return <p className="quiet">{title}: none can be listed.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th><th className="num">Patients</th></tr></thead>
      <tbody>{rows.map((row) => {
        const text = row.steps.map(step).join(' then ');
        return <tr key={row.steps.map((s) => `${s.system}|${s.code}|${s.kind}`).join()}><td>{text}</td><td className="num">{row.patients}</td></tr>;
      })}</tbody>
    </table></div>
  );
}

export function CarePathView({ result }) {
  return (
    <>
      {TRACKS.map(([key, title]) => {
        const { patients, order, first, transitions } = result[key];
        const n = (name) => order.find((r) => r.name === name)?.patients;
        return (
          <section key={key}>
            <h4>{title}</h4>
            {patients === '<5' ? <p>Fewer than 5 patients, so nothing is shown.</p> : (
              <>
                <p>{count(patients, 'patients')} with any.{' '}
                  {order.map((r) => `${r.name === 'ordered' ? 'Order known' : 'Order unknown'}: ${n(r.name) ?? 'hidden'}.`).join(' ')}</p>
                <Rows title="Recorded first" rows={first} />
                <Rows title="Recorded next" rows={transitions} />
              </>
            )}
          </section>
        );
      })}
      <ul className="quiet">{result.limits.map((l) => <li key={l}>{l}</li>)}</ul>
    </>
  );
}
