import { Fragment, useEffect, useRef, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { definitionFrom } from './Patterns.jsx';
import { RunResult } from './PatternRuns.jsx';
import { count, LAB_IS, stepText, termText } from './words.js';

const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${(x * 100).toFixed(1)}%`;

// The questions offered. Each step is one or more picks; `lab` also asks what the result was, `absent` must not be recorded.
const one = (label, extra) => ({ labels: [label], ...extra });
const FIRST = one('For patients with');
export const QUESTIONS = [
  { id: 'next', title: 'Was B recorded after A?', steps: [FIRST, one('was this recorded next')] },
  { id: 'either', title: 'Was either of two things recorded after A?', steps: [FIRST, { labels: ['was this recorded next', 'or this'] }] },
  { id: 'chain', title: 'Did A lead to B, then C?', steps: [FIRST, one('was this recorded next'), one('and after that, this')] },
  { id: 'without', title: 'Without X in between, was B still recorded after A?',
    steps: [FIRST, one('and without this in between', { absent: true }), one('was this recorded next')] },
  { id: 'start-either', title: 'After either of two starting points, was B recorded?',
    steps: [{ labels: ['For patients with', 'or with'] }, one('was this recorded next')] },
  { id: 'lab-next', title: 'After A, was a test result high, low, rising or falling?',
    steps: [FIRST, one('was this test result recorded next', { lab: true })] },
  { id: 'lab-first', title: 'After a high, low, rising or falling test result, was B recorded?',
    steps: [one('For patients with this test result', { lab: true }), one('was this recorded next')] },
  { id: 'lab-lab', title: 'Was one test result followed by another?',
    steps: [one('For patients with this test result', { lab: true }), one('was this test result recorded next', { lab: true })] },
];

// The heading of a report, in words, from the stored definition.
const question = ({ a, b, via = [], absent = [], windowDays }) => {
  const without = absent.length ? `, with no ${absent.map(stepText).join(' or ')} in between,` : '';
  const later = [...via, b].map(stepText).join(', then ');
  return `After ${stepText(a)}${without} was ${later} recorded within ${windowDays} days${via.length ? ' at each step' : ''}?`;
};

async function finish(job) {
  for (;;) {
    const { state, result } = await call(`/api/jobs/${job}`);
    if (state === 'done') return result;
    if (state === 'failed' || state === 'cancelled') throw new Error(`The run ${state}`);
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
  }
}

// What is sent is said before sending (R10). The reply fills the form; nothing is saved or run (ND-37).
export function SuggestAsk({ check, onSend, sending }) {
  if (!check.ready) return <p className="quiet">To have a question suggested, an admin sets up AI under AI settings.</p>;
  if (!check.elements) return <p className="quiet">Too few coded elements to suggest a question.</p>;
  return (
    <>
      <p className="quiet">Sends {count(check.elements, 'elements')} to {check.model}, about {check.characters} characters:
        names, codes and masked counts, never patient rows. A refused reply is asked for once more.</p>
      <button type="button" onClick={onSend} disabled={sending}>{sending ? 'Asking…' : 'Suggest a question'}</button>
    </>
  );
}

function Suggest({ batch, onQuestion }) {
  const path = `/api/batches/${batch}/question-suggestion`;
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const send = async () => {
    setSending(true);
    setError('');
    try {
      const { job } = await call(path, {});
      const result = await finish(job);
      if (!mounted.current) return;
      if (!result.ok) throw new Error(result.error);
      onQuestion(result.question);
    } catch (failure) {
      if (mounted.current) setError(failure.message);
    }
    if (mounted.current) setSending(false);
  };
  return (
    <>
      <Load path={path}>{(check) => <SuggestAsk check={check} onSend={send} sending={sending} />}</Load>
      {error && <p className="warn" role="alert">{error}. Nothing was filled in.</p>}
    </>
  );
}

// Saves the question as a pattern, runs it, then shows its report. The report has its own address.
export function Question({ batch, elements, suggestion }) {
  // filled: the model's suggestion shown in the form. times: remounts the fields when a new one arrives.
  const [filled, setFilled] = useState({ question: suggestion, times: 0 });
  const [chosen, setChosen] = useState(suggestion?.kind ?? QUESTIONS[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const coded = elements.filter((e) => e.code);
  const labs = coded.filter((e) => e.kind === 'investigation');
  const offered = QUESTIONS.filter((q) => labs.length || !q.steps.some((x) => x.lab));
  const { steps } = offered.find((q) => q.id === chosen) ?? offered[0];
  const given = filled.question;
  const fill = (question) => {
    setChosen(question.kind);
    setFilled(({ times }) => ({ question, times: times + 1 }));
  };
  const submit = async (event) => {
    event.preventDefault();
    const form = new window.FormData(event.target);
    const days = form.get('days');
    const rows = steps.map((step, i) => ({
      picks: step.labels.map((_, j) => form.get(`e-${i}-${j}`)),
      is: step.lab ? [form.get(`is-${i}`)] : [],
      absent: step.absent, window: '',
    }));
    setBusy(true);
    setError('');
    try {
      const name = rows.map((r) => `${r.absent ? 'no ' : ''}${r.picks.map((value) => {
        const found = coded.find((e) => key(e) === value);
        return found ? termText(found) : value;
      }).join(' or ')}${r.is[0] ? ` ${LAB_IS[r.is[0]]}` : ''}`).join(' then ');
      const definition = definitionFrom(rows, days, days);
      const { id, version } = await call('/api/patterns', { name: name.slice(0, 120), definition });
      const { job } = await call(`/api/patterns/${id}/versions/${version}/runs`, { batch });
      await finish(job);
      location.hash = `/${batch}/ask/${id}`;
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return (
    <form className="sign-in card" onSubmit={submit}>
      <h2>1. Ask your question</h2>
      <Suggest batch={batch} onQuestion={fill} />
      {given && (
        <p role="status"><strong>Suggested by a model, unverified.</strong> {given.reason}{' '}
          Check the choices, change any of them, then press “Get the answer”.</p>
      )}
      <label>Kind of question
        <select value={chosen} onChange={(e) => { setChosen(e.target.value); setFilled({ times: filled.times }); }}>
          {offered.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
        </select>
      </label>
      <div key={`${chosen}-${filled.times}`}>
        {steps.map((step, i) => step.labels.map((text, j) => (
          <Fragment key={`${i}-${j}`}>
            <label>{text}
              <select name={`e-${i}-${j}`} defaultValue={given?.steps[i]?.picks[j] ?? ''} required>
                <option value="">{step.lab ? 'Choose a test' : 'Choose a condition, medicine or test'}</option>
                {(step.lab ? labs : coded).map((e) => <option key={key(e)} value={key(e)}>{termText(e)}</option>)}
              </select>
            </label>
            {step.lab && (
              <label>with the result
                <select name={`is-${i}`} defaultValue={given?.steps[i]?.is ?? undefined}>
                  {Object.entries(LAB_IS).map(([value, words]) => <option key={value} value={value}>{words}</option>)}
                </select>
              </label>
            )}
          </Fragment>
        )))}
      </div>
      <label>within how many days{steps.filter((x) => !x.absent).length > 2 ? ' at each step' : ''}?<input key={filled.times} name="days" type="number" min="1" max="36500" defaultValue={given?.days ?? 90} required /></label>
      <p className="quiet">“Not recorded” is only said for patients followed at least this long.</p>
      <button disabled={busy}>{busy ? 'Running…' : 'Get the answer'}</button>
      {error && <p className="warn" role="alert">{error}</p>}
    </form>
  );
}

export function Report({ batch, history }) {
  const run = history.runs.find((r) => String(r.batch) === String(batch));
  if (!run) return <p>No result for this question on this batch. <a href={`#/${batch}/ask`}>Ask a question</a></p>;
  const { result } = run;
  const d = result.definition;
  const label = history.labels.find((l) => l.version === run.version)?.label;
  const reviews = history.reviews.filter((r) => r.runId === run.id);
  return (
    <>
      <section className="card">
        <h2>{question(d)}</h2>
        <p className="totals">{result.share === null ? 'The share is hidden because a group is under 5.'
          : `${percent(result.share)} of patients with the first step went on to match the question (95% interval ${percent(result.interval.low)} to ${percent(result.interval.high)}).`}</p>
        <p className="quiet">Synthetic data only. Not for clinical use.</p>
      </section>
      <RunResult run={run} />
      <section className="card">
        <h2>Review: {label}</h2>
        {reviews.length
          ? <ul>{reviews.map((r) => <li key={r.id}>{r.human} by {r.reviewer}, {String(r.createdAt).slice(0, 10)}{r.note && `: ${r.note}`}</li>)}</ul>
          : <p>No review of this result yet. A reviewer other than the author records it in the <a href={`#/${batch}/registry`}>Registry</a>.</p>}
      </section>
      <p className="noprint">
        <button type="button" className="primary" onClick={() => window.print()}>Print or save as PDF</button>{' '}
        <a href={`#/${batch}/ask`}>Ask another question</a>
      </p>
    </>
  );
}

export default function Guide({ batch, pattern }) {
  if (pattern) {
    return <Load key={pattern} path={`/api/patterns/${Number(pattern)}/reviews`}>{(history) => <Report batch={batch} history={history} />}</Load>;
  }
  return <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => <Question batch={batch} elements={elements} />}</Load>;
}
