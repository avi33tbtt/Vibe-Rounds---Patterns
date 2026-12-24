import { handoff } from './element-links.jsx';
import { useEffect, useRef, useState } from 'react';
import { call } from './api.js';
import Branches from './Branches.jsx';
import CompareGroups from './CompareGroups.jsx';
import Discover from './Discover.jsx';
import { Load } from './Load.jsx';
import WhatNext from './NextSteps.jsx';
import PatternRuns from './PatternRuns.jsx';
import { codeText, LAB_IS, patternSteps, windowText } from './words.js';

const label = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;
const side = (s) => `${s.system}|${s.code}`;

const stepsOf = (d) => [d.a, ...(d.via ?? []), d.b];
const elementsOf = (step) => step.anyOf ?? [step];

// What the form holds, as a definition. rows: per step { picks: ["system|code"], is: [lab condition or ""], window: "" or days, absent }.
// Several picks are "any of these"; a blank window takes the common one, and all blank sends none.
export function definitionFrom(rows, windowDays, minFollowUpDays) {
  const element = (value, is) => {
    const [system, ...code] = value.split('|');
    return { system, code: code.join('|'), ...(is && { is }) };
  };
  const chosen = ({ picks, is = [] }) => {
    const list = picks.map((value, j) => element(value, is[j]));
    return list.length > 1 ? { anyOf: list } : list[0];
  };
  const later = rows.slice(1).filter((r) => !r.absent);
  return {
    steps: rows.map((r) => (r.absent ? { absent: chosen({ picks: r.picks }) } : chosen(r))),
    windowDays: Number(windowDays), minFollowUpDays: Number(minFollowUpDays),
    ...(later.some((r) => r.window) && { stepWindows: later.map((r) => Number(r.window || windowDays)) }),
  };
}

// The patterns come as one row per version; show each pattern once with its versions.
export function PatternList({ patterns, batch, onEdit, onDelete, onDuplicate }) {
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
            <td>{patternSteps(v.definition).join(' then ')}</td>
            <td className="num">{windowText(v.definition)}</td><td className="num">{v.definition.minFollowUpDays}</td>
            <td><small>{v.hash.slice(0, 12)}</small></td>
          </tr>
        ))}</tbody>
      </table></div>
      {onEdit && (
        <p>
          <button type="button" onClick={() => onEdit(versions.at(-1))}>Edit</button>{' '}
          {onDuplicate && <><button type="button" onClick={() => onDuplicate(id)}>Duplicate</button>{' '}</>}
          <Delete name={versions[0].name} onDelete={() => onDelete(id)} />
        </p>
      )}
      {batch && <PatternRuns batch={batch} pattern={id} versions={versions.map((v) => v.version)} />}
    </section>
  ));
}

export function DeletedList({ patterns, onRestore }) {
  if (!patterns.length) return <p>No deleted patterns.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>Name</th><th className="num">Versions</th><th>Deleted on</th><th /></tr></thead>
      <tbody>{patterns.map((p) => (
        <tr key={p.id}>
          <td>{p.name}</td><td className="num">{p.versions}</td><td>{p.deletedAt.slice(0, 10)}</td>
          <td><button type="button" onClick={() => onRestore(p.id)} aria-label={`Restore ${p.name}`}>Restore</button></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

// Asks once more before deleting.
export function Delete({ name, onDelete }) {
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
// editing: the latest version of the pattern being changed, or nothing for a new one. draft: a definition to start from.
export function PatternForm({ elements, batch, onSave, error, editing, draft, onCancel }) {
  const choices = elements.filter((e) => e.code);
  const next = useRef(0);
  const pick = (value, is = '') => ({ key: next.current++, value, is });
  const row = (values = [undefined], window = '', absent = false, is = []) => (
    { key: next.current++, picks: values.map((value, j) => pick(value, is[j])), window, absent });
  const isOf = (s) => elementsOf(s).map((e) => e.is);
  // A saved definition back as rows: each recorded step, then what must be absent after it.
  const rowsOf = (d) => stepsOf(d).flatMap((s, i) => [
    row(elementsOf(s).map(side), d.stepWindows?.[i - 1] ?? '', false, isOf(s)),
    ...(d.absent ?? []).filter((x) => x.after === i).map((x) => row(elementsOf(x).map(side), '', true)),
  ]);
  const [steps, setSteps] = useState(() => {
    const start = editing?.definition ?? draft;
    if (start?.first) return [row([side(start.first)]), row()];
    return start ? rowsOf(start) : [row(), row()];
  });
  // Counts up with every edit of the steps or days, so an older "what comes next" answer is put away.
  const [edit, setEdit] = useState({ stamp: 0 });
  const edited = () => setEdit((e) => ({ stamp: e.stamp + 1 }));
  const update = (nextSteps) => { setSteps(nextSteps); edited(); };
  const change = (step, picks) => update(steps.map((s) => (s === step ? { ...s, picks } : s)));
  const element = useRef(null); // the form itself
  // A saved step may be missing from this batch; it stays selectable so editing does not change it.
  const known = new Set(choices.map(side));
  const saved = editing ? [...stepsOf(editing.definition), ...(editing.definition.absent ?? [])].flatMap(elementsOf) : [];
  const missing = [...new Map(saved.map((s) => [side(s), s])).values()].filter((s) => !known.has(side(s)));
  // Only a lab (a numeric element), or a saved lab step, can be given a condition.
  const labs = new Set([...choices.filter((e) => e.numeric || e.kind === 'investigation'), ...saved.filter((e) => e.is)].map(side));
  const chosenSide = (p) => p.value ?? '';
  const options = [...choices, ...missing].map((e) => <option key={side(e)} value={side(e)}>{label(e)}</option>);
  const read = () => {
    const form = new window.FormData(element.current);
    const rows = steps.map((s) => (
      {
        picks: form.getAll(`step-${s.key}`), is: s.picks.map((p) => form.get(`is-${p.key}`) ?? ''),
        window: form.get(`window-${s.key}`), absent: s.absent,
      }));
    return definitionFrom(rows, form.get('windowDays'), form.get('minFollowUpDays'));
  };
  const submit = (event) => {
    event.preventDefault();
    onSave({ name: new window.FormData(event.target).get('name'), definition: read() });
  };
  // Adds a suggested element as the last step, with the days it was counted with, and counts again.
  const addNext = (suggested, { nextWindowDays }) => {
    const common = Number(new window.FormData(element.current).get('windowDays'));
    setSteps([...steps, row([side(suggested)], nextWindowDays === common ? '' : nextWindowDays)]);
    setEdit((e) => ({ stamp: e.stamp + 1, auto: e.stamp + 1 }));
  };
  return (
    <form className="sign-in" ref={element} onSubmit={submit}
      onChange={(e) => !/^(name$|compare-)/.test(e.target.name) && edited()}>
      <label>Name<input name="name" maxLength="120" defaultValue={editing?.name} required /></label>
      {steps.map((step, i) => (
        <div key={step.key}>
          {step.picks.map((p, j) => (
            <div key={p.key}>
              <label>{j ? `Or, at step ${i + 1}` : i ? `${step.absent ? 'Then not' : 'Then'}, step ${i + 1}` : 'First, step 1'}
                <select name={`step-${step.key}`} defaultValue={p.value ?? ''} required
                  onChange={(e) => { p.value = e.target.value; }}>
                  <option value="">Choose a condition, medicine or test</option>{options}</select></label>
              {!step.absent && labs.has(chosenSide(p)) && (
                <label>Its result must be
                  <select name={`is-${p.key}`} defaultValue={p.is} onChange={(e) => { p.is = e.target.value; }}>
                    <option value="">Any result recorded</option>
                    {Object.entries(LAB_IS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select></label>
              )}
              {j > 0 && (
                <button type="button" onClick={() => change(step, step.picks.filter((x) => x !== p))}>
                  Remove this choice</button>
              )}
            </div>
          ))}
          <button type="button" disabled={step.picks.length >= 20} onClick={() => change(step, [...step.picks, pick()])}>
            Add an “or” choice to step {i + 1}</button>
          {(i > 0 || step.absent) && (
            <label>
              <input type="checkbox" checked={step.absent}
                onChange={(e) => update(steps.map((x) => (x === step ? { ...x, absent: e.target.checked } : x)))} />
              {' '}Step {i + 1} must not be recorded
            </label>
          )}
          {i > 0 && !step.absent && (
            <label>Step {i + 1} within (days), if different
              <input name={`window-${step.key}`} type="number" min="1" max="36500" defaultValue={step.window} /></label>
          )}
          {steps.length > 2 && (
            <button type="button" onClick={() => update(steps.filter((s) => s !== step))}>Remove step {i + 1}</button>
          )}
        </div>
      ))}
      <button type="button" disabled={steps.length >= 50} onClick={() => update([...steps, row()])}>Add a step</button>
      <label>Each step counts within (days after the one before)
        <input name="windowDays" type="number" min="1" max="36500" defaultValue={editing?.definition.absent?.find((x) => x.within)?.within ?? editing?.definition.windowDays ?? draft?.windowDays ?? 90} required /></label>
      <label>Follow-up needed to say a step was not recorded (days)
        <input name="minFollowUpDays" type="number" min="1" max="36500"
          defaultValue={editing?.definition.minFollowUpDays ?? 90} required /></label>
      {batch && (
        <WhatNext batch={batch} stamp={edit.stamp} auto={edit.auto} read={read}
          onAdd={steps.length < 50 ? addNext : undefined} />
      )}
      {batch && <CompareGroups batch={batch} stamp={edit.stamp} read={read} elements={choices} />}
      {batch && <Branches batch={batch} stamp={edit.stamp} read={read} count={steps.filter((s) => !s.absent).length} />}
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
  // A chain opened from the discovered list, or one element handed over from the Population tab.
  const given = handoff.get('pattern');
  const [draft, setDraft] = useState({ stamp: 0, ...(given?.batch === batch && { definition: given.definition ?? { first: given.element } }) });
  useEffect(() => { handoff.delete('pattern'); }, []);
  const done = () => { setEditing(undefined); setDraft((d) => ({ stamp: d.stamp })); setSaved((n) => n + 1); };
  const open = (definition) => {
    setError('');
    setEditing(undefined);
    setDraft((d) => ({ stamp: d.stamp + 1, definition }));
    window.scrollTo(0, 0);
  };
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
  const duplicate = (id) => {
    setError('');
    call(`/api/patterns/${id}/duplicate`, {}).then(done, fail);
  };
  const restore = (id) => {
    setError('');
    call(`/api/patterns/${id}/restore`, {}).then(done, fail);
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
        and keeps the old ones. Above and below range come only from the file’s own flag or range; rising and falling
        are read over 3 dated results, a demo rule. “Must not be recorded” means none is in these records,
        not proof it did not happen; at the end of a pattern it is looked for within the common window.
      </p>
      <h2>{editing ? `Edit “${editing.name}”` : 'Define a pattern'}</h2>
      <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => (
        <PatternForm key={editing ? `${editing.id}.${editing.version}` : `new.${saved}.${draft.stamp}`} elements={elements} batch={batch}
          editing={editing} draft={draft.definition} onSave={save} onCancel={() => setEditing(undefined)} error={error} />
      )}</Load>
      <h2>Your patterns</h2>
      <Load path={`/api/patterns?saved=${saved}`}>{({ patterns }) => (
        <PatternList patterns={patterns} batch={batch} onDelete={remove} onDuplicate={duplicate}
          onEdit={(version) => { setError(''); setEditing(version); window.scrollTo(0, 0); }} />
      )}</Load>
      <h2>Frequent chains in this batch</h2>
      <Discover batch={batch} onOpen={open} />
      <h2>Deleted patterns</h2>
      <Load path={`/api/patterns-deleted?saved=${saved}`}>{({ patterns }) => (
        <DeletedList patterns={patterns} onRestore={restore} />
      )}</Load>
    </>
  );
}
