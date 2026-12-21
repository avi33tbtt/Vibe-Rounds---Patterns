import { useEffect, useState } from 'react';
import { call } from './api.js';
import Import from './Import.jsx';

const stamp = () => String(Date.now()).slice(-8);

// Loads demo data or FHIR files, and follows the import until it ends.
export default function Data({ onDone }) {
  const [job, setJob] = useState();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const busy = !!job || status === 'Sending…';
  const fail = (failure) => { setJob(undefined); setStatus(''); setError(failure.message); };
  const send = (batchName, bundle) => call('/api/batches', { dataKind: 'synthetic', batchName, bundle })
    .then((r) => { setStatus('Importing…'); setJob({ id: r.job, batch: r.batch }); }, fail);
  const begin = () => { setError(''); setStatus('Sending…'); };
  const demo = () => { begin(); call('/api/demo-bundle', {}).then(({ bundle }) => send(`demo_${stamp()}`, bundle), fail); };
  useEffect(() => {
    if (!job) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ ...job });
      setJob(undefined);
      const problems = next.result?.problems ?? ['The import did not finish'];
      if (problems.length) { setStatus(''); return setError(problems.join('. ')); }
      setStatus('Imported.');
      return onDone(job.batch);
    }, fail), 800);
    return () => window.clearTimeout(timer);
  }, [job]);

  return (
    <>
      <div className="cards">
        <section className="card">
          <h2>Try with demo data</h2>
          <p>120 invented patients with conditions, medicines and lab results.</p>
          <button type="button" className="primary" onClick={demo} disabled={busy}>Load demo data</button>
        </section>
        <section className="card">
          <h2>Upload FHIR files</h2>
          <p>One file or many, or a whole folder. <strong>Synthetic data only.</strong></p>
          <Import onDone={onDone} />
        </section>
      </div>
      {status && <p role="status" className="notice">{status}</p>}
      {error && <p className="warn" role="alert">{error}</p>}
    </>
  );
}
