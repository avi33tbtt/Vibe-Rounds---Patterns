import { codeText, count } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const percent = (x) => `${Math.round(x * 100)}%`;
const cell = ({ patients, share, interval }) => (share === null ? patients
  : `${patients} (${percent(share)}, ${percent(interval.low)} to ${percent(interval.high)})`);

export function CompareTable({ result: { groups, sizes, both, compared, elements } }) {
  const titles = groups.map((g, i) => `${name(g)} without ${name(groups[1 - i])}`);
  return (
    <>
      <p>{titles[0]}: {sizes[0]} patients. {titles[1]}: {sizes[1]} patients. Both, left out: {both}.</p>
      <p className="warn">Crude figures, not adjusted. {count(compared, 'elements')} compared, so some differences
        appear by chance. A difference is not cause.</p>
      {!elements.length ? <p>No comparison: a group has fewer than 5 patients, or nothing else is recorded.</p> : (
        <div className="scroll"><table>
          <thead><tr>
            <th>Also recorded</th>{titles.map((t) => <th key={t} className="num">{t} (share, 95% interval)</th>)}
          </tr></thead>
          <tbody>{elements.map((e) => (
            <tr key={`${e.system}|${e.code}`}>
              <td>{name(e)}<br /><small>{codeText(e)}</small></td>
              {e.groups.map((g, i) => <td key={titles[i]} className="num">{cell(g)}</td>)}
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
