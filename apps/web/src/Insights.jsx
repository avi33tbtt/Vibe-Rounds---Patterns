import { useEffect, useState } from 'react';
import { call } from './api.js';
import { CombinedCharts, InsightCharts, joinPages } from './InsightCharts.jsx';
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

// Pages are of patients, 200 at a time.
function Pager({ total, offset, shown, onPage }) {
  const end = offset + shown;
  if (total <= shown) return null;
  return (
    <p>
      Showing patients {offset + 1} to {end}.{' '}
      <button type="button" disabled={!offset} onClick={() => onPage(Math.max(0, offset - 200))}>Previous</button>{' '}
      <button type="button" disabled={end >= total} onClick={() => onPage(end)}>Next</button>
    </p>
  );
}

export function PatientIds({ batch, result: { total, offset, patientIds }, onPage }) {
  return (
    <>
      <p className="totals">{count(total, 'patients')}</p>
      <ul>{patientIds.map((id) => (
        <li key={id}><a href={`#/${batch}/patients/${encodeURIComponent(id)}`}>{id}</a></li>
      ))}</ul>
      <Pager total={total} offset={offset} shown={patientIds.length} onPage={onPage} />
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

function DataView(props) {
  return (
    <>
      <DataTable {...props} />
      <InsightCharts patientIds={props.result.patientIds} series={props.result.series} />
    </>
  );
}

const TABS = [['patients', 'Patient ids', PatientIds], ['data', 'Insights', DataView]];

// The data route answers 200 patients at a time, so the combined chart reads every page, one after another.
function AllPatients({ batch, body }) {
  const [state, setState] = useState({});
  const text = JSON.stringify(body);
  useEffect(() => {
    let current = true;
    (async () => {
      const pages = [];
      for (let offset = 0; current; offset += 200) {
        const page = await call(`/api/batches/${batch}/insights/data`, { ...JSON.parse(text), offset });
        pages.push(page);
        if (offset + 200 >= page.total) break;
      }
      if (current) setState({ data: { total: pages[0].total, series: joinPages(pages) } });
    })().catch((error) => current && setState({ error }));
    return () => { current = false; };
  }, [batch, text]);
  return <Answer state={state}>{(data) => <CombinedCharts {...data} />}</Answer>;
}

function Remaining({ batch, body, tab }) {
  const [offset, setOffset] = useState(0);
  const state = usePost(`/api/batches/${batch}/insights/${tab}`, { ...body, offset });
  const View = TABS.find(([key]) => key === tab)[2];
  return (
    <>
      <Answer state={state}>{(data) => <View batch={batch} result={data} onPage={setOffset} />}</Answer>
      {/* Outside the paged answer, so turning a page does not read everything again. */}
      {tab === 'data' && <AllPatients batch={batch} body={body} />}
    </>
  );
}

// The ids and one row per data point, by patient, then element, then time. Undated points come last.
export function DataTable({ batch, result: { total, offset, patientIds, series }, onPage }) {
  const rows = series.flatMap(({ points, ...one }) => points.map((point) => ({ ...one, ...point })))
    .sort((a, b) => a.patientId.localeCompare(b.patientId) || keyOf(a).localeCompare(keyOf(b))
      || (a.time ?? '\uffff').localeCompare(b.time ?? '\uffff'));
  const link = (id) => <a href={`#/${batch}/patients/${encodeURIComponent(id)}`}>{id}</a>;
  return (
    <>
      <p className="totals">{count(total, 'patients')}</p>
      <p>{patientIds.map((id) => <span key={id}>{link(id)} </span>)}</p>
      <Pager total={total} offset={offset} shown={patientIds.length} onPage={onPage} />
      {!rows.length ? <p>No data points for these patients.</p> : (
        <div className="scroll"><table>
          <thead><tr>
            <th>Patient</th><th>Element</th><th>Time</th><th>Kind of time</th>
            <th className="num">Value</th><th>Unit</th>
          </tr></thead>
          <tbody>{rows.map((row, i) => (
            <tr key={i}>
              <td>{link(row.patientId)}</td>
              <td>{row.meaning ?? <span className="warn">No name loaded</span>}<br /><small>{codeText(row)}</small></td>
              <td>{row.time ?? 'No date'}</td><td>{row.timeKind ?? ''}</td>
              <td className="num">{row.value ?? ''}</td><td>{row.unit ?? ''}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

// The unticked comorbidities are kept here, in memory only, and start empty for each new choice.
function Matching({ batch, selected, mode }) {
  const [excluded, setExcluded] = useState([]);
  const [tab, setTab] = useState('patients');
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
      <p>{TABS.map(([key, title]) => (
        <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{title}</button>
      ))}</p>
      {/* A changed filter or tab starts again at the first page. */}
      <Remaining key={JSON.stringify([tab, excluded])} batch={batch} tab={tab} body={{ selected, mode, excluded }} />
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
