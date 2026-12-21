import { useState } from 'react';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const when = (t) => (t ? t.slice(0, 16).replace('T', ' ') : 'No date'); // the source's precision, to the minute
const SOURCES = { 'result flag': 'result flag', 'stored range': 'stored range', none: 'no flag or range' };

export function LabRows({ rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>Date</th><th className="num">Value</th><th>Unit</th><th className="num">Change</th><th>Flag</th>
        <th>Flag comes from</th>
      </tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={i}>
          <td>{when(r.time)}</td><td className="num">{r.shown ?? 'Not a number'}</td><td>{r.unit}</td>
          <td className="num">{r.change}</td><td>{r.flag}{r.status === 'entered-in-error' && ' (entered in error)'}</td>
          <td>{SOURCES[r.source]}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

function LabElement({ path, element }) {
  const [offset, setOffset] = useState(0);
  const query = new window.URLSearchParams({ system: element.system, code: element.code, offset });
  return (
    <Load path={`${path}?${query}`}>{({ total, rows }) => (
      <>
        <p>Showing {offset + 1} to {offset + rows.length} of {count(total, 'data points')}, newest first.</p>
        <LabRows rows={rows} />
        {total > rows.length && (
          <p>
            <button type="button" disabled={!offset} onClick={() => setOffset(offset - 200)}>Newer</button>{' '}
            <button type="button" disabled={offset + rows.length >= total} onClick={() => setOffset(offset + 200)}>Older</button>
          </p>
        )}
      </>
    )}</Load>
  );
}

export default function Labs({ batch, patient }) {
  const [chosen, setChosen] = useState(0);
  const path = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/labs`;
  return (
    <Load path={path}>{({ elements }) => {
      if (!elements.length) return <p>No observations recorded for this patient.</p>;
      return (
        <>
          <h2>Labs</h2>
          <p><label>Observation{' '}
            <select value={chosen} onChange={(e) => setChosen(Number(e.target.value))}>
              {elements.map((e, i) => (
                <option key={`${e.system}|${e.code}`} value={i}>
                  {e.meaning ?? codeText(e)} ({count(e.dataPoints, 'data points')})
                </option>
              ))}
            </select>
          </label></p>
          <p className="quiet">No default ranges are applied, because none has been reviewed.</p>
          <LabElement key={chosen} path={path} element={elements[chosen]} />
        </>
      );
    }}</Load>
  );
}
