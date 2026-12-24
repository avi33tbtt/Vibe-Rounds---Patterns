// Comparing saved journeys (plan section 25). Every feature and day comes from the app, not from a model.
import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import SideBySide from './JourneyPair.jsx';
import Overlay from './JourneyOverlay.jsx';
import Matrix from './JourneyMatrix.jsx';
import JourneyChat from './JourneyChat.jsx';

export function Picker({ journeys, chosen, onToggle }) {
  if (!journeys.length) return <p className="quiet">No saved journeys yet. Make one on a patient’s Journey part first.</p>;
  return (
    <fieldset>
      <legend>Patients with a saved journey</legend>
      {journeys.map(({ patient }) => (
        <label key={patient}><input type="checkbox" checked={chosen.includes(patient)} onChange={() => onToggle(patient)} />
          {' '}{patient}{' '}</label>
      ))}
    </fieldset>
  );
}

export default function JourneyCompare({ batch }) {
  const [chosen, setChosen] = useState([]);
  const [anchor, setAnchor] = useState('');
  const [modelLinks, setModelLinks] = useState(false);
  const [state, setState] = useState({});
  const key = JSON.stringify({ patients: chosen, anchor: anchor || null, modelLinks });
  useEffect(() => {
    if (!chosen.length) return undefined;
    let current = true;
    call(`/api/batches/${batch}/journeys/fingerprints`, JSON.parse(key)).then(
      (data) => current && setState({ key, data }), (error) => current && setState({ key, error }));
    return () => { current = false; };
  }, [batch, key, chosen.length]);
  const toggle = (patient) => setChosen((before) => (before.includes(patient)
    ? before.filter((p) => p !== patient) : [...before, patient]));
  const { data, error } = chosen.length && state.key === key ? state : {};

  return (
    <>
      <h2>Compare saved journeys</h2>
      <p className="quiet">These are individual patients, not a population finding. Missing is not negative, and a
        difference is not a cause. Nothing here is exported.</p>
      <Load path={`/api/batches/${batch}/journeys`}>
        {({ journeys }) => <Picker journeys={journeys} chosen={chosen} onToggle={toggle} />}
      </Load>
      {chosen.length > 0 && (
        <p>
          <label>Day 0 is{' '}
            <select value={anchor} onChange={(e) => setAnchor(e.target.value)}>
              <option value="">the first record</option>
              {anchor && !data?.anchors.some((a) => a.feature === anchor) && <option value={anchor}>the chosen diagnosis</option>}
              {data?.anchors.map((a) => <option key={a.feature} value={a.feature}>first record of {a.name}</option>)}
            </select>
          </label>{' '}
          <label><input type="checkbox" checked={modelLinks} onChange={(e) => setModelLinks(e.target.checked)} /> Count
            links suggested by a model</label>
        </p>
      )}
      {error && <p className="warn" role="alert">{error.message}</p>}
      {chosen.length > 0 && !data && !error && <p className="quiet">Loading…</p>}
      {data && (
        <>
          {data.stale.length > 0 && <p className="warn">Out of date, rebuild: {data.stale.join(', ')}.</p>}
          {data.notAligned.length > 0 && <p className="warn">Not aligned (no such record): {data.notAligned.join(', ')}.</p>}
          {chosen.length === 2 && data.aligned.length === 2 && <SideBySide pair={data.aligned} />}
          {data.aligned.length > 1 && <Overlay aligned={data.aligned} />}
          {data.aligned.length > 1 && <Matrix aligned={data.aligned} pairs={data.pairs} />}
          {chosen.length > 1 && chosen.length <= 6 && data.stale.length === 0 && (
            <JourneyChat key={chosen.join('|')} path={`/api/batches/${batch}/journeys/chat`} extra={{ patients: chosen }} batch={batch} />
          )}
          {chosen.length > 6 && <p className="quiet">Questions can be asked about 6 patients at most.</p>}
        </>
      )}
    </>
  );
}
