// The statistical and ML methods, run on a whole batch (plan sections 27 to 29). Exploratory only.
import { useState } from 'react';
import { handoff } from './element-links.jsx';
import { KINDS, MethodRun } from './method-job.jsx';
import { CoxView } from './CoxView.jsx';
import { CurveCompare } from './CurveCompare.jsx';
import { Load } from './Load.jsx';
import { PathwayMap } from './PathwayMap.jsx';
import { Prediction } from './Prediction.jsx';
import { PatientGroups } from './PatientGroups.jsx';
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

function Curves({ batch, elements }) {
  const [form, setForm] = useState({ timeKind: 'onset', from: '', to: '', group: '' });
  const choices = elements.filter((e) => e.code && e.meaning);
  const pick = (key, text) => (
    <label>{text}{' '}<select value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
      {key === 'timeKind' ? Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)
        : [<option key="" value="">Choose</option>, ...choices.map((e) => (
          <option key={`${e.system}|${e.code}`} value={`${e.system}|${e.code}`}>{e.meaning}</option>))]}
    </select></label>
  );
  const ready = new Set([form.from, form.to, form.group].filter(Boolean)).size === 3;
  return (
    <section>
      <h2>Time until a record, two groups</h2>
      <p className="filters">{pick('from', 'Start at')}{pick('to', 'Until')}{pick('group', 'Split by')}{pick('timeKind', 'Kind of date')}</p>
      {ready ? <MethodRun key={JSON.stringify(form)} batch={batch} method="survival-compare" label="Compare curves"
        settings={() => form} View={CurveCompare} />
        : <p className="quiet">Choose three different elements.</p>}
    </section>
  );
}

const keyOf = (e) => `${e.system}|${e.code}`;

function CoxModel({ batch, elements }) {
  const [form, setForm] = useState({ timeKind: 'onset', from: '', to: '', one: '', two: '', three: '' });
  const choices = elements.filter((e) => e.code && e.meaning);
  const pick = (key, text) => (
    <label>{text}{' '}<select value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}>
      <option value="">None</option>
      {choices.map((e) => <option key={keyOf(e)} value={keyOf(e)}>{e.meaning}</option>)}
    </select></label>
  );
  const covariates = [form.one, form.two, form.three].filter(Boolean);
  const keys = [form.from, form.to, ...covariates];
  const ready = form.from && form.to && covariates.length && new Set(keys).size === keys.length;
  const settings = { timeKind: form.timeKind, from: form.from, to: form.to, covariates };
  return (
    <section>
      <h2>Time until a record, several factors (Cox)</h2>
      <p className="filters">{pick('from', 'Model from')}{pick('to', 'Outcome')}{pick('one', 'Factor 1')}{pick('two', 'Factor 2')}{pick('three', 'Factor 3')}
        <label>Dates used{' '}<select value={form.timeKind} onChange={(e) => setForm({ ...form, timeKind: e.target.value })}>
          {Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></label></p>
      {ready ? <MethodRun key={JSON.stringify(settings)} batch={batch} method="cox" label="Fit model"
        settings={() => settings} View={CoxView} />
        : <p className="quiet">Choose a start, an outcome and at least one factor, all different.</p>}
    </section>
  );
}

export default function Mining({ batch }) {
  return (
    <>
      <p className="quiet">Leads to check, never proof, cause or advice. Small groups stay hidden.</p>
      <Sequences batch={batch} />
      <PathwayMap batch={batch} />
      <PatientGroups batch={batch} />
      <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => <><Curves batch={batch} elements={elements} /><CoxModel batch={batch} elements={elements} /><Prediction batch={batch} elements={elements} /></>}</Load>
    </>
  );
}
