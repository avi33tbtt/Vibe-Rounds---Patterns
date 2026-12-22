import { useRef, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import PatternRuns from './PatternRuns.jsx';
import { ABSENT_NOTE, codeText, stepText, windowText } from './words.js';

const label = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;
const side = (s) => `${s.system}|${s.code}`;

const stepsOf = (d) => [d.a, ...(d.via ?? []), d.b];
const elementsOf = (step) => step.anyOf ?? [step];

// What the form holds, as a definition. rows: per step { picks: ["system|code"], window: "" or days }. A step with
// several picks is "any of these"; a blank window takes the common one, and all blank sends none.
export function definitionFrom(rows, windowDays, minFollowUpDays) {
  const element = (value) => { const [system, ...code] = value.split('|'); return { system, code: code.join('|') }; };
  const later = rows.slice(1);
  return {
    steps: rows.map(({ picks }) => (picks.length > 1 ? { anyOf: picks.map(element) } : element(picks[0]))),
    windowDays: Number(windowDays), minFollowUpDays: Number(minFollowUpDays),
    ...(later.some((r) => r.window) && { stepWindows: later.map((r) => Number(r.window || windowDays)) }),
  };
}

// The patterns come as one row per version; show each pattern once with its versions.
export function PatternList({ patterns, batch, onEdit, onDelete }) {
  if (!patterns.length) return <p>No patterns yet. Define one above.</p>;
  const groups = Map.groupBy(patterns, (p) => p.id);
  return [...groups].map(([id, versions]) => (
    <section key={id}>
      <h3>{versions[0].name}</h3>
      <div className="scroll"><table>
        <thead><tr>
          <th>Version</th><th>Steps, in order</th><th className="num">Each step within (days)</th>
          <th className="num">Follow-up needed (days)</th><th>Fingerprint</th>
        </tr></thead>
        <tbody>{versions.map((v) => (
          <tr key={v.version}>
            <td>{v.version}</td>
            <td>{stepsOf(v.definition).map(stepText).join(' then ')}{v.definition.absent && <p className="quiet">{ABSENT_NOTE}</p>}</td>
            <td className="num">{windowText(v.definition)}</td><td className="num">{v.definition.minFollowUpDays}</td>
            <td><small>{v.hash.slice(0, 12)}</small></td>
          </tr>
        ))}</tbody>
      </table></div>
      {onEdit && (
        <p>
          {versions.at(-1).definition.absent
            ? <span className="quiet">Editing is off for a pattern with an absent step. </span>
            : <><button type="button" onClick={() => onEdit(versions.at(-1))}>Edit</button>{' '}</>}
          <Delete name={versions[0].name} onDelete={() => onDelete(id)} />
        </p>
      )}
      {batch && <PatternRuns batch={batch} pattern={id} versions={versions.map((v) => v.version)} />}
    </section>
  ));
}

// Asks once more before deleting.
function Delete({ name, onDelete }) {
  const [asked, setAsked] = useState(false);
  if (!asked) return <button type="button" onClick={() => setAsked(true)}>Delete</button>;
  return (
    <span role="alert">
      Delete “{name}”? It leaves your list and the registry; its stored history is kept.{' '}
      <button type="button" onClick={onDelete}>Yes, delete</button>{' '}
      <button type="button" onClick={() => setAsked(false)}>Keep it</button>
    </span>
  );
}

// Steps are chosen from the batch's elements, so a typo cannot make an empty pattern.
// editing: the latest version of the pattern being changed, or nothing for a new one.
export function PatternForm({ elements, onSave, error, editing, onCancel }) {
  const choices = elements.filter((e) => e.code);
  const next = useRef(0);
  const pick = (value) => ({ key: next.current++, value });
  const row = (values = [undefined], window = '') => ({ key: next.current++, picks: values.map(pick), window });
  const [steps, setSteps] = useState(() => (editing
    ? stepsOf(editing.definition).map((s, i) => row(elementsOf(s).map(side), editing.definition.stepWindows?.[i - 1] ?? ''))
    : [row(), row()]));
  const change = (step, picks) => setSteps(steps.map((s) => (s === step ? { ...s, picks } : s)));
  // A saved step may be missing from this batch; it stays selectable so editing does not change it.
  const known = new Set(choices.map(side));
  const saved = editing ? stepsOf(editing.definition).flatMap(elementsOf) : [];
  const missing = [...new Map(saved.map((s) => [side(s), s])).values()].filter((s) => !known.has(side(s)));
  const options = [...choices, ...missing].map((e) => <option key={side(e)} value={side(e)}>{label(e)}</option>);
  const submit = (event) => {
    event.preventDefault();
    const form = new window.FormData(event.target);
    const rows = steps.map((s) => ({ picks: form.getAll(`step-${s.key}`), window: form.get(`window-${s.key}`) }));
    onSave({ name: form.get('name'), definition: definitionFrom(rows, form.get('windowDays'), form.get('minFollowUpDays')) });
  };
  return (
    <form className="sign-in" onSubmit={submit}>
      <label>Name<input name="name" maxLength="120" defaultValue={editing?.name} required /></label>
      {steps.map((step, i) => (
        <div key={step.key}>
          {step.picks.map((p, j) => (
            <div key={p.key}>
              <label>{j ? `Or, at step ${i + 1}` : i ? `Then, step ${i + 1}` : 'First, step 1'}
                <select name={`step-${step.key}`} defaultValue={p.value} required>{options}</select></label>
              {j > 0 && (
                <button type="button" onClick={() => change(step, step.picks.filter((x) => x !== p))}>
                  Remove this choice</button>
              )}
            </div>
          ))}
          <button type="button" disabled={step.picks.length >= 20} onClick={() => change(step, [...step.picks, pick()])}>
            Add an “or” choice to step {i + 1}</button>
          {i > 0 && (
            <label>Step {i + 1} within (days), if different
              <input name={`window-${step.key}`} type="number" min="1" max="36500" defaultValue={step.window} /></label>
          )}
          {steps.length > 2 && (
            <button type="button" onClick={() => setSteps(steps.filter((s) => s !== step))}>Remove step {i + 1}</button>
          )}
        </div>
      ))}
      <button type="button" disabled={steps.length >= 50} onClick={() => setSteps([...steps, row()])}>Add a step</button>
      <label>Each step counts within (days after the one before)
        <input name="windowDays" type="number" min="1" max="36500" defaultValue={editing?.definition.windowDays ?? 90} required /></label>
      <label>Follow-up needed to say a step was not recorded (days)
        <input name="minFollowUpDays" type="number" min="1" max="36500"
          defaultValue={editing?.definition.minFollowUpDays ?? 90} required /></label>
      <button>{editing ? 'Save changes' : 'Save pattern'}</button>
      {editing && <button type="button" onClick={onCancel}>Cancel</button>}
      {error && <p className="warn" role="alert">{error}</p>}
    </form>
  );
}

export default function Patterns({ batch }) {
  const [saved, setSaved] = useState(0);
  const [editing, setEditing] = useState();
  const [error, setError] = useState('');
  const done = () => { setEditing(undefined); setSaved((n) => n + 1); };
  const fail = (failure) => setError(failure.message);
  const change = async ({ name, definition }) => {
    const base = `/api/patterns/${editing.id}`;
    try {
      await call(`${base}/versions`, { definition });
    } catch (failure) {
      if (failure.status !== 409) throw failure; // 409: the definition did not change, only maybe the name
    }
    if (name !== editing.name) await call(`${base}/name`, { name });
  };
  const save = (body) => {
    setError('');
    (editing ? change(body) : call('/api/patterns', body)).then(done, fail);
  };
  const remove = (id) => {
    setError('');
    call(`/api/patterns/${id}/delete`, {}).then(done, fail);
  };
  return (
    <>
      <p className="quiet">
        A then B then C means each step is recorded within the chosen days after the one before. It shows timing in
        these records, not a cause. Day counts are demo values, not clinically reviewed. Editing makes a new version
        and keeps the old ones.
      </p>
      <h2>{editing ? `Edit “${editing.name}”` : 'Define a pattern'}</h2>
      <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => (
        <PatternForm key={editing ? `${editing.id}.${editing.version}` : `new.${saved}`} elements={elements}
          editing={editing} onSave={save} onCancel={() => setEditing(undefined)} error={error} />
      )}</Load>
      <h2>Your patterns</h2>
      <Load path={`/api/patterns?saved=${saved}`}>{({ patterns }) => (
        <PatternList patterns={patterns} batch={batch} onDelete={remove}
          onEdit={(version) => { setError(''); setEditing(version); window.scrollTo(0, 0); }} />
      )}</Load>
    </>
  );
}
