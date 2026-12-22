import { useEffect, useState } from 'react';
import { call } from './api.js';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const ROW = 34;
const COLUMN = 230;

// The tree laid out left to right: one row for each leaf, a parent beside the middle of its parts.
function layout(tree) {
  const nodes = [];
  let rows = 0;
  const place = (node, label, depth, parent) => {
    const mine = { label, patients: node.patients, depth, parent };
    nodes.push(mine);
    const parts = [
      ...(node.branches ?? []).map((b) => [b, b.elements.map(name).join(' + ')]),
      ...(node.ends ?? []).map((e) => [e, e.end]),
      ...(node.other ? [[{ patients: node.other }, 'not listed']] : []),
    ];
    const below = parts.map(([part, text]) => place(part, text, depth + 1, mine));
    mine.y = below.length ? (below[0].y + below.at(-1).y) / 2 : (rows++) * ROW + ROW / 2;
    return mine;
  };
  place(tree, 'At the step', 0, null);
  return { nodes, height: rows * ROW, width: (Math.max(...nodes.map((n) => n.depth)) + 1) * COLUMN };
}

// Line width follows the number of patients. Every count is also written, and pooled counts stay pooled (ND-2).
export function Flow({ result }) {
  const { tree, limits } = result;
  if (tree.patients === '<5') return <p>Too few patients to show paths.</p>;
  const { nodes, height, width } = layout(tree);
  const x = (node) => node.depth * COLUMN + 4;
  return (
    <>
      <div className="scroll">
        <svg width={width} height={height} role="img" aria-label={`Paths of ${tree.patients} patients after the step`}>
          {nodes.filter((n) => n.parent).map((n, i) => (
            <path key={i} fill="none" stroke="var(--accent)" opacity=".3" strokeWidth={Math.max(1, (24 * n.patients) / tree.patients)}
              d={`M${x(n.parent) + 180},${n.parent.y} C${x(n) - 20},${n.parent.y} ${x(n.parent) + 200},${n.y} ${x(n)},${n.y}`} />
          ))}
          {nodes.map((n, i) => (
            <text key={i} x={x(n)} y={n.y} fill="var(--ink)" fontSize="12">
              <title>{n.label}</title>
              <tspan fontWeight="600">{n.patients}</tspan> {n.label.length > 24 ? `${n.label.slice(0, 23)}…` : n.label}
            </text>
          ))}
        </svg>
      </div>
      <ul className="quiet">{limits?.map((limit) => <li key={limit}>{limit}</li>)}</ul>
    </>
  );
}

// Paths after a chosen step of the steps now in the form. stamp changes with every edit, so an old picture is put
// away. Field names start "compare-" so that choosing here is not such an edit.
export default function Branches({ batch, stamp, read, count }) {
  const [step, setStep] = useState(1);
  const [asked, setAsked] = useState({});
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const current = asked.stamp === stamp;
  const running = current && !error && !['done', 'failed', 'cancelled'].includes(job?.state);
  const chosen = Math.min(step, count);
  const start = () => {
    setAsked({ stamp });
    setJob(undefined);
    setError('');
    call('/api/pattern-branches', { definition: read(), batch, step: chosen })
      .then((r) => setAsked({ stamp, id: r.job }), (failure) => setError(failure.message));
  };
  useEffect(() => {
    if (!running || !asked.id) return undefined;
    let live = true;
    const timer = window.setTimeout(() => call(`/api/jobs/${asked.id}`).then(
      (next) => live && setJob(next), (failure) => live && setError(failure.message)), 1000);
    return () => { live = false; window.clearTimeout(timer); };
  }, [asked, job, running]);

  return (
    <section>
      <label>Show the paths after
        <select name="compare-step" value={chosen} onChange={(e) => setStep(Number(e.target.value))}>
          {Array.from({ length: count }, (_, i) => <option key={i} value={i + 1}>Recorded step {i + 1}</option>)}
        </select>
      </label>
      <button type="button" onClick={start} disabled={running}>Show paths</button>
      {running && <p role="status">Following paths{job?.total ? `: part ${job.progress} of ${job.total}` : ''}…</p>}
      {current && error && <p className="warn" role="alert">{error}</p>}
      {current && (job?.state === 'failed' || job?.state === 'cancelled')
        && <p className="warn" role="alert">No paths were made. Try again.</p>}
      {current && job?.state === 'done' && <Flow result={job.result} />}
    </section>
  );
}
