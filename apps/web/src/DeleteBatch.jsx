// Delete a batch: the plan first, then the name typed back (ND-23).
import { useState } from 'react';
import { call } from './api.js';

function Row({ batch, onDeleted }) {
  const [plan, setPlan] = useState();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fail = (failure) => { setBusy(false); setError(failure.message); };
  const ask = () => { setError(''); call(`/api/batches/${batch.id}/delete-plan`).then(setPlan, fail); };
  const remove = () => {
    setError('');
    setBusy(true);
    call(`/api/batches/${batch.id}/delete`, { confirm: typed }).then(onDeleted, fail);
  };
  return (
    <li>
      {batch.name}{' '}
      {!plan ? <button type="button" onClick={ask}>Delete…</button> : (
        <>
          <p className="warn">This removes {plan.patients} patients and {plan.records} records for good.
            {' '}{plan.evidenceKept} saved evidence runs stay.</p>
          <p><label>Type <strong>{plan.name}</strong> to confirm{' '}
            <input value={typed} onChange={(e) => setTyped(e.target.value)} /></label>{' '}
            <button type="button" disabled={busy || typed !== plan.name} onClick={remove}>Delete for good</button>{' '}
            <button type="button" disabled={busy} onClick={() => { setPlan(); setTyped(''); }}>Keep it</button></p>
        </>
      )}
      {error && <p className="warn" role="alert">{error}</p>}
    </li>
  );
}

export function DeleteBatches({ batches, onDeleted }) {
  if (!batches.length) return null;
  return (
    <section className="card">
      <h2>Delete a batch</h2>
      <ul>{batches.map((b) => <Row key={b.id} batch={b} onDeleted={onDeleted} />)}</ul>
    </section>
  );
}
