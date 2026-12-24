import { shown } from './PopulationPairs.jsx';
import { codeText } from './words.js';

const flagText = ({ source, flag }) => (source === 'none' ? 'no range or flag in the source'
  : `${flag ?? 'not applied (no number or another unit)'} (${source})`);

export function LabDetailView({ result: { element, units, sameName } }) {
  if (!units.length) return <p>No numeric lab results are recorded for this element.</p>;
  return (
    <>
      <p className="quiet">Each unit is kept apart and nothing is converted. Flags are only those the source gave.
        Low and high are the 5th and 95th percentile of records, not a normal range.</p>
      {units.length > 1 && <p className="warn">Recorded in more than one unit. Do not compare across them.</p>}
      <div className="scroll"><table>
        <thead><tr>
          <th>Unit</th><th className="num">Patients</th><th className="num">Records</th>
          <th className="num">5th percentile</th><th className="num">Median</th><th className="num">95th percentile</th>
          <th>Source flags (records)</th>
        </tr></thead>
        <tbody>{units.map((u) => (
          <tr key={u.unit ?? ''}>
            <td>{u.unit ?? 'No unit'}</td><td className="num">{shown(u.small, u.patients, '<5')}</td>
            {[u.records, u.spread?.low, u.spread?.median, u.spread?.high].map((x, i) => (
              <td key={i} className="num">{i ? x ?? 'Hidden' : shown(u.small, x ?? 'Hidden', 'Hidden')}</td>
            ))}
            <td>{u.flags ? u.flags.map((f, i) => (
              <span key={flagText(f)}>{i > 0 && '; '}{flagText(f)}: {shown(f.small, f.records, 'Hidden')}</span>
            )) : 'Hidden'}</td>
          </tr>
        ))}</tbody>
      </table></div>
      {sameName.length > 0 && (
        <p className="warn">Other codes with the same name, not included here: {sameName.map((e, i) => (
          <span key={codeText(e)}>{i > 0 && ', '}{codeText(e)} ({shown(e.small, e.patients, '<5')} patients)</span>
        ))}.</p>
      )}
      <p className="quiet">{element.meaning}: {codeText(element)}</p>
    </>
  );
}

const name = (e) => e.meaning ?? codeText(e);

// One scale per unit, shared by both groups.
function Box({ box: { low, q1, median, q3, high }, from, span }) {
  const x = (v) => 10 + (580 * (v - from)) / span;
  return (
    <svg viewBox="0 0 600 30" width="100%" aria-hidden="true" stroke="currentColor" fill="currentColor">
      <line x1={x(low)} x2={x(high)} y1="15" y2="15" />
      <rect x={x(q1)} y="5" width={x(q3) - x(q1)} height="20" fillOpacity="0.2" />
      <line x1={x(median)} x2={x(median)} y1="3" y2="27" strokeWidth="3" />
    </svg>
  );
}

export function BoxPlots({ result: { groups, units, hidden } }) {
  const titles = groups.map((g, i) => `${name(g)} without ${name(groups[1 - i])}`);
  return (
    <>
      <p className="quiet">One value per patient: their median. The box is the middle half, the thick line the median,
        the line ends the 10th and 90th percentiles. A group under 20 patients has no box (demo cut-off).</p>
      <p className="warn">Crude figures, not adjusted, and not a normal range. A difference is not cause.</p>
      {!units.length && <p>No unit has a group with 20 patients or more.</p>}
      {units.map((u) => {
        const boxes = u.groups.flatMap((g) => (g.box ? [g.box] : []));
        const from = Math.min(...boxes.map((b) => b.low));
        const span = Math.max(...boxes.map((b) => b.high)) - from || 1;
        return (
          <section key={u.unit ?? ''}>
            <h3>{u.unit ?? 'No unit'}</h3>
            {u.groups.map((g, i) => (
              <div key={titles[i]}>
                <small>{titles[i]}: {g.patients} patients{g.box
                  && `; 10th ${g.box.low}, 25th ${g.box.q1}, median ${g.box.median}, 75th ${g.box.q3}, 90th ${g.box.high}`}</small>
                {g.box && <Box box={g.box} from={from} span={span} />}
              </div>
            ))}
          </section>
        );
      })}
      {units.length > 0 && hidden > 0 && <p className="quiet">{hidden} units with only small groups are left out.</p>}
    </>
  );
}

const binText = (edges, i) => (i === 0 ? `Under ${edges[0]}`
  : i === edges.length ? `${edges[i - 1]} and above` : `${edges[i - 1]} to under ${edges[i]}`);

// Only asked-shown results hold counts of 1 to 4 (ND-57): marked, with no bar or shade.
const small = (n) => n > 0 && n < 5;

export function Histogram({ result: { units } }) {
  if (!units.length) return <p>No unit has 20 patients or more with a number, so nothing is shown.</p>;
  return (
    <>
      <p className="warn">One value per patient: their median. Crude figures, not a normal range.</p>
      {units.map((u) => {
        const most = Math.max(1, ...u.counts.map((n) => n ?? 0));
        return (
          <section key={u.unit ?? ''}>
            <h3>{u.unit ?? 'No unit'} ({u.patients} patients)</h3>
            {u.counts.map((n, i) => (
              <div key={binText(u.edges, i)}>
                <small>{binText(u.edges, i)}: {shown(small(n), n ?? 'hidden', 'hidden')}</small>
                {n > 0 && !small(n) && <svg width="100%" height="8" aria-hidden="true" fill="currentColor">
                  <rect height="8" width={`${(100 * n) / most}%`} />
                </svg>}
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}

export function ScatterGrid({ result: { labs: [x, y], grids } }) {
  if (!grids.length) return <p>No unit pair has 20 patients or more with both labs, so nothing is shown.</p>;
  return (
    <>
      <p className="warn">One median per patient. Darker cells hold more patients. A pattern here is not cause.</p>
      {grids.map((g) => {
        const most = Math.max(1, ...g.grid.flat().map((n) => n ?? 0));
        return (
          <div className="scroll" key={`${g.xUnit}|${g.yUnit}`}>
            <table>
              <caption>{name(y)} ({g.yUnit ?? 'no unit'}, down) by {name(x)} ({g.xUnit ?? 'no unit'}, across),
                {' '}{g.patients} patients</caption>
              <thead><tr><th />{g.grid[0].map((_, i) => <th key={binText(g.xEdges, i)}>{binText(g.xEdges, i)}</th>)}</tr></thead>
              <tbody>{g.grid.map((row, r) => [row, r]).reverse().map(([row, r]) => (
                <tr key={binText(g.yEdges, r)}>
                  <th>{binText(g.yEdges, r)}</th>
                  {row.map((n, c) => (
                    <td key={binText(g.xEdges, c)} className="num"
                      style={n && !small(n) ? { background: `rgba(100, 130, 200, ${0.1 + (0.5 * n) / most})` } : undefined}>
                      {shown(small(n), n ?? 'Hidden', 'Hidden')}
                    </td>
                  ))}
                </tr>
              ))}</tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}
