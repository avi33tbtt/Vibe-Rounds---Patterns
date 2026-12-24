// Exploration tracks for one patient (plan section 26, ND-62): a model picks the question, the app computes
// every figure. Population figures are masked.
import { useEffect, useState } from 'react';
import { call } from './api.js';
import { DetailView } from './ElementDetail.jsx';
import { GroupView } from './SimilarGroup.jsx';
import { Pathways } from './Sequences.jsx';
import { Histogram } from './LabDetail.jsx';
import { SurvivalView } from './Survival.jsx';
import { CarePathView } from './CarePathView.jsx';
import { CoOccurrenceTable } from './Explore.jsx';
import { codeText } from './words.js';

const MOST = 20;
// What each operation shows, and over whom.
const OPERATIONS = {
  element_population: ['Whole batch', DetailView], similar_group: ['Patients with the same diagnoses', GroupView],
  order: ['Whole batch', Pathways], lab_spread: ['Whole batch', Histogram], outcomes_after: ['Whole batch', SurvivalView],
  care_path: ['Whole batch', CarePathView], count_patients: ['Whole batch', CoOccurrenceTable], check: ['This patient', null],
};
const nameOf = (e) => e.meaning ?? codeText(e);

// Asks about a job once a second until it ends.
function useJob(id, onEnd) {
  useEffect(() => {
    if (!id) return undefined;
    let timer;
    let current = true;
    const ask = () => call(`/api/jobs/${id}`).then((next) => {
      if (!current) return;
      if (next.state === 'queued' || next.state === 'running') timer = window.setTimeout(ask, 1000);
      else onEnd(next);
    }, (failure) => current && onEnd({ state: 'failed', error: failure.message }));
    timer = window.setTimeout(ask, 1000);
    return () => { current = false; window.clearTimeout(timer); };
  }, [id]);
}

export function Track({ track, batch, patient }) {
  const base = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}`;
  const [job, setJob] = useState();
  const [result, setResult] = useState();
  const [error, setError] = useState();
  const [scope, View] = OPERATIONS[track.operation];
  useJob(job, (ended) => {
    setJob(undefined);
    if (ended.state === 'done') setResult(ended.result);
    else setError('The count did not finish');
  });
  const run = () => {
    setError(undefined);
    call(`${base}/tracks/run`, { operation: track.operation, elements: track.elements }).then((r) => setJob(r.job), (f) => setError(f.message));
  };
  return (
    <section className="card">
      <h3>{track.title}</h3>
      <p>{track.why}</p>
      <p className="quiet">Scope: {scope}.{track.elements.length > 0 && ` This patient has ${track.elements.map(nameOf).join(', ')}.`}</p>
      {View ? <button type="button" disabled={!!job} onClick={run}>{job ? 'Counting…' : 'Run'}</button>
        : <a href={`#/${batch}/journey/${encodeURIComponent(patient)}/checks`}>Open the checks</a>}
      {error && <p className="warn" role="alert">{error}</p>}
      {result && View && <View result={result} batch={batch} />}
    </section>
  );
}

export default function JourneyTracks({ batch, patient }) {
  const path = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/tracks`;
  const [tracks, setTracks] = useState([]);
  const [job, setJob] = useState();
  const [error, setError] = useState();
  const fail = (message) => { setJob(undefined); setError(message); };
  useJob(job?.id, (ended) => {
    if (!ended.result?.ok) return fail(ended.result?.error ?? 'The request did not finish. Nothing was kept');
    return call(`${path}/${job.key}`).then((read) => { setTracks((before) => [...before, ...read.tracks]); setJob(undefined); },
      (f) => fail(f.message));
  });
  const ask = () => {
    setError(undefined);
    setJob({});
    call(path, { confirm: true, shown: tracks.map((t) => t.title) }).then((r) => setJob({ id: r.job, key: r.key }), (f) => fail(f.message));
  };
  return (
    <>
      <h2>Explore from this patient</h2>
      <p className="quiet">Asking sends the saved journey, its events (no patient id, name or calendar date) and the titles
        already shown to the model. It picks questions only; the app counts, with small groups masked. Unverified, and
        not saved.</p>
      {tracks.map((track) => <Track key={track.title} track={track} batch={batch} patient={patient} />)}
      {error && <p className="warn" role="alert">{error}</p>}
      {tracks.length < MOST ? <button type="button" disabled={!!job} onClick={ask}>{job ? 'Asking…' : tracks.length ? 'More' : 'Confirm and suggest tracks'}</button>
        : <p className="quiet">That is the most for one patient.</p>}
    </>
  );
}
