import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const line = (e) => `${e.meaning ?? codeText(e)}${e.what === 'recorded' ? '' : `, ${e.what}`} (${e.timeKind} date)`;

export function Nodes({ nodes }) {
  if (!nodes.length) return <p>No dated conditions, medicines or procedures.</p>;
  return (
    <ol className="nodes">{nodes.map((n) => (
      <li key={n.time}>
        <strong>{n.time.slice(0, 16).replace('T', ' ')}</strong>{' '}
        {n.count === 1 ? line(n.events[0]) : (
          <details>
            <summary>{count(n.count, 'events')}</summary>
            <ul>{n.events.map((e, i) => <li key={i}>{line(e)}</li>)}</ul>
          </details>
        )}
      </li>
    ))}</ol>
  );
}

export default function Events({ batch, patient }) {
  return (
    <Load path={`/api/batches/${batch}/patients/${encodeURIComponent(patient)}/events`}>{({ nodes }) => (
      <>
        <h2>Events</h2>
        <p className="quiet">Clinical conditions, pregnancy, medicines and procedures. Events with the same time are folded.</p>
        <Nodes nodes={nodes} />
      </>
    )}</Load>
  );
}
