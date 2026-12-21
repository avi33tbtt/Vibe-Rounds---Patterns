import { useEffect, useState } from 'react';
import { call } from './api.js';

const stamp = () => String(Date.now()).slice(-8);

// Loads demo data or a FHIR Bundle file, and follows the import until it ends.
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
  const upload = (event) => {
    event.preventDefault();
    const { file, name } = event.target.elements;
    begin();
    file.files[0].text()
      .then((text) => JSON.parse(text))
      .then((bundle) => send(name.value, bundle), () => fail(new Error('That file is not JSON')));
  };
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
          <h2>Upload a FHIR Bundle</h2>
          <p>JSON, up to 5 MB and 5000 entries. <strong>Synthetic data only.</strong></p>
          <form className="sign-in" onSubmit={upload}>
            <label>Batch name<input name="name" maxLength="30" required /></label>
            <label>File<input name="file" type="file" accept=".json,application/json" required /></label>
            <label className="check"><input type="checkbox" required /> This file holds no real patient data</label>
            <button className="primary" disabled={busy}>Import</button>
          </form>
        </section>
      </div>
      {status && <p role="status" className="notice">{status}</p>}
      {error && <p className="warn" role="alert">{error}</p>}
    </>
  );
}
