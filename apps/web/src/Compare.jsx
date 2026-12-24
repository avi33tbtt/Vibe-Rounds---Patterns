import { shown } from './PopulationPairs.jsx';
import { codeText, count } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const percent = (x) => `${Math.round(x * 100)}%`;
const text = ({ patients, share, interval }) => (share === null ? patients
  : `${patients} (${percent(share)}, ${percent(interval.low)} to ${percent(interval.high)})`);
// Only an asked-shown result marks cells (ND-57): on screen with a warning, printed as hidden.
const cell = (part) => shown(part.small, text(part), 'Hidden');
const size = (n) => shown(n > 0 && n < 5, n, '<5');

export function CompareTable({ result: { open, groups, sizes, both, compared, elements, within } }) {
  const titles = groups.map((g, i) => `${name(g)} without ${name(groups[1 - i])}`);
  return (
    <>
      {within && <p>Links of {name(within)}: only patients who also have it. "Whole group" is the share in the group
        without that limit.</p>}
      <p>{titles[0]}: {size(sizes[0])} patients. {titles[1]}: {size(sizes[1])} patients. Both, left out: {size(both)}.</p>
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
      {open && <p className="quiet">The differences list, bars and network are left out while hidden values are shown.</p>}
      {!open && elements.length > 0 && <GroupLinks titles={titles} elements={elements} />}
      {!open && elements.length > 0 && <GroupBars titles={titles} elements={elements} />}
      {!open && elements.length > 0 && <GroupNetworks titles={titles} elements={elements} />}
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

// Demo cut-off (ND-6): 10 percentage points between the two groups. Hidden shares are never compared.
const GAP = 0.1;
const apart = ({ groups: [a, b] }) => a.share - b.share;

export function GroupLinks({ titles, elements }) {
  const comparable = elements.filter((e) => e.groups.every((g) => g.share !== null));
  const differ = comparable.filter((e) => Math.abs(apart(e)) >= GAP - 1e-9)
    .sort((a, b) => Math.abs(apart(b)) - Math.abs(apart(a)));
  return (
    <>
      <h3>Links that differ between the groups</h3>
      <p className="quiet">{differ.length} of {comparable.length} comparable elements differ by 10 points or more (demo
        cut-off). {elements.length - comparable.length} with a hidden share are not compared. Chance can do this.</p>
      <ul>{differ.map((e) => (
        <li key={`${e.system}|${e.code}`}>{name(e)}: higher in {titles[apart(e) > 0 ? 0 : 1]},
          {' '}{percent(e.groups[0].share)} and {percent(e.groups[1].share)}</li>
      ))}</ul>
    </>
  );
}

const MOST = 8;

// The same elements in the same places for both groups, so only the lines differ.
export function GroupNetworks({ titles, elements }) {
  const picked = elements.filter((e) => e.groups.every((g) => g.share !== null))
    .sort((a, b) => Math.abs(apart(b)) - Math.abs(apart(a))).slice(0, MOST);
  if (!picked.length) return null;
  const spot = (i) => {
    const angle = (2 * Math.PI * i) / picked.length - Math.PI / 2;
    return { x: 320 + 190 * Math.cos(angle), y: 200 + 140 * Math.sin(angle) };
  };
  return (
    <details>
      <summary>Network comparison</summary>
      <p className="quiet">The {picked.length} elements that differ most. A thicker line is a larger share of that
        group. Position and length mean nothing. Not cause.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>{titles.map((title, group) => (
        <figure key={title} style={{ flex: '1 1 20rem', minWidth: 0, margin: 0 }}>
          <figcaption>{title}</figcaption>
          <svg viewBox="0 0 640 400" width="100%" role="img" aria-label={`Links of ${title}`} fill="currentColor">
            {picked.map((e, i) => e.groups[group].share > 0 && (
              <line key={`${e.system}|${e.code}`} x1="320" y1="200" x2={spot(i).x} y2={spot(i).y} stroke="currentColor"
                strokeOpacity="0.5" strokeWidth={1 + e.groups[group].share * 8} />
            ))}
            {picked.map((e, i) => (
              <g key={`${e.system}|${e.code}`} transform={`translate(${spot(i).x} ${spot(i).y})`}>
                <circle r="7" />
                <text y="24" textAnchor="middle" fontSize="16">{name(e).slice(0, 22)} {percent(e.groups[group].share)}</text>
              </g>
            ))}
            <circle cx="320" cy="200" r="11" />
          </svg>
        </figure>
      ))}</div>
    </details>
  );
}
