import { useEffect, useState } from 'react';
import { call } from './api.js';
import { count } from './words.js';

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

// A slow answer for an earlier choice is dropped.
function Matching({ batch, selected, mode }) {
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState({});
  const body = JSON.stringify({ selected, mode, offset });
  useEffect(() => {
    let current = true;
    call(`/api/batches/${batch}/insights/patients`, JSON.parse(body)).then(
      (data) => current && setState({ body, data }),
      (error) => current && setState({ body, error }),
    );
    return () => { current = false; };
  }, [batch, body]);
  if (state.body !== body) return <p className="quiet">Loading…</p>;
  if (state.error) return <p className="warn" role="alert">{state.error.message}.</p>;
  return <PatientIds batch={batch} result={state.data} onPage={setOffset} />;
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
          <h3>Patient ids</h3>
          {/* A new choice starts again at the first page. */}
          <Matching key={JSON.stringify([selected, mode])} batch={batch} selected={selected} mode={mode} />
        </>
      )}
    </section>
  );
}
