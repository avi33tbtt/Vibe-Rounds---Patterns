import { useEffect, useState } from 'react';
import { call } from './api.js';
import { codeText } from './words.js';

const VALUES = { sex: ['female', 'male', 'other', 'unknown'], age: ['under 40', '40 to 64', '65 and over', 'unknown'] };
const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;

// Choose one filter for the whole tab (row P15.8). onApply gets the filter the API reads, or null.
export function FilterBar({ elements, filter, onApply }) {
  const [by, setBy] = useState('');
  const [value, setValue] = useState('');
  const element = elements.find((e) => key(e) === value);
  let chosen = null;
  if (VALUES[by]?.includes(value) || (by === 'year' && /^\d{4}$/.test(value))) chosen = { by, value };
  if (by === 'element' && element) chosen = { by, system: element.system, code: element.code };
  const options = by === 'element' ? elements.map((e) => [key(e), `${name(e)} (${codeText(e)})`])
    : (VALUES[by] ?? []).map((v) => [v, v]);
  return (
    <>
      <p>
        <label>Filter by{' '}
          <select value={by} onChange={(e) => { setBy(e.target.value); setValue(''); }}>
            <option value="">nothing</option><option value="sex">sex</option><option value="age">age band</option>
            <option value="year">year</option><option value="element">element</option>
          </select>
        </label>{' '}
        {by === 'year' && <input aria-label="Year" inputMode="numeric" size="4" maxLength="4" value={value}
          onChange={(e) => setValue(e.target.value)} />}
        {by && by !== 'year' && (
          <select aria-label="Value" value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">Pick one</option>
            {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
          </select>
        )}{' '}
        <button type="button" disabled={by !== '' && !chosen} onClick={() => onApply(chosen)}>Apply</button>
      </p>
      <p role="status">{filter ? <strong>Filtered: {describe(filter, elements)}</strong> : 'Showing the whole batch.'}</p>
      {filter && (
        <p className="quiet">
          The filter picks patients, and all their records are counted. Comparing filtered with unfiltered counts can
          narrow down small groups, so do not share the two side by side.
        </p>
      )}
    </>
  );
}

function describe(filter, elements) {
  if (filter.by !== 'element') return `${filter.by === 'age' ? 'age band' : filter.by} ${filter.value}`;
  const found = elements.find((e) => key(e) === key(filter));
  return `patients with ${found ? name(found) : codeText(filter)}`;
}

// The condition, treatment and observation tables under a filter; codes go in the body, not the address.
export function FilteredTables({ batch, filter, reveal, children }) {
  const [state, setState] = useState({});
  useEffect(() => {
    let current = true;
    call(`/api/batches/${batch}/population/conditions-treatments`, { filter, reveal }).then(
      (data) => current && setState({ data }), (error) => current && setState({ error }));
    return () => { current = false; };
  }, []);
  if (state.error) return <p className="warn" role="alert">{state.error.message}.</p>;
  return state.data ? children(state.data) : <p className="quiet">Loading…</p>;
}
