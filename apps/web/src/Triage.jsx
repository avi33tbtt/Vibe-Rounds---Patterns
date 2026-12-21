import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

// The cost and what is sent, said before sending (R10). Model labels sit beside the list above; none is hidden.
export function TriageAsk({ check, onSend, sending }) {
  if (!check.ready) return <p className="quiet">AI is off or not set up. An admin can change this under AI settings.</p>;
  if (!check.links) return <p className="quiet">No ranked link can be sent.</p>;
  return (
    <>
      <p>Sends {count(check.links, 'links')} to {check.model} in {count(check.calls, 'calls')}, about {check.characters} characters.
        A refused reply is asked for once more.</p>
      <p className="quiet">Only names, codes and masked counts are sent, never patient rows.</p>
      {check.unnamed > 0 && <p className="warn">{count(check.unnamed, 'links')} have no loaded name, so the model sees only a code and can say little.</p>}
      {check.leftOut > 0 && <p className="warn">{count(check.leftOut, 'links')} will not be sent.</p>}
      <button type="button" onClick={onSend} disabled={sending}>{sending ? 'Asking…' : 'Send to the model'}</button>
    </>
  );
}

// names: Map("system|code" -> name shown on screen).
export function TriageResult({ result, names }) {
  return (
    <>
      {result.error && <p className="warn" role="alert">{result.error}. Links without a label are not listed here.</p>}
      {result.links.length > 0 && (
        <div className="scroll"><table>
          <thead><tr><th>Linked element</th><th>Model label, unverified</th><th>Model reason</th></tr></thead>
          <tbody>{result.links.map((l) => (
            <tr key={`${l.system}|${l.code}`}>
              <td>{names.get(`${l.system}|${l.code}`)} ({codeText(l)})</td><td>{l.label}</td><td>{l.reason}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="quiet">The model tends to favour well-known links and can miss new ones. It has not been scored.
        Every link stays listed with its numbers. Not a clinical finding.</p>
    </>
  );
}

export default function Triage({ source, elements }) {
  const path = `/api/jobs/${source}/triage`;
  const [id, setId] = useState();
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const running = !error && !!id && (!job || job.state === 'queued' || job.state === 'running');
  const fail = (failure) => setError(failure.message);
  const names = new Map(elements.map((e) => [`${e.system}|${e.code}`, e.meaning]));
  const send = () => {
    setError('');
    setJob(undefined);
    setId(undefined);
    call(path, {}).then((r) => setId(r.job), fail);
  };
  // Asks about the job once a second until it ends.
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${id}`).then(setJob, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [id, job, running]);

  return (
    <>
      <h3>Model triage of ranked links</h3>
      <Load path={path}>{(check) => (
        <>
          <TriageAsk check={check} onSend={send} sending={running} />
          {!id && check.last && <TriageResult result={check.last} names={names} />}
        </>
      )}</Load>
      {running && (
        <p role="status">Asking{job?.total ? `: part ${job.progress} of ${job.total}` : ''}.{' '}
          <button type="button" onClick={() => call(`/api/jobs/${id}/cancel`, {}).catch(fail)}>Cancel</button></p>
      )}
      {error && <p className="warn" role="alert">{error}. Try again.</p>}
      {job?.state === 'done' && <TriageResult result={job.result} names={names} />}
      {job?.state === 'failed' && <p className="warn" role="alert">The request failed. Try again.</p>}
      {job?.state === 'cancelled' && <p>The request was cancelled. No labels were kept.</p>}
    </>
  );
}
