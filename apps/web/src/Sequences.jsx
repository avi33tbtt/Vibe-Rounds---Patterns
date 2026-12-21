import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const stepText = (step, elements) => step.map((s) => `${name(elements[s.element])} (${s.kind})`).join(' + ');

// Flows between one step and the next, added up from the shown paths only, so nothing hidden comes back.
export function Sankey({ elements, paths }) {
  const links = new Map();
  const nodes = new Map();
  for (const { of, patients } of paths) {
    const ids = of.map((step, at) => `${at}|${stepText(step, elements)}`);
    ids.forEach((id) => nodes.set(id, (nodes.get(id) ?? 0) + patients));
    ids.slice(1).forEach((id, i) => {
      const link = JSON.stringify([ids[i], id]);
      links.set(link, (links.get(link) ?? 0) + patients);
    });
  }
  if (!links.size) return null;
  const columns = Map.groupBy(nodes.keys(), (id) => Number(id.split('|')[0]));
  const scale = 200 / Math.max(...[...columns.values()].map((ids) => ids.reduce((n, id) => n + nodes.get(id), 0)));
  const place = new Map();
  for (const [at, ids] of columns) {
    let y = 10;
    for (const id of ids) {
      place.set(id, { x: 10 + at * 230, y, height: Math.max(2, nodes.get(id) * scale) });
      y += Math.max(2, nodes.get(id) * scale) + 24;
    }
  }
  const width = columns.size * 230;
  const height = Math.max(...[...place.values()].map((p) => p.y + p.height)) + 20;
  return (
    <div className="scroll">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} role="img" aria-label="Flow between steps" fill="currentColor">
        {[...links].map(([link, patients]) => {
          const [a, b] = JSON.parse(link).map((id) => place.get(id));
          const [from, to] = [a.y + a.height / 2, b.y + b.height / 2];
          return (
            <path key={link} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth={patients * scale}
              d={`M${a.x + 10} ${from} C${a.x + 120} ${from} ${b.x - 110} ${to} ${b.x} ${to}`} />
          );
        })}
        {[...place].map(([id, p]) => (
          <g key={id}>
            <rect x={p.x} y={p.y} width="10" height={p.height} />
            <text x={p.x} y={p.y + p.height + 14} fontSize="11">{id.slice(id.indexOf('|') + 1).slice(0, 34)}: {nodes.get(id)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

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
      <Sankey elements={elements} paths={paths.shown} />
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
