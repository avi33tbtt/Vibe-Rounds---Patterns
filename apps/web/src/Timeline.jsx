import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const day = (t) => t.slice(0, 10);
const ms = (t) => Date.parse(day(t));
const WIDTH = 1000;

// One lane per element on a shared time axis. A bar is an episode with a duration; a tick is one date (R3).
export function Lanes({ lanes }) {
  const times = lanes.flatMap((l) => [...l.ticks, ...l.bars.flatMap((b) => [b.start, b.end])]).map(ms);
  if (!times.length) return <p>Nothing with a date to show on a timeline.</p>;
  const from = Math.min(...times);
  const span = Math.max(...times) - from || 1;
  const x = (t) => 4 + ((ms(t) - from) / span) * (WIDTH - 8);
  const year = (t) => new Date(t).getUTCFullYear();
  return (
    <>
      <p className="axis quiet"><span>{year(from)}</span><span>{year(from + span)}</span></p>
      {lanes.map((l) => {
        const dates = [...l.bars.map((b) => `${day(b.start)} to ${day(b.end)}`), ...l.ticks.map(day)];
        return (
          <section key={`${l.system}|${l.code}`} className="lane">
            <div>{l.meaning ?? <span className="warn">No name loaded</span>} <small>{codeText(l)}, {l.class}</small></div>
            <svg viewBox={`0 0 ${WIDTH} 16`} preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" x2={WIDTH} y1="15" y2="15" className="base" />
              {l.bars.map((b) => <rect key={b.start} x={x(b.start)} y="3" height="10" width={Math.max(x(b.end) - x(b.start), 4)} />)}
              {l.ticks.map((t, i) => <line key={i} x1={x(t)} x2={x(t)} y1="1" y2="15" className="tick" />)}
            </svg>
            <details>
              <summary>{count(l.bars.length, 'bars')}, {count(l.ticks.length, 'ticks')}</summary>
              <small>{dates.join('; ')}</small>
            </details>
          </section>
        );
      })}
    </>
  );
}

export default function Timeline({ batch, patient }) {
  return (
    <Load path={`/api/batches/${batch}/patients/${encodeURIComponent(patient)}/timeline`}>{({ gapDays, lanes }) => (
      <>
        <h2>Timeline</h2>
        <p className="quiet">A bar is an episode; a tick is a single date. Episodes no more than {gapDays} days apart
          are joined. That gap is a demo value, not approved.</p>
        <Lanes lanes={lanes} />
      </>
    )}</Load>
  );
}
