import { useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { LENSES, toHash } from './investigation.js';

const key = (e) => `${e.system}|${e.code}`;
const side = (id) => {
  const [system, code] = id.split('|');
  return { system, code };
};

// Opening one is a plain link to its address, so Back works. Nothing is counted until asked for again.
export function SavedList({ batch, investigations }) {
  if (!investigations.length) return <p className="quiet">None saved for this batch.</p>;
  return (
    <ul>{investigations.map(({ id, name, createdAt, state: { element, linked, lens, mode } }) => (
      <li key={id}>
        <a href={toHash(batch, { element: key(element), linked: key(linked), lens, mode })}>{name}</a>{' '}
        <small>{LENSES[lens]}, saved {String(createdAt).slice(0, 10)}</small>
      </li>
    ))}</ul>
  );
}

// now: what is on screen, as kept in the address.
export default function Saved({ batch, now }) {
  const [title, setTitle] = useState('');
  const [said, setSaid] = useState('');
  const [saves, setSaves] = useState(0);
  const save = () => {
    setSaid('');
    call(`/api/batches/${batch}/investigations`, {
      name: title, element: side(now.element), linked: side(now.linked), lens: now.lens, mode: now.mode,
    }).then(() => { setTitle(''); setSaid('Saved.'); setSaves((n) => n + 1); }, (failure) => setSaid(failure.message));
  };
  return (
    <details>
      <summary>Saved investigations</summary>
      <p className="quiet">Keeps the elements, lens and Signal or Explore. No results are saved.</p>
      <p>
        <label>Name{' '}<input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></label>{' '}
        <button type="button" disabled={!title.trim() || !now.linked} onClick={save}>Save this view</button>
      </p>
      {said && <p role="status">{said}</p>}
      <Load path={`/api/batches/${batch}/investigations?saves=${saves}`}>
        {({ investigations }) => <SavedList batch={batch} investigations={investigations} />}
      </Load>
    </details>
  );
}
