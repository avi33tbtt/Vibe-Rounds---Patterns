// Save a similar view, open or compare saved ones, and draft a pattern from one (row P13.18).
import { useState } from 'react';
import { call } from './api.js';
import { Count } from './Explore.jsx';
import { Load } from './Load.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${Math.round(x * 100)}%`;
const side = ({ system, code }) => ({ system, code });

// A saved request, back as what the form holds. Names come from the batch's elements.
export function stateOf({ mode, k, split, features }, elements) {
  const named = (e) => ({ ...side(e), meaning: elements.find((x) => key(x) === key(e))?.meaning ?? null });
  const chips = features.flatMap((f) => {
    if (f.lens === 'profile') return f.elements.map(named);
    if (f.lens === 'diagnosis') return [{ ...named(f), ...(f.exclude && { exclude: true }), ...(f.require && { require: true }) }];
    if (f.labs) return [{ ...f, labs: f.labs.map(named) }];
    if (f.elements) return [{ ...f, elements: f.elements.map(named) }];
    return [f.code ? { ...f, meaning: named(f).meaning } : f];
  });
  const profile = features.find((f) => f.lens === 'profile');
  return {
    chips, mode: profile ? 'profile' : mode, k: k ?? 2, overlap: profile ? Math.round((profile.overlap ?? 0.5) * 100) : 50,
    splitBy: split ? JSON.stringify([split.by, ...(split.system ? [split.system, split.code] : [])]) : '',
  };
}

// The steps a view can start a pattern with: its order of two or more, or one element it asks for.
export function startsOf(chips) {
  return chips.filter((c) => !c.exclude).flatMap((c) => {
    if (c.lens === 'sequence') return [{ steps: c.elements, within: c.within }];
    return !c.lens || c.lens === 'treatment' ? [{ steps: [c] }] : [];
  });
}

export function patternOf(start, next, foundIn) {
  const steps = [...start.steps, ...(next ? [next] : [])];
  if (steps.length < 2) return null;
  return {
    name: steps.map(name).join(' then ').slice(0, 120), foundIn,
    definition: { steps: steps.map(side), ...(start.within && { windowDays: start.within }) },
  };
}

function Draft({ batch, chips, elements }) {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState('');
  const [said, setSaid] = useState('');
  const starts = startsOf(chips);
  if (!starts.length) return <p className="quiet">A draft pattern needs a diagnosis, finding, treatment or order in the view.</p>;
  const start = starts[from] ?? starts[0];
  const next = elements.find((e) => e.code && key(e) === to);
  const pattern = patternOf(start, next, batch);
  const save = () => {
    setSaid('');
    call('/api/patterns', pattern)
      .then(() => setSaid('Saved as a draft. See Patterns.'), (failure) => setSaid(failure.message));
  };
  return (
    <>
      <p>
        <label>Draft pattern from{' '}
          <select value={from} onChange={(e) => { setFrom(Number(e.target.value)); setSaid(''); }}>
            {starts.map((s, i) => <option key={i} value={i}>{s.steps.map(name).join(' then ')}</option>)}
          </select>
        </label>{' '}
        <label>then{' '}
          <select value={to} onChange={(e) => { setTo(e.target.value); setSaid(''); }}>
            <option value="">{start.steps.length > 1 ? 'Nothing more' : 'Choose one'}</option>
            {elements.filter((e) => e.code).map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
          </select>
        </label>{' '}
        <button type="button" disabled={!pattern} onClick={save}>Save draft</button>
      </p>
      <p className="quiet">Only these steps are kept, not the rest of the view. It was found in this batch, so a run
        here is not a test. Run it on another batch.</p>
      {said && <p role="status">{said}</p>}
    </>
  );
}

// One saved group in brief, for setting two beside each other.
export function Brief({ result: { patients, batchPatients, comorbidities, treatments } }) {
  if (patients === '<5') return <p>Fewer than 5 patients match, so nothing is shown.</p>;
  const table = (title, rows) => rows.length > 0 && (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th><th className="num">Patients</th><th className="num">Share</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={key(r)}><td>{name(r)}</td><td className="num">{r.patients}</td><td className="num">{percent(r.share)}</td></tr>
      ))}</tbody>
    </table></div>
  );
  return (
    <>
      <p className="totals">{patients} of {batchPatients} patients.</p>
      {table('Diagnosis or finding', comorbidities)}
      {table('Treatment or procedure', treatments.given)}
    </>
  );
}

function Compare({ batch, views }) {
  const [chosen, setChosen] = useState(['', '']);
  return (
    <>
      <h3>Compare two saved groups</h3>
      <div className="cards">{chosen.map((id, i) => {
        const view = views.find((v) => String(v.id) === id);
        return (
          <section key={i} className="card">
            <label>Group {i + 1}{' '}
              <select value={id} onChange={(e) => setChosen(chosen.map((c, n) => (n === i ? e.target.value : c)))}>
                <option value="">Choose one</option>
                {views.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </label>
            {view && <Count key={id} batch={batch} element={{}} kind="similar-group" extra={view.request}
              label="Show group" Result={Brief} />}
          </section>
        );
      })}</div>
      <p className="quiet">A row missing on one side may be hidden, not absent. The groups can share patients.</p>
    </>
  );
}

export default function SimilarSaved({ batch, request, chips, elements, onOpen }) {
  const [title, setTitle] = useState('');
  const [said, setSaid] = useState('');
  const [saves, setSaves] = useState(0);
  const save = () => {
    setSaid('');
    call(`/api/batches/${batch}/similar-views`, { name: title, request })
      .then(() => { setTitle(''); setSaid('Saved.'); setSaves((n) => n + 1); }, (failure) => setSaid(failure.message));
  };
  return (
    <details>
      <summary>Save, compare or draft a pattern</summary>
      <p className="quiet">A saved view keeps the conditions only, never patients or results.</p>
      <p>
        <label>Name{' '}<input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></label>{' '}
        <button type="button" disabled={!title.trim() || !request} onClick={save}>Save this view</button>
      </p>
      {said && <p role="status">{said}</p>}
      <Load path={`/api/batches/${batch}/similar-views?saves=${saves}`}>{({ views }) => (
        <>
          {views.length ? (
            <ul>{views.map((v) => (
              <li key={v.id}>{v.name}{' '}<button type="button" onClick={() => onOpen(v.request)}>Open</button></li>
            ))}</ul>
          ) : <p className="quiet">None saved for this batch.</p>}
          {views.length > 1 && <Compare batch={batch} views={views} />}
        </>
      )}</Load>
      <Draft batch={batch} chips={chips} elements={elements} />
    </details>
  );
}
