import { useState } from 'react';
import { Load } from './Load.jsx';
import { count } from './words.js';

export function PatientTable({ batch, patients, to = 'patients' }) {
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>Patient</th><th className="num">Records</th><th className="num">Data points</th>
        <th className="num">Elements</th>
      </tr></thead>
      <tbody>{patients.map((p) => (
        <tr key={p.patientId}>
          <td><a href={`#/${batch}/${to}/${encodeURIComponent(p.patientId)}`}>{p.patientId}</a></td>
          <td className="num">{p.records}</td><td className="num">{p.dataPoints}</td>
          <td className="num">{p.elements}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

const PAGE = 25;

export function PatientList({ batch, to }) {
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const find = (text) => { setSearch(text); setOffset(0); };
  return (
    <>
      <p><label>Find a patient ID{' '}
        <input type="search" value={search} maxLength={100} onChange={(e) => find(e.target.value)} />
      </label></p>
      <Load path={`/api/batches/${batch}/patients?limit=${PAGE}&offset=${offset}&search=${encodeURIComponent(search.trim())}`}>
        {({ total, patients }) => (
          <>
            <p className="totals">{count(total, 'patients')} {search.trim() ? 'found' : 'in this batch'}.</p>
            {patients.length > 0 && <PatientTable batch={batch} patients={patients} to={to} />}
            {total > patients.length && (
              <p>
                Showing {offset + 1} to {offset + patients.length} of {count(total, 'patients')}.{' '}
                <button type="button" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</button>{' '}
                <button type="button" disabled={offset + patients.length >= total} onClick={() => setOffset(offset + PAGE)}>Next</button>
              </p>
            )}
          </>
        )}
      </Load>
    </>
  );
}

export function PatientSummary({ batch, patient }) {
  return (
    <Load path={`/api/batches/${batch}/patients/${encodeURIComponent(patient)}`}>{(p) => (
      <p className="totals">{count(p.records, 'records')}, {count(p.dataPoints, 'data points')},
        {' '}{count(p.elements, 'elements')}.</p>
    )}</Load>
  );
}
