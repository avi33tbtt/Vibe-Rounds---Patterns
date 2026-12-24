import { useState } from 'react';
import { shown } from './PopulationPairs.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const stepText = (step, elements) => step.map((s) => `${name(elements[s.element])} (${s.kind})`).join(' + ');

const few = (n) => n > 0 && n < 5;
// Only an asked-shown result marks rows (ND-57): 1 to 4 carry a warning, and every marked count prints as hidden.
const num = (marked, value) => (marked && !few(value)
  ? <span className="revealed" data-masked="Hidden">{value}</span> : shown(few(value), value, 'Hidden'));

// Flows between one step and the next, added up from the shown paths only, so nothing hidden comes back.
export function Sankey({ elements, paths, picked }) {
  const chosen = new Set(picked?.of.map((step, at) => `${at}|${stepText(step, elements)}`));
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
          const [first, second] = JSON.parse(link);
          return (
            <path key={link} fill="none" stroke="currentColor"
              strokeOpacity={chosen.has(first) && chosen.has(second) ? 0.8 : 0.3} strokeWidth={patients * scale}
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

const BANDS = [['under30', 'Under 30 days'], ['under365', '30 to 364 days'], ['more', '365 days or more']];

// From a row to the next recorded step in a column. Darker is more patients; every number is written.
export function Transitions({ elements, moves = [] }) {
  if (!moves.length) return <p className="quiet">No step to the next one can be shown.</p>;
  const label = (s) => stepText([s], elements);
  const [from, to] = [0, 1].map((i) => [...new Set(moves.map((m) => label(m.move[i])))].sort());
  const at = (a, b) => moves.find((m) => label(m.move[0]) === a && label(m.move[1]) === b);
  const most = Math.max(...moves.map((m) => m.patients));
  const shade = (n, of) => (n ? { background: `rgba(59, 130, 246, ${((n / of) * 0.45).toFixed(2)})` } : undefined);
  return (
    <>
      <h3>From one step to the next (patients)</h3>
      <p className="quiet">A blank cell is none or hidden.</p>
      <div className="scroll"><table>
        <thead><tr><th>From / to</th>{to.map((b) => <th key={b} className="num">{b}</th>)}</tr></thead>
        <tbody>{from.map((a) => (
          <tr key={a}><td>{a}</td>{to.map((b) => (
            <td key={b} className="num" style={at(a, b)?.small ? undefined : shade(at(a, b)?.patients, most)}>
              {at(a, b) && num(at(a, b).small, at(a, b).patients)}</td>
          ))}</tr>
        ))}</tbody>
      </table></div>
      <h3>Time to the next step (patients)</h3>
      <div className="scroll"><table>
        <thead><tr><th>Step</th>{BANDS.map(([id, text]) => <th key={id} className="num">{text}</th>)}</tr></thead>
        <tbody>{moves.map((m) => (
          <tr key={JSON.stringify(m.move)}>
            <td>{label(m.move[0])} → {label(m.move[1])}</td>
            {BANDS.map(([id]) => (
              <td key={id} className="num" style={m.small ? undefined : shade(m.gaps?.[id], m.patients)}>
                {m.gaps ? num(m.small, m.gaps[id]) : 'Hidden'}</td>
            ))}
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

export function SequenceView({ result: { open, elements, any, unordered, sets, paths, moves }, initial }) {
  const [chosen, setChosen] = useState(initial);
  const picked = paths?.shown.find((p) => JSON.stringify(p.of) === chosen);
  if (any === '<5') return <p>Fewer than 5 patients have any of these, so nothing is shown.</p>;
  const most = Math.max(1, ...sets.shown.map((s) => s.patients));
  return (
    <>
      <p>{num(false, any)} patients have at least one of these.</p>
      {open && <p className="quiet">The bars, flow diagram and path share are left out while hidden values are shown.</p>}
      <h3>Overlap</h3>
      <p className="quiet">Each patient is in one row: exactly those elements and no other of the chosen ones.</p>
      {sets.shown.map((s) => (
        <p key={s.of.join()}>{s.of.map((i) => name(elements[i])).join(' + ')}: {num(s.small, s.patients)}<br />
          {!open && <svg width="100%" height="8" aria-hidden="true" fill="currentColor">
            <rect height="8" width={`${(100 * s.patients) / most}%`} />
          </svg>}</p>
      ))}
      {sets.hidden > 0 && <p className="quiet">{sets.hidden} small combinations are hidden.</p>}
      <h3>Order of first records</h3>
      <p className="warn">Order in the records is not cause. A step names the date kind used; different kinds may not
        compare well. "+" means the same day.</p>
      {!open && <>
        <Sankey elements={elements} paths={paths.shown} picked={picked} />
        <p className="quiet">Pick a path in the table to see its count and denominator.</p>
      </>}
      {!open && picked && (
        <p role="status">{picked.of.map((step) => stepText(step, elements)).join(' → ')}: {picked.patients} of the
          {' '}{any} patients with at least one of these ({Math.round((100 * picked.patients) / any)}%). The {any}
          {' '}include patients on other paths, in hidden small groups and with an unknown order.</p>
      )}
      <div className="scroll"><table>
        <thead><tr><th>Path</th><th className="num">Patients</th></tr></thead>
        <tbody>{paths.shown.map((p) => (
          <tr key={JSON.stringify(p.of)}>
            <td><button type="button" aria-pressed={chosen === JSON.stringify(p.of)}
              onClick={() => setChosen(JSON.stringify(p.of))}>
              {p.of.map((step) => stepText(step, elements)).join(' → ')}</button></td><td className="num">{num(p.small, p.patients)}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <Transitions elements={elements} moves={moves} />
      <p className="quiet">Order unknown (no day-level date): {unordered === null ? 'Hidden' : num(false, unordered)}.
        {paths.hidden > 0 && ` ${paths.hidden} small groups are hidden.`}</p>
    </>
  );
}

// One view, or the two groups of a pathway comparison.
export function Pathways({ result }) {
  if (!result.groups) return <SequenceView result={result} />;
  return (
    <>
      <p className="warn">Crude figures for two groups, not adjusted. A difference in pathways is not cause.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
        {result.groups.map((group, i) => (
          <section key={i} style={{ flex: '1 1 20rem', minWidth: 0 }}>
            <h3>{i ? 'Without' : 'With'} {name(result.split)}</h3>
            <SequenceView result={group} />
          </section>
        ))}
      </div>
    </>
  );
}
