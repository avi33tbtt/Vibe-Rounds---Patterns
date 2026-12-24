// Runs one method as a job and shows it with the given view (rows P27.4 on). The last saved run is shown at once.
import { useEffect, useState } from 'react';
import { call } from './api.js';

const same = (saved, asked) => Object.entries(saved).every(([key, value]) => JSON.stringify(asked[key]) === JSON.stringify(value));

export function MethodRun({ batch, method, settings, label, View }) {
  const path = `/api/batches/${batch}/methods/${method}`;
  const [job, setJob] = useState();
  const [result, setResult] = useState();
  const [error, setError] = useState('');
  const fail = (failure) => { setJob(undefined); setError(failure.message); };
  useEffect(() => { call(`${path}/runs`).then(({ runs }) => setResult((now) => now ?? runs.find((r) => same(r.result.settings, settings()))?.result), fail); }, []);
  useEffect(() => {
    if (!job) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ id: job.id });
      if (next.state !== 'done') return fail(new Error(next.error ?? 'The run was cancelled'));
      setJob(undefined);
      return setResult(next.result);
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job]);
  const start = () => {
    setError('');
    setResult(undefined);
    call(path, settings()).then((r) => setJob({ id: r.job }), fail);
  };
  return (
    <>
      {job ? (
        <p role="status">Working.{' '}
          <button type="button" onClick={() => call(`/api/jobs/${job.id}/cancel`, {}).catch(fail)}>Cancel</button></p>
      ) : <p><button type="button" className="primary" onClick={start}>{label}</button></p>}
      {error && <p className="warn" role="alert">{error}. Try again.</p>}
      {result && <View result={result} batch={batch} />}
    </>
  );
}

export const KINDS = { onset: 'Onset', effective: 'Effective (when it happened)', recorded: 'Date recorded', encounter: 'Encounter' };
