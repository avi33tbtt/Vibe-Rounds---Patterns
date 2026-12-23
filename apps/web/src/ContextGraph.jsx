// One patient's context graph (plan section 20): a drawing, and tables with the same content.
import { useState } from 'react';
import { Load } from './Load.jsx';
import { Lanes } from './Timeline.jsx';
import { codeText, count } from './words.js';

const MOST = 12; // nodes drawn in each column, a demo value (ND-6)
const ROWS = 100;
const nameOf = (n) => n.meaning ?? codeText(n);
const when = (n) => (n.day ? `${n.day} (${n.timeKind} date)` : 'no full date');
const WORDS = {
  'same day': 'recorded on the same day as', before: 'first recorded before',
  reason: 'has the recorded reason', 'same encounter': 'recorded in the same encounter as',
  'monitored by': 'is monitored by (from the approved list)',
};
// How each kind of line is drawn: dashes, and whether it has an arrow.
const LINE = {
  'same day': ['5 4', false], before: [undefined, true], reason: [undefined, true], 'same encounter': ['1 4', false],
  'monitored by': ['10 3 2 3', false],
};

// Link levels (ND-54): name, line width and darkness. A level says how a link is known, not how much it matters.
const LEVEL = {
  1: ['Recorded reason', 3.5, 0.95], 2: ['Monitoring list', 2.4, 0.75], 3: ['Same visit', 1.6, 0.6],
  4: ['Near in time', 1, 0.4], 5: ['Far in time', 0.7, 0.25],
};
const WINDOWS = [7, 30, 90, 365]; // days, demo values (ND-6)

// Date-only links are near or far by the chosen window; documented links keep their level.
const levelIn = (e, window) => (e.level < 4 ? e.level : window === 'any' || e.gap <= Number(window) ? 4 : 5);

// The picked element: its records (row P19.3) and its lane of the timeline.
function Picked({ batch, patient, node }) {
  const base = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}`;
  return (
    <>
      <h4>Records</h4>
      <Load key={`records ${node.id}`}
        path={`${base}/records?system=${encodeURIComponent(node.system)}&code=${encodeURIComponent(node.code)}`}>
        {({ total, records }) => <Records total={total} records={records} />}
      </Load>
      <h4>Timeline</h4>
      <Load key={`lane ${node.id}`} path={`${base}/timeline`}>{({ lanes }) => {
        const mine = lanes.filter((l) => l.system === node.system && l.code === node.code);
        return mine.length ? <Lanes lanes={mine} />
          : <p className="quiet">The timeline has lanes for conditions, treatments and procedures only.</p>;
      }}</Load>
    </>
  );
}

export function Records({ total, records }) {
  return (
    <div className="scroll"><table>
      <caption>{records.length < total && `First ${records.length} of `}{count(total, 'data points')}</caption>
      <thead><tr><th>Date</th><th>Kind of date</th><th>Record type</th><th>Value</th><th>Status</th></tr></thead>
      <tbody>{records.map((r, i) => (
        <tr key={i}>
          <td>{r.start ? r.start.slice(0, 10) : 'no date'}{r.end && ` to ${r.end.slice(0, 10)}`}</td>
          <td>{r.timeKind}</td><td>{r.resourceType}</td>
          <td>{r.value !== null && `${r.value} ${r.unit ?? ''}`}</td><td>{r.status}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

// Conditions on the left, everything else on the right, each oldest first. Only connected nodes are drawn.
function Drawing({ nodes, edges, picked, pick }) {
  const joined = new Set(edges.flatMap((e) => [e.from, e.to]));
  // The picked element goes first, so the limit on a column never leaves it out.
  const column = (condition) => nodes.filter((n) => n.condition === condition && joined.has(n.id))
    .toSorted((a, b) => (b.id === picked) - (a.id === picked)).slice(0, MOST);
  const columns = [column(true), column(false)];
  const places = new Map(columns.flatMap((list, c) => list.map((n, i) => [n.id, { x: c ? 440 : 200, y: 30 + i * 46 }])));
  const lines = edges.filter((e) => places.has(e.from) && places.has(e.to));
  const height = 40 + 46 * Math.max(...columns.map((l) => l.length), 1);
  return (
    <>
      <p className="quiet">Thicker, darker lines are better documented. Drawing {places.size} of {joined.size} connected elements. Conditions are on the left,
        others on the right, oldest at the top. A dashed line is the same day, a dotted line the same encounter, a
        dash-dot line a test on the approved monitoring list. A
        thin arrow runs from the earlier first record to the later one; a thick arrow runs from what was done to its
        recorded reason. Position and length mean nothing. Order is not cause.</p>
      <div className="scroll"><svg viewBox={`0 0 640 ${height}`} width="100%" style={{ minWidth: 480 }} role="img"
        aria-label="Connections between this patient’s elements" fill="currentColor">
        <defs>
          <marker id="later" viewBox="0 0 8 8" refX="14" refY="4" markerWidth="9" markerHeight="9" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0L8 4L0 8z" />
          </marker>
        </defs>
        {lines.map((e) => {
          const a = places.get(e.from);
          const b = places.get(e.to);
          // Two nodes of one column are joined by a curve beside it, so the line does not run through others.
          const bend = a.x === b.x ? (a.x < 320 ? -70 : 70) : 0;
          // Documented lines are curved a little, so they stand apart from date lines that cross them.
          const lift = { reason: -20, 'same encounter': 20, 'monitored by': 10 }[e.type] ?? 0;
          return (
            <path key={`${e.type} ${e.from} ${e.to}`} fill="none" stroke="currentColor"
              strokeOpacity={LEVEL[e.level][2]} strokeWidth={LEVEL[e.level][1]} data-level={e.level}
              d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + bend} ${(a.y + b.y) / 2 + lift} ${b.x} ${b.y}`}
              strokeDasharray={LINE[e.type][0]} markerEnd={LINE[e.type][1] ? 'url(#later)' : undefined} />
          );
        })}
        {columns.flat().map((n) => {
          const { x, y } = places.get(n.id);
          const left = x < 320;
          return (
            <g key={n.id} style={{ cursor: 'pointer' }} onClick={() => pick(n.id)}>
              <circle cx={x} cy={y} r={n.id === picked ? 10 : 6} />
              <text x={left ? x - 12 : x + 12} y={y + 4} fontSize="12" textAnchor={left ? 'end' : 'start'}
                textDecoration={n.id === picked ? 'underline' : undefined}>
                {nameOf(n).slice(0, 26)}
              </text>
            </g>
          );
        })}
      </svg></div>
    </>
  );
}

export function GraphView({ graph: { nodes, edges, undated, reasonsNotShown = 0 }, batch, patient, initial = '' }) {
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState(initial);
  const [choice, setChoice] = useState({});
  const [window, setWindow] = useState('30');
  const [trail, setTrail] = useState([]); // elements focused before this one
  const go = (id) => {
    if (id === picked) return;
    setTrail(id && picked ? [...trail, picked] : []);
    setPicked(id);
    setAll(false);
  };
  const back = () => {
    setPicked(trail.at(-1));
    setTrail(trail.slice(0, -1));
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const node = byId.get(picked);
  // The overview shows documented links; a focused element also shows those near in time (ND-54, ND-56).
  const on = (level) => choice[level] ?? level <= (byId.has(picked) ? 4 : 3);
  const leveled = edges.map((e) => ({ ...e, level: levelIn(e, window) }));
  const lines = leveled.filter((e) => on(e.level));
  const mine = (e) => e.from === picked || e.to === picked;
  const shown = node ? lines.filter(mine) : lines;
  const hidden = (node ? leveled.filter(mine) : leveled).length - shown.length;
  const linked = new Set(lines.flatMap((e) => [e.from, e.to]));
  const alone = nodes.filter((n) => !linked.has(n.id));
  // One row for each source of a shown pair, so every statement keeps its own direction.
  const rows = shown.toSorted((a, b) => a.level - b.level)
    .flatMap((pair) => pair.sources.map((e) => ({ ...e, level: pair.level, gap: pair.gap })));
  const background = nodes.filter((n) => n.background);
  const unnamed = nodes.filter((n) => !n.identified).length;
  return (
    <>
      <p>{count(nodes.length, 'elements')}, {count(edges.length, 'connections')}.
        {undated > 0 && ` ${undated} with no full date, so not connected: their order is unknown.`}
        {unnamed > 0 && ` ${unnamed} with no name loaded, so not connected.`}
        {reasonsNotShown > 0 && ` ${count(reasonsNotShown, 'recorded reasons')} not shown: not an element listed here.`}</p>
      <p className="quiet">A treatment or test with no recorded reason may still have one that the source did not
        record. Batches imported before recorded reasons were kept show none. “Monitored by” comes from a short demo
        list, not clinically reviewed: it does not say a test was done for that condition, and no line does not mean
        a condition is not monitored.</p>
      {/* The list reaches every element by keyboard, also those the drawing leaves out. */}
      <p><label>Element{' '}
        <select value={node ? picked : ''} onChange={(e) => go(e.target.value)}>
          <option value="">All elements</option>
          {nodes.map((n) => <option key={n.id} value={n.id}>{nameOf(n)} ({codeText(n)})</option>)}
        </select>
      </label></p>
      {node && (
        <p>Focus: only {nameOf(node)} and what is linked to it. Pick a neighbour to move to it.{' '}
          {trail.length > 0 && <button type="button" onClick={back}>Back to {nameOf(byId.get(trail.at(-1)))}</button>}{' '}
          <button type="button" onClick={() => go('')}>Show all elements</button></p>
      )}
      <fieldset style={{ minWidth: 0 }}>
        <legend>Lines shown</legend>
        {Object.entries(LEVEL).map(([level, [name]]) => (
          <label key={level} style={{ marginRight: '1rem', whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={on(Number(level))}
              onChange={(e) => setChoice({ ...choice, [level]: e.target.checked })} />{' '}
            {name} ({(node ? leveled.filter(mine) : leveled).filter((e) => e.level === Number(level)).length})
          </label>
        ))}
        <label style={{ display: 'inline-block' }}>Near means within{' '}
          <select value={window} onChange={(e) => setWindow(e.target.value)}>
            {WINDOWS.map((days) => <option key={days} value={days}>{days} days</option>)}
            <option value="any">any time</option>
          </select>
        </label>
        <p className="quiet">Days are counted between the first records of two elements, so a later repeat near in
          time is not seen.</p>
      </fieldset>
      {hidden > 0 && <p>{count(hidden, 'connections')} hidden by these choices.</p>}
      {!edges.length && <p>No connection can be computed. That does not mean the elements are unrelated.</p>}
      {edges.length > 0 && !lines.length && <p>No line at the levels shown. Tick another level to see more.</p>}
      {node && lines.length > 0 && !shown.length && <p>No line from this element at the levels shown.</p>}
      {shown.length > 0 && <Drawing nodes={nodes} edges={shown} picked={picked} pick={go} />}
      {!node && edges.length > 0 && alone.length > 0 && (
        <details><summary>{count(alone.length, 'elements')} with no line shown</summary>
          <p>{alone.map(nameOf).join(', ')}</p></details>
      )}
      {background.length > 0 && (
        <p>Treatments already recorded before a condition (background, not joined to that condition):
          {' '}{background.map(nameOf).join(', ')}.</p>
      )}
      {node && <h3>{nameOf(node)}: {count(shown.length, 'connections')}</h3>}
      {rows.length > 0 && (
        <div className="scroll"><table>
          <caption>Connections, strongest first, each with where it comes from</caption>
          <thead><tr><th>Element</th><th>Relationship</th><th>Element</th><th>Strength</th><th>Days apart</th><th>Source</th></tr></thead>
          <tbody>{rows.slice(0, all ? rows.length : ROWS).map((e) => (
            <tr key={`${e.type} ${e.from} ${e.to}`}>
              <td>{nameOf(byId.get(e.from))}, {when(byId.get(e.from))}</td>
              <td>{WORDS[e.type]}</td>
              <td>{nameOf(byId.get(e.to))}, {when(byId.get(e.to))}</td>
              <td>{LEVEL[e.level][0]}</td>
              <td>{e.gap ?? 'unknown'}</td>
              <td>{e.source}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {!all && rows.length > ROWS && (
        <p>Showing {ROWS} of {rows.length} rows. <button type="button" onClick={() => setAll(true)}>Show all</button></p>
      )}
      {node && batch && <Picked batch={batch} patient={patient} node={node} />}
    </>
  );
}

export default function ContextGraph({ batch, patient }) {
  const [every, setEvery] = useState(false);
  const path = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/graph${every ? '?class=all' : ''}`;
  return (
    <>
      <h2>Context graph</h2>
      <p><label><input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} />{' '}
        Include social, workflow and other finding classes</label></p>
      <Load key={path} path={path}>{(graph) => <GraphView graph={graph} batch={batch} patient={patient} />}</Load>
    </>
  );
}
