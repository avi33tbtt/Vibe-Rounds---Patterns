import { useState } from 'react';
import { Load } from './Load.jsx';
import { codeText } from './words.js';

const day = (t) => t.slice(0, 10);
const ms = (t) => Date.parse(day(t));
const WIDTH = 1000;
const resultText = (r) => `${r.value}${r.flag === 'high' || r.flag === 'low' ? ` (${r.flag})` : ''}`;

// One scale for every group, so lanes line up.
function scaleOf(lanes) {
  const times = lanes.flatMap((l) => [...l.ticks.map((t) => t.date), ...l.bars.flatMap((b) => [b.start, b.end])]).map(ms);
  if (!times.length) return null;
  const from = Math.min(...times);
  const span = Math.max(...times) - from || 1;
  return { from, to: from + span, x: (t) => 4 + ((ms(t) - from) / span) * (WIDTH - 8) };
}

function Lane({ lane, x }) {
  const out = lane.ticks.filter((t) => t.flag === 'high' || t.flag === 'low').length;
  const latest = lane.results?.at(-1);
  return (
    <section className="lane">
      <div>{lane.meaning ?? <span className="warn">No name loaded</span>}
        {lane.active && <small> · active: {lane.active}</small>}
        {' '}{lane.system !== 'encounter' && <small>{codeText(lane)}</small>}
        {out > 0 && <small className="warn"> {out} out of range</small>}
        {latest && <div>Latest: <strong>{resultText(latest)}</strong> <small>{day(latest.date)}</small></div>}</div>
      <svg viewBox={`0 0 ${WIDTH} 16`} preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" x2={WIDTH} y1="15" y2="15" className="base" />
        {lane.bars.map((b) => <rect key={b.start} x={x(b.start)} y="3" height="10" width={Math.max(x(b.end) - x(b.start), 4)} />)}
        {lane.ticks.map((t, i) => (
          <line key={i} x1={x(t.date)} x2={x(t.date)} y1="1" y2="15" className={`tick ${t.flag ?? ''}`}>
            <title>{[day(t.date), ...(lane.results ?? []).filter((r) => day(r.date) === day(t.date)).map((r) => r.value), t.flag]
              .filter(Boolean).join(', ')}</title>
          </line>
        ))}
      </svg>
    </section>
  );
}

export function GanttChart({ groups }) {
  const scale = scaleOf(groups.flatMap((g) => g.lanes));
  if (!scale) return <p>Nothing with a date to show.</p>;
  const date = (t) => new Date(t).toISOString().slice(0, 10);
  return (
    <>
      <p className="axis quiet"><span>{date(scale.from)}</span><span>{date(scale.to)}</span></p>
      {groups.map((g) => (
        <section key={g.key} aria-label={g.title}>
          <h3>{g.title}</h3>
          {g.lanes.map((l) => <Lane key={`${l.system}|${l.code}`} lane={l} x={scale.x} />)}
        </section>
      ))}
    </>
  );
}

// The groups that are switched on, with only their active lanes when asked.
export function shownGroups(groups, off, activeOnly) {
  return groups.filter((g) => !off.has(g.key))
    .map((g) => ({ ...g, lanes: activeOnly ? g.lanes.filter((l) => l.active) : g.lanes }))
    .filter((g) => g.lanes.length);
}

// The chart's content as a table, then what has no date.
export function GanttTable({ groups }) {
  const lanes = groups.flatMap((g) => g.lanes.map((l) => ({ ...l, group: g.title })));
  const undated = lanes.filter((l) => l.undated);
  const dates = (l) => [...l.bars.map((b) => `${day(b.start)} to ${day(b.end)}`),
    ...l.ticks.map((t) => `${day(t.date)}${t.flag ? ` (${t.flag})` : ''}`)].join('; ');
  return (
    <>
      {undated.length > 0 && (
        <p className="warn">Records with no date, not on the chart: {undated
          .map((l) => `${l.meaning ?? codeText(l)} (${l.undated})`).join(', ')}.</p>
      )}
      <details>
        <summary>Show as a table</summary>
        <div className="scroll"><table>
          <thead><tr><th>Group</th><th>Element</th><th>Dates</th><th>Results</th><th>Active</th></tr></thead>
          <tbody>{lanes.map((l) => (
            <tr key={`${l.system}|${l.code}`}>
              <td>{l.group}</td><td>{l.meaning ?? codeText(l)}</td><td>{dates(l) || 'no date'}</td>
              <td>{(l.results ?? []).map((r) => `${day(r.date)}: ${resultText(r)}`).join('; ')}</td>
              <td>{l.active ?? 'not shown as active'}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </details>
    </>
  );
}

// Switches live in this view only and are not stored. "Other" starts off.
export function GanttView({ data }) {
  const [off, setOff] = useState(() => new Set(['other']));
  const [activeOnly, setActiveOnly] = useState(false);
  const toggle = (key) => setOff((was) => {
    const next = new Set(was);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const groups = shownGroups(data.groups, off, activeOnly);
  return (
    <>
      <fieldset className="switches">
        <legend>Show</legend>
        {data.groups.map((g) => (
          <label key={g.key}><input type="checkbox" checked={!off.has(g.key)} onChange={() => toggle(g.key)} /> {g.title}</label>
        ))}
      </fieldset>
      <p><label><input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} /> Active only</label>{' '}
        <small>Demo rule: a status recorded as active; a condition with no end and not resolved; anything else
          recorded in the last {data.recentDays} days of this record. Not active does not mean resolved.</small></p>
      <GanttChart groups={groups} />
      <GanttTable groups={groups} />
    </>
  );
}

export default function JourneyGantt({ batch, patient }) {
  return (
    <Load path={`/api/batches/${batch}/patients/${encodeURIComponent(patient)}/gantt`}>{(data) => (
      <>
        <h2>Gantt of contextual elements</h2>
        <p className="quiet">A bar is an episode; a tick is one date. Episodes no more than {data.gapDays} days apart
          are joined (a demo value). Red ticks are high, blue are low, from the file flag or stored range only.</p>
        <GanttView data={data} />
      </>
    )}</Load>
  );
}
