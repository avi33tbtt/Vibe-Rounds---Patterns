import { useEffect, useState } from 'react';
import { call } from './api.js';
import CountPatients from './CountPatients.jsx';
import { shown as marked } from './PopulationPairs.jsx';
import { ElementLinks } from './element-links.jsx';
import { Count } from './Explore.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const flagged = (row, value = row.patients) => marked(row.small, value ?? 'Hidden', '<5');
const percent = (x) => (x === null ? 'Hidden' : `${Math.round(x * 100)}%`);

// head: column titles; the first column is text, the rest numbers. rows: [key, ...cells].
function Table({ head, rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr>{head.map((h, i) => <th key={h} className={i ? 'num' : undefined}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(([id, first, ...cells]) => (
        <tr key={id}><td>{first}</td>{cells.map((c, i) => <td key={head[i + 1]} className="num">{c}</td>)}</tr>
      ))}</tbody>
    </table></div>
  );
}

function Split({ title, rows }) {
  return <Table head={[title, 'Patients']} rows={rows.map((r) => [r.name, r.name, flagged(r)])} />;
}

function Also({ title, label, rows, empty }) {
  return (
    <>
      <h3>{title}</h3>
      {rows.length ? (
        <Table head={[label, 'Patients', 'Share of these', 'Share of everyone']}
          rows={rows.map((e) => [key(e), name(e), flagged(e), percent(e.share), percent(e.baseRate)])} />
      ) : <p>{empty}</p>}
    </>
  );
}

function Values({ values: { units, hiddenUnits, range } }) {
  if (!units.length && !hiddenUnits && !range) return null;
  return (
    <>
      <h3>Values</h3>
      {units.length > 0 && (
        <Table head={['Unit', 'Patients', '5th from lowest', 'Median', '5th from highest']}
          rows={units.map((u) => [u.unit ?? '', u.unit ?? 'No unit', flagged(u), u.low, u.median, u.high])} />
      )}
      {hiddenUnits > 0 && <p className="quiet">Units with fewer than 20 patients are not shown: {hiddenUnits}.</p>}
      <p className="quiet">Each patient gives their median in each unit. Units are not converted.</p>
      {range ? (
        <p>Of {marked(range.small, range.judged, '<5')} patients with a result the source flagged or gave a range for: any result above
          range {flagged(range.above)} ({percent(range.above.share)}), any result below range
          {' '}{flagged(range.below)} ({percent(range.below.share)}).</p>
      ) : <p className="quiet">Range shares are hidden, or the source gave no flag or range.</p>}
    </>
  );
}

export function DetailView({ result }) {
  const { element, patients } = result;
  if (patients === '<5') return <p>Fewer than 5 patients have {name(element)}, so nothing is shown.</p>;
  return (
    <>
      <p>Patients with {name(element)}: {flagged(result)}</p>
      <Split title="Age" rows={result.age} />
      <Split title="Sex" rows={result.sex} />
      <Also title="Goes with" label="Diagnosis or finding" rows={result.goesWith}
        empty="Nothing can be listed without giving away a count under 5." />
      <Also title="Treatments" label="Treatment or procedure" rows={result.treatments}
        empty="Nothing can be listed without giving away a count under 5." />
      <h3>Records per year</h3>
      <Split title="Year" rows={result.years} />
      <Values values={result.values} />
      <p className="quiet">
        Recorded at any time, not in any order, and not cause. An element that is not listed is not absent. Age is
        at each patient’s latest record.
      </p>
    </>
  );
}

// A count with hidden values asked for (ND-57). The finished job keeps the masked result; the shown one is read
// once and held by this component only.
export function ShownCount({ batch, path, body, label, Result }) {
  const [job, setJob] = useState();
  const [result, setResult] = useState();
  const [error, setError] = useState('');
  const fail = (failure) => { setJob(undefined); setError(failure.message); };
  const start = () => {
    setError('');
    setResult(undefined);
    setJob({});
    call(`/api/batches/${batch}/${path}`, { ...body, reveal: true }).then((r) => setJob({ id: r.job }), fail);
  };
  useEffect(() => {
    if (!job?.id) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ id: job.id });
      if (next.state !== 'done') return fail(new Error(`The count ${next.state === 'failed' ? 'failed' : 'was cancelled'}`));
      return call(`/api/batches/${batch}/population/shown/${job.id}`).then((read) => { setJob(undefined); setResult(read); }, fail);
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job]);
  return (
    <>
      {job ? (
        <p role="status">Counting.{' '}
          {job.id && <button type="button" onClick={() => call(`/api/jobs/${job.id}/cancel`, {}).catch(fail)}>Cancel</button>}</p>
      ) : <p><button type="button" className="primary" onClick={start}>{label}</button></p>}
      {error && <p className="warn" role="alert">{error}. Try again.</p>}
      {result && <Result result={result} batch={batch} />}
    </>
  );
}

// Pick one element and count it (rows P12.18a to c). Only the code is sent.
export default function ElementDetail({ batch, elements, filter, reveal, chosen, onChoose }) {
  const choices = elements.filter((e) => e.code);
  const element = choices.find((e) => key(e) === chosen);
  return (
    <>
      <h2 id="element-detail">Element detail</h2>
      <p><label>Element{' '}
        <select value={chosen} onChange={(e) => onChoose(e.target.value)}>
          <option value="">Pick one</option>
          {choices.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      {element && <ElementLinks batch={batch} element={element}
        similar={!['treatment', 'procedure', 'investigation'].includes(element.kind)} />}
      {element && (reveal
        ? <ShownCount key={chosen} batch={batch} path="population/element" label="Show detail with hidden values"
            body={{ system: element.system, code: element.code, filter }} Result={DetailView} />
        : <Count key={chosen} batch={batch} element={element} extra={{ filter }} kind="population/element" label="Show detail" Result={DetailView} />)}
      {element && (
        <CountPatients key={`${chosen}|${JSON.stringify(filter)}`} batch={batch}
          ask={{ element: { system: element.system, code: element.code }, ...(filter && { filter }) }}
          label="List the patients who have it" />
      )}
    </>
  );
}
