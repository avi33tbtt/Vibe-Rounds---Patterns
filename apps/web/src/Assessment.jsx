import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';

// What is known before sending: that AI is off, or what will be sent and when it will add little (R10).
export function AskPanel({ check, onSend, sending }) {
  if (!check.ready) return <p className="quiet">AI is off or not set up. An admin can change this under AI settings.</p>;
  return (
    <>
      <p className="quiet">Only names, codes and masked counts are sent, never patient rows.</p>
      {check.warnings.map((warning) => <p key={warning} className="warn">{warning}</p>)}
      <button type="button" onClick={onSend} disabled={sending}>{sending ? 'Asking…' : 'Send to the model'}</button>
    </>
  );
}

// A reply is always labelled unverified and changes no status (ND-3). A raw reply is shown as plain text.
export function AssessmentResult({ result }) {
  if (!result.ok) {
    return (
      <>
        <p className="warn" role="alert">{result.error}</p>
        {result.raw && <details><summary>Show the raw reply</summary><pre className="scroll">{result.raw}</pre></details>}
      </>
    );
  }
  const { verdict, summary, caveats } = result.assessment;
  return (
    <section>
      <h4>AI assessment, unverified: {verdict}</h4>
      <p>{summary}</p>
      <ul>{caveats.map((caveat) => <li key={caveat}>{caveat}</li>)}</ul>
      <p className="quiet">From {result.model}. Not a clinical finding. It does not change the review or the label.</p>
    </section>
  );
}

export default function Assessment({ pattern, run }) {
  const path = `/api/patterns/${pattern}/runs/${run}/assessment`;
  const [job, setJob] = useState();
  const [result, setResult] = useState();
  const fail = (failure) => { setJob(undefined); setResult({ ok: false, error: failure.message }); };
  const send = () => {
    setResult(undefined);
    setJob({});
    call(path, {}).then((r) => setJob({ id: r.job }), fail);
  };
  // Asks about the job once a second until it ends.
  useEffect(() => {
    if (!job?.id) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ id: next.id });
      setJob(undefined);
      return setResult(next.result ?? { ok: false, error: 'The request did not finish. Nothing was kept.' });
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job]);

  return (
    <div>
      <Load path={path}>{(check) => <AskPanel check={check} onSend={send} sending={!!job} />}</Load>
      {result && <AssessmentResult result={result} />}
    </div>
  );
}
