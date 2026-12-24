// The statistical and ML methods, run on a whole batch (plan sections 27 to 29). Exploratory only.
import { useState } from 'react';
import { handoff } from './element-links.jsx';
import { KINDS, MethodRun } from './method-job.jsx';
import { SequenceView } from './SequenceView.jsx';

function Sequences({ batch }) {
  const [form, setForm] = useState({ timeKind: 'onset', least: 10, maxLength: 3, maxGap: 36500 });
  const set = (key, value) => setForm({ ...form, [key]: value });
  const number = (key, text, min, max) => (
    <label>{text}{' '}<input type="number" min={min} max={max} value={form[key]}
      onChange={(e) => set(key, Number(e.target.value))} /></label>
  );
  // A found order is only a draft until it is run on another batch (ND-35).
  const draft = (result) => (steps) => {
    const [a, ...rest] = steps.map(({ system, code }) => ({ system, code }));
    const b = rest.pop();
    handoff.set('pattern', { batch, definition: { a, ...(rest.length && { via: rest }), b, windowDays: Math.min(result.settings.maxGap, 365) } });
    location.hash = `/${batch}/patterns`;
  };
  return (
    <section>
      <h2>Common orders (sequence mining)</h2>
      <p className="filters">
        <label>Kind of date{' '}<select value={form.timeKind} onChange={(e) => set('timeKind', e.target.value)}>
          {Object.entries(KINDS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select></label>
        {number('least', 'Least patients', 5, 100000)}
        {number('maxLength', 'Longest order', 2, 4)}
        {number('maxGap', 'Largest gap, days', 1, 36500)}
      </p>
      <MethodRun batch={batch} method="sequences" label="Find common orders" settings={() => form}
        View={({ result }) => <SequenceView result={result} onDraft={draft(result)} />} />
    </section>
  );
}

export default function Mining({ batch }) {
  return (
    <>
      <p className="quiet">Leads to check, never proof, cause or advice. Small groups stay hidden.</p>
      <Sequences batch={batch} />
    </>
  );
}
