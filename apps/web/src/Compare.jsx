import { codeText, count } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const percent = (x) => `${Math.round(x * 100)}%`;
const cell = ({ patients, share, interval }) => (share === null ? patients
  : `${patients} (${percent(share)}, ${percent(interval.low)} to ${percent(interval.high)})`);

export function CompareTable({ result: { groups, sizes, both, compared, elements, within } }) {
  const titles = groups.map((g, i) => `${name(g)} without ${name(groups[1 - i])}`);
  return (
    <>
      {within && <p>Links of {name(within)}: only patients who also have it. "Whole group" is the share in the group
        without that limit.</p>}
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
              {e.groups.map((g, i) => (
                <td key={titles[i]} className="num">{cell(g)}{e.base && <><br /><small>Whole group: {cell(e.base[i])}</small></>}</td>
              ))}
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {elements.length > 0 && <GroupBars titles={titles} elements={elements} />}
    </>
  );
}

// One pair of bars per element. A hidden share has no bar, so it cannot be read as zero.
export function GroupBars({ titles, elements }) {
  return (
    <details>
      <summary>Grouped bars</summary>
      {elements.map((e) => (
        <div key={`${e.system}|${e.code}`}>
          <p>{name(e)}</p>
          {e.groups.map((g, i) => (
            <div key={titles[i]}>
              <small>{titles[i]}: {g.share === null ? 'hidden' : percent(g.share)}</small>
              {g.share !== null && (
                <svg width="100%" height="8" aria-hidden="true" fill="currentColor" fillOpacity={i ? 0.45 : 1}>
                  <rect height="8" width={percent(g.share)} />
                </svg>
              )}
            </div>
          ))}
        </div>
      ))}
    </details>
  );
}
