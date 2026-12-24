// Which record comes next, as a node and arrow map with counts (row P30.3b). Links under the least count never
// arrive here, so they cannot be drawn.
import { useState } from 'react';
import { KINDS, MethodRun } from './method-job.jsx';

const SIZE = 640;
const R = 230;

function NextMap({ result: { links, used, more } }) {
  if (!links.length) return <p>No step to the next record reaches that many patients.</p>;
  const nodes = [...new Map(links.flatMap((l) => [l.from, l.to]).map((e) => [e.key, e.name]))];
  const at = new Map(nodes.map(([key], i) => {
    const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2;
    return [key, { x: SIZE / 2 + R * Math.cos(angle), y: SIZE / 2 + R * Math.sin(angle) }];
  }));
  const most = Math.max(...links.map((l) => l.patients));
  // Bent to one side, so the two directions between a pair stay apart.
  const curve = (l) => {
    const a = at.get(l.from.key);
    const b = at.get(l.to.key);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const bend = { x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * 36, y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * 36 };
    const pull = (p, by) => {
      const far = Math.hypot(bend.x - p.x, bend.y - p.y);
      return { x: p.x + ((bend.x - p.x) / far) * by, y: p.y + ((bend.y - p.y) / far) * by };
    };
    const [start, end] = [pull(a, 12), pull(b, 14)];
    return {
      d: `M${start.x} ${start.y} Q${bend.x} ${bend.y} ${end.x} ${end.y}`,
      label: { x: (start.x + 2 * bend.x + end.x) / 4, y: (start.y + 2 * bend.y + end.y) / 4 },
    };
  };
  return (
    <>
      <p>{used === null ? 'The number of patients is hidden.' : `${used} patients with a dated record.`}
        {more > 0 && ` ${more} smaller links are not drawn.`}</p>
      <div className="scroll">
        <svg viewBox={`-80 0 ${SIZE + 160} ${SIZE}`} width="100%" style={{ minWidth: '32rem', maxWidth: '50rem' }}
          role="img" aria-label="Map of next records. The table below holds the same numbers." fill="currentColor">
          <defs>
            <marker id="next-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="9" markerHeight="9"
              markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" /></marker>
          </defs>
          {links.map((l) => {
            const { d, label } = curve(l);
            return (
              <g key={`${l.from.key} ${l.to.key}`}>
                <path d={d} fill="none" stroke="var(--accent)" strokeWidth={1 + (5 * l.patients) / most}
                  strokeOpacity="0.6" markerEnd="url(#next-arrow)" />
                <text {...label} fontSize="11" textAnchor="middle">{l.patients}</text>
              </g>
            );
          })}
          {nodes.map(([key, name]) => {
            const { x, y } = at.get(key);
            return (
              <g key={key}>
                <circle cx={x} cy={y} r="9" />
                <text x={x} y={y < SIZE / 2 ? y - 16 : y + 24} fontSize="13" textAnchor="middle">{name.slice(0, 30)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>After</th><th>Next recorded</th><th>Patients</th><th>Share of those with a next step</th></tr></thead>
          <tbody>{links.map((l) => (
            <tr key={`${l.from.key} ${l.to.key}`}><td>{l.from.name}</td><td>{l.to.name}</td><td className="num">{l.patients}</td>
              <td className="num">{l.share === null ? 'hidden' : `${Math.round(100 * l.share)}%`}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

export function PathwayMap({ batch }) {
  const [form, setForm] = useState({ timeKind: 'onset', least: 10 });
  return (
    <section>
      <h2>Pathway map: what is recorded next</h2>
      <p className="quiet">Order of first records, from one day to the next day that has any. Not cause. One day can
        hold several records, so shares can add to more than 100%.</p>
      <p className="filters">
        <label>Kind of date{' '}<select value={form.timeKind} onChange={(e) => setForm({ ...form, timeKind: e.target.value })}>
          {Object.entries(KINDS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select></label>
        <label>Least patients{' '}<input type="number" min="5" value={form.least}
          onChange={(e) => setForm({ ...form, least: Number(e.target.value) })} /></label>
      </p>
      <MethodRun key={JSON.stringify(form)} batch={batch} method="pathways" label="Draw map" settings={() => form} View={NextMap} />
    </section>
  );
}
