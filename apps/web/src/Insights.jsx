import { useEffect, useState } from 'react';
import { call } from './api.js';
import { codeText, count } from './words.js';

// Insights on the Elements tab (plan section 14). The address keeps the match and the ticked codes only,
// never patient ids.
export const MOST_TICKED = 50;
export const keyOf = ({ system, code }) => `${system}|${code}`;

export function toHash(batch, mode, keys) {
  const base = `#/${batch}/elements`;
  return keys.length ? [base, mode, ...keys.map(encodeURIComponent)].join('/') : base;
}

export function fromHash(hash) {
  const [, , , mode, ...keys] = hash.split('/');
  try {
    return { mode: mode === 'any' ? 'any' : 'both', keys: keys.map(decodeURIComponent).slice(0, MOST_TICKED) };
  } catch {
    return { mode: 'both', keys: [] }; // a hand-edited address that does not decode
  }
}

export function PatientIds({ batch, result: { total, offset, patientIds }, onPage }) {
  const end = offset + patientIds.length;
  return (
    <>
      <p className="totals">{count(total, 'patients')}</p>
      <ul>{patientIds.map((id) => (
        <li key={id}><a href={`#/${batch}/patients/${encodeURIComponent(id)}`}>{id}</a></li>
      ))}</ul>
      {total > patientIds.length && (
        <p>
          Showing {offset + 1} to {end}.{' '}
          <button type="button" disabled={!offset} onClick={() => onPage(Math.max(0, offset - 200))}>Previous</button>{' '}
          <button type="button" disabled={end >= total} onClick={() => onPage(end)}>Next</button>
        </p>
      )}
    </>
  );
}

// POSTs a body; a slow answer for an earlier body is dropped.
function usePost(path, body) {
  const text = JSON.stringify(body);
  const [state, setState] = useState({});
  useEffect(() => {
    let current = true;
    call(path, JSON.parse(text)).then(
      (data) => current && setState({ path, text, data }),
      (error) => current && setState({ path, text, error }),
    );
    return () => { current = false; };
  }, [path, text]);
  return state.path === path && state.text === text ? state : {};
}

function Answer({ state: { data, error }, children }) {
  if (error) return <p className="warn" role="alert">{error.message}.</p>;
  return data ? children(data) : <p className="quiet">Loading…</p>;
}

// Every item is ticked until unticked. onChange gets the unticked ones, as system and code.
export function Comorbidities({ items, excluded, onChange }) {
  if (!items.length) return <p>No other diagnoses or findings are recorded for these patients.</p>;
  const out = new Set(excluded.map(keyOf));
  const without = (list) => list.map(({ system, code }) => ({ system, code }));
  return (
    <fieldset className="filters">
      <legend>Unticking one removes the patients who have it</legend>
      <p>
        <button type="button" onClick={() => onChange([])}>Select all</button>{' '}
        <button type="button" onClick={() => onChange(without(items))}>Unselect all</button>
      </p>
      {items.map((item) => (
        <label key={keyOf(item)}>
          <input type="checkbox" checked={!out.has(keyOf(item))}
            onChange={() => onChange(without(out.has(keyOf(item))
              ? excluded.filter((e) => keyOf(e) !== keyOf(item)) : [...excluded, item]))} />
          {' '}{item.meaning ?? codeText(item)} <small>({item.class}, {count(item.patients, 'patients')})</small>
        </label>
      ))}
    </fieldset>
  );
}

function Remaining({ batch, body }) {
  const [offset, setOffset] = useState(0);
  const state = usePost(`/api/batches/${batch}/insights/patients`, { ...body, offset });
  return <Answer state={state}>{(data) => <PatientIds batch={batch} result={data} onPage={setOffset} />}</Answer>;
}

// The unticked comorbidities are kept here, in memory only, and start empty for each new choice.
function Matching({ batch, selected, mode }) {
  const [excluded, setExcluded] = useState([]);
  const state = usePost(`/api/batches/${batch}/insights/comorbidities`, { selected, mode });
  return (
    <>
      <h3>Comorbidities</h3>
      <Answer state={state}>{({ matched, comorbidities }) => (
        <>
          <p>Recorded for the {count(matched, 'patients')} who match, before this filter.</p>
          <Comorbidities items={comorbidities} excluded={excluded} onChange={setExcluded} />
        </>
      )}</Answer>
      <h3>Patient ids</h3>
      {/* A changed filter starts again at the first page. */}
      <Remaining key={JSON.stringify(excluded)} batch={batch} body={{ selected, mode, excluded }} />
    </>
  );
}

export function Insights({ batch, selected, mode, onMode, onClear }) {
  return (
    <section>
      <h2>Insights</h2>
      {!selected.length ? <p>Tick one or more elements in the table below to list the patients who have them.</p> : (
        <>
          <fieldset className="filters">
            <legend>Match</legend>
            {[['both', 'Both: every ticked element'], ['any', 'Any: at least one']].map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="match" checked={mode === value} onChange={() => onMode(value)} /> {label}
              </label>
            ))}
          </fieldset>
          <p>
            {count(selected.length, 'elements')} ticked (at most {MOST_TICKED}).{' '}
            <button type="button" onClick={onClear}>Clear ticks</button>
          </p>
          {/* A new choice starts again with every comorbidity ticked. */}
          <Matching key={JSON.stringify([selected, mode])} batch={batch} selected={selected} mode={mode} />
        </>
      )}
    </section>
  );
}
