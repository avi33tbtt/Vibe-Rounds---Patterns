// The patients behind a count, each linking to their page and timeline (row P10.7b, ND-36). Asked for only on a
// click, for the owner's own view; each list is audited by the server.
import { useEffect, useState } from 'react';
import { call } from './api.js';
import { count } from './words.js';

export function PatientLinks({ batch, found, onPage }) {
  const { total, offset, patients } = found;
  const page = (id) => `#/${batch}/patients/${encodeURIComponent(id)}`;
  return (
    <>
      <p>{count(total, 'patients')}{total > patients.length && `, showing ${offset + 1} to ${offset + patients.length}`}.</p>
      <ul>{patients.map((id) => (
        <li key={id}><a href={page(id)}>{id}</a> <small><a href={`${page(id)}/timeline`}>Timeline</a></small></li>
      ))}</ul>
      {total > patients.length && (
        <p>
          <button type="button" disabled={!offset} onClick={() => onPage(Math.max(0, offset - 200))}>Previous</button>{' '}
          <button type="button" disabled={offset + patients.length >= total} onClick={() => onPage(offset + 200)}>Next</button>
        </p>
      )}
      <p className="quiet">For your own view only; do not pass ids on.</p>
    </>
  );
}

// ask: the body of the request, { element, with?, filter? }. Give a key that changes with it. With "open", a
// click made elsewhere has already asked for the list.
export default function CountPatients({ batch, ask, label = 'List these patients', open = false }) {
  const [found, setFound] = useState();
  const [error, setError] = useState('');
  const load = (offset) => {
    setError('');
    call(`/api/batches/${batch}/count-patients`, { ...ask, offset }).then(setFound, (failure) => {
      setFound(undefined);
      setError(failure.message);
    });
  };
  useEffect(() => { if (open) load(0); }, []);
  return (
    <>
      {!found && <p><button type="button" onClick={() => load(0)}>{label}</button></p>}
      {error && <p className="warn" role="alert">{error}.</p>}
      {found && <PatientLinks batch={batch} found={found} onPage={load} />}
    </>
  );
}
