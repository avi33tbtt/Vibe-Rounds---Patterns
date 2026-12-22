// The comparison step of a research run (row P18.6): two groups side by side, unadjusted.
import { codeText, count } from './words.js';

const named = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;
const share = (cell) => (cell ? `${cell.patients} (${Math.round(cell.share * 100)}%)` : 'hidden');

function Rows({ title, rows, ranges }) {
  if (!rows.length) return <p className="quiet">{title}: none can be listed.</p>;
  const columns = ['Recorded', ...(ranges ? ['Above range', 'Below range'] : [])];
  return (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th>{columns.flatMap((c) => ['A', 'B'].map((g) => <th key={c + g} className="num">{c}, {g}</th>))}</tr></thead>
      <tbody>{rows.map((row) => (
        <tr key={`${row.system}|${row.code}`}><td>{named(row)}</td>
          {[row, ...(ranges ? [row.above, row.below] : [])].flatMap((pair, i) => ['a', 'b'].map((s) => (
            <td key={`${i}${s}`} className="num">{share(pair?.[s])}</td>)))}
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export function ComparisonView({ result }) {
  const { definition, withheld, groups, conditions, treatments, labs, outcomes, limits } = result;
  return (
    <>
      <p>Group A: {named(definition.groupA)}. Group B: {named(definition.groupB)}.</p>
      {definition.outcome && <p>Outcome: {named(definition.outcome)}, after each group’s element. Follow-up counted
        as long enough from {definition.followUpDays} days.</p>}
      {withheld ? <p className="warn">Not shown. {withheld}.</p> : (
        <>
          <p>A: {count(groups.a, 'patients')}. B: {count(groups.b, 'patients')}. Left out: {groups.both} with both,
            {' '}{groups.neither} with neither.</p>
          {outcomes && (
            <div className="scroll"><table>
              <thead><tr><th>Outcome state</th><th className="num">A</th><th className="num">B</th></tr></thead>
              <tbody>{[...new Set([...outcomes.a, ...outcomes.b].map((s) => s.name))].map((name) => (
                <tr key={name}><td>{name}</td>{['a', 'b'].map((s) => {
                  const found = outcomes[s].find((r) => r.name === name);
                  return <td key={s} className="num">{found ? found.patients ?? 'hidden' : 0}</td>;
                })}</tr>
              ))}</tbody>
            </table></div>
          )}
          <Rows title="Conditions" rows={conditions} />
          <Rows title="Treatments and procedures" rows={treatments} />
          <Rows title="Lab tests" rows={labs} ranges />
        </>
      )}
      <ul className="quiet">{limits.map((l) => <li key={l}>{l}</li>)}</ul>
    </>
  );
}
