// The chat box under a journey or a comparison (plan sections 24 and 25, ND-60). Turns live in this page only.
import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Source } from './AiSummary.jsx';

const MOST_TURNS = 6;

// The last turns, in the shape the API takes back.
export const historyOf = (turns) => turns.slice(-MOST_TURNS).map((t) => ({
  question: t.question,
  reply: (t.answer.map((s) => s.text).join(' ') || 'Not answered by the records.').slice(0, 2000),
}));

export function Turns({ turns, batch, patient }) {
  return (
    <ol>{turns.map((turn, i) => (
      <li key={i}>
        <p><strong>{turn.question}</strong></p>
        {turn.answer.length === 0 && <p className="quiet">The sent records do not answer this.</p>}
        {turn.answer.map((s, j) => (
          <div key={j}>{s.text}
            <ul>{turn.sources.filter((source) => s.refs.includes(source.ref)).map((source) => (
              <li key={source.ref}>{source.label && <small>{source.label} </small>}
                <ul><Source batch={batch} patient={source.patient ?? patient} source={source} /></ul></li>
            ))}</ul>
          </div>
        ))}
      </li>
    ))}</ol>
  );
}

// path: the chat route. extra: fields sent with each question.
export default function JourneyChat({ path, extra, batch, patient }) {
  const [turns, setTurns] = useState([]);
  const [question, setQuestion] = useState('');
  const [job, setJob] = useState();
  const [error, setError] = useState();
  const fail = (failure) => { setJob(undefined); setError(failure.message); };
  const send = (event) => {
    event.preventDefault();
    setError(undefined);
    setJob({ question });
    call(path, { ...extra, confirm: true, question, history: historyOf(turns) })
      .then((r) => setJob({ question, id: r.job, key: r.key }), fail);
  };
  // Asks about the job once a second; the reply can be read only once.
  useEffect(() => {
    if (!job?.id) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ ...job });
      if (!next.result?.ok) return fail(new Error(next.result?.error ?? 'The request did not finish. Nothing was kept'));
      return call(`${path}/${job.key}`).then((read) => {
        setTurns((before) => [...before, { question: job.question, ...read }]);
        setQuestion('');
        setJob(undefined);
      }, fail);
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job, path]);

  return (
    <section>
      <h3>Ask about these records</h3>
      <p className="quiet">Do not type ids, names or dates. Your question, the last {MOST_TURNS} turns, the saved
        journey and its events go to the model. Replies are unverified; open the records. Nothing is saved.</p>
      <Turns turns={turns} batch={batch} patient={patient} />
      <form onSubmit={send}>
        <label>Question{' '}<input value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} /></label>{' '}
        <button type="submit" disabled={!!job || !question.trim()}>{job ? 'Asking…' : 'Send'}</button>
      </form>
      {error && <p className="warn" role="alert">{error}</p>}
    </section>
  );
}
