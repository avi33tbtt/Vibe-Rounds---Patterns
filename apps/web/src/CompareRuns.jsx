import { useState } from 'react';
import { patternSteps, windowText } from './words.js';

const MOST = 4;
const percent = (x) => `${(x * 100).toFixed(1)}%`;

// The newest run of each version and batch, up to 4: what is compared until the person picks. runs: newest first.
export function firstPick(runs) {
  const newest = new Map();
  for (const run of runs) {
    const key = `${run.version}.${run.batch}`;
    if (!newest.has(key)) newest.set(key, run.id);
  }
  return [...newest.values()].slice(0, MOST);
}

// Stored runs as columns, as they were counted. A hidden count stays hidden (ND-2).
export function RunTable({ runs }) {
  const states = [...new Set(runs.flatMap((r) => Object.keys(r.result.counts)))];
  const steps = Math.max(...runs.map((r) => r.result.funnel?.length ?? 0));
  const rows = [
    ['Version', (r) => r.version],
    ['Batch', (r) => `${r.batchName ?? r.batch}${r.discovery ? ' (found here, not a test)' : ''}`],
    ['Run on', (r) => String(r.createdAt).slice(0, 10)],
    ['Steps, in order', (r) => patternSteps(r.result.definition).join(' then ')],
    ['Each step within (days)', (r) => windowText(r.result.definition)],
    ['Follow-up needed (days)', (r) => r.result.definition.minFollowUpDays],
    ['Patients with step 1', (r) => r.result.patientsWithA],
    ['Share that completed every step', (r) => (r.result.share === null ? 'hidden' : percent(r.result.share))],
    ['95% interval', (r) => (r.result.interval
      ? `${percent(r.result.interval.low)} to ${percent(r.result.interval.high)}` : 'hidden')],
    ...Array.from({ length: steps }, (_, i) => [`Patients reaching step ${i + 1}`,
      (r) => (r.result.funnel && i < r.result.funnel.length ? r.result.funnel[i] ?? 'hidden' : 'no such step')]),
    ...states.map((s) => [`Patients: ${s === 'B after A' ? 'completed every step' : s}`, (r) => r.result.counts[s] ?? 'not used']),
  ];
  return (
    <>
      <div className="scroll"><table>
        <thead><tr><th />{runs.map((r) => <th key={r.id}>Run {r.id}</th>)}</tr></thead>
        <tbody>{rows.map(([label, cell]) => (
          <tr key={label}><th>{label}</th>{runs.map((r) => <td key={r.id}>{cell(r)}</td>)}</tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">
        Versions can count different things, and batches can hold different patients, so a difference is not
        by itself a change in the patients and shows no cause.
      </p>
    </>
  );
}

export default function CompareRuns({ runs }) {
  const [picked, setPicked] = useState();
  if (runs.length < 2) return null;
  const chosen = picked ?? firstPick(runs);
  const shown = runs.filter((r) => chosen.includes(r.id));
  const toggle = (id) => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  return (
    <section>
      <h4>Compare runs side by side</h4>
      <fieldset className="filters">
        <legend>Choose 2 to {MOST} runs</legend>
        {runs.map((r) => (
          <label key={r.id}>
            <input type="checkbox" checked={chosen.includes(r.id)} onChange={() => toggle(r.id)}
              disabled={!chosen.includes(r.id) && chosen.length >= MOST} />
            {' '}Run {r.id}: version {r.version}, batch {r.batchName ?? r.batch}
          </label>
        ))}
      </fieldset>
      {shown.length >= 2 ? <RunTable runs={shown} /> : <p>Choose at least 2 runs.</p>}
    </section>
  );
}
