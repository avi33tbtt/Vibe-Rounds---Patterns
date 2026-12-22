import { useState } from 'react';
import { Count } from './Explore.jsx';
import { Comorbidities } from './SimilarComorbidities.jsx';
import { LabPicker, Labs, labText } from './SimilarLabs.jsx';
import { AgeSex, AgeSexPicker, ageSexText } from './SimilarAge.jsx';
import { EventPicker, Treatments, eventText } from './SimilarTreatments.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const element = ({ system, code }) => ({ system, code });
// A chip with no lens is a diagnosis or finding. Names are for the screen only.
const chipKey = (c) => (c.lens ? JSON.stringify({ ...c, exclude: undefined }) : key(c));
const bare = ({ meaning: _, labs, elements, ...rest }) => ({
  ...rest, ...(labs && { labs: labs.map(element) }), ...(elements && { elements: elements.map(element) }),
});
const MODES = { all: 'All', any: 'Any', atLeast: 'At least', profile: 'Profile overlap' };

// The request for these chips, or null when nothing is chosen. A profile takes the chips not excluded as one set.
export function requestOf({ mode, k, overlap, chips }) {
  if (!chips.length) return null;
  const single = (c) => (c.lens ? bare(c) : { lens: 'diagnosis', ...element(c), ...(c.exclude && { exclude: true }) });
  if (mode === 'profile') {
    const inProfile = (c) => !c.lens && !c.exclude;
    const wanted = chips.filter(inProfile);
    const profile = wanted.length ? [{ lens: 'profile', elements: wanted.map(element), overlap: overlap / 100 }] : [];
    return { mode: 'all', features: [...profile, ...chips.filter((c) => !inProfile(c)).map(single)] };
  }
  const wanted = chips.filter((c) => !c.exclude).length;
  // With nothing but exclusions there is nothing to count k of.
  if (mode === 'atLeast' && wanted) return { mode, k: Math.min(Math.max(1, k), wanted), features: chips.map(single) };
  return { mode: mode === 'atLeast' ? 'all' : mode, features: chips.map(single) };
}

function featureText(f) {
  if (f.lens === 'profile') return `profile of ${f.elements.map(name).join(', ')}`;
  if (f.lens === 'ageSex') return ageSexText(f);
  if (['treatment', 'sequence', 'ageAtFirst'].includes(f.lens)) return eventText(f);
  return f.lens?.startsWith('lab') ? labText(f) : name(f);
}

export function Chips({ chips, onToggle, onRemove }) {
  if (!chips.length) return <p className="quiet">Add at least one condition above to make a group.</p>;
  return (
    <ul className="nodes">{chips.map((c) => (
      <li key={chipKey(c)}>
        <strong>{c.exclude ? 'Without ' : ''}{featureText(c)}</strong>{' '}
        <button type="button" aria-pressed={!!c.exclude} onClick={() => onToggle(c)}>Exclude</button>{' '}
        <button type="button" onClick={() => onRemove(c)} aria-label={`Remove ${featureText(c)}`}>Remove</button>
      </li>
    ))}</ul>
  );
}

export function GroupPatients({ result: { batch, features, patients, list } }) {
  return (
    <>
      {patients > list.length && <p>The first {list.length} of {patients} patients are listed.</p>}
      <div className="scroll"><table>
        <thead><tr><th>Patient</th><th>Why matched</th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p.id}>
            <td><a href={`#/${batch}/patients/${encodeURIComponent(p.id)}`}>{p.id}</a></td>
            <td>
              {p.matched.length ? p.matched.map((i) => featureText(features[i])).join('; ') : 'Has none of those excluded'}
              {p.overlap !== undefined && ` (overlap ${Math.round(p.overlap * 100)}%)`}
            </td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

const TABS = { Patients: GroupPatients, Comorbidities, Labs, Treatments, 'Age and sex': AgeSex };

export function GroupView({ result }) {
  const [tab, setTab] = useState('Patients');
  const View = TABS[tab];
  if (result.patients === '<5') return <p>Fewer than 5 patients match, so nothing is shown.</p>;
  return (
    <>
      <p className="totals">{result.patients} of {result.batchPatients} patients match.</p>
      <p role="group" aria-label="Group views">
        {Object.keys(TABS).map((label) => (
          <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>
        ))}
      </p>
      <View result={result} />
      <p className="quiet">A missing record is not a negative. Being alike here does not say patients will do the same.</p>
    </>
  );
}

// Choose what "similar" means, then count the group (rows P13.5 and P13.6). Only codes are sent.
export default function SimilarGroup({ batch, elements }) {
  const [chips, setChips] = useState([]);
  const [mode, setMode] = useState('all');
  const [k, setK] = useState(2);
  const [overlap, setOverlap] = useState(50);
  // Treatments, procedures and measurements are added with their own forms.
  const choices = elements.filter((e) => e.code && !['treatment', 'procedure', 'investigation'].includes(e.kind)
    && !chips.some((c) => key(c) === key(e)));
  const labs = elements.filter((e) => e.code && e.kind === 'investigation');
  const request = requestOf({ mode, k, overlap, chips });
  const add = (value) => setChips([...chips, ...choices.filter((e) => key(e) === value)]);
  return (
    <>
      <h2>Similar patients</h2>
      <p>
        <label>Diagnosis or finding{' '}
          <select value="" onChange={(e) => add(e.target.value)}>
            <option value="">Add one</option>
            {choices.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
          </select>
        </label>{' '}
        <label>Match{' '}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {Object.entries(MODES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>{' '}
        {mode === 'atLeast' && (
          <label>Number{' '}<input type="number" min="1" value={k} onChange={(e) => setK(Number(e.target.value) || 1)} /></label>
        )}
        {mode === 'profile' && (
          <label>Overlap {overlap}%{' '}
            <input type="range" min="10" max="100" step="5" value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} />
          </label>
        )}
      </p>
      <LabPicker labs={labs} onAdd={(f) => setChips([...chips.filter((c) => chipKey(c) !== chipKey(f)), f])} />
      <AgeSexPicker onAdd={(f) => setChips([...chips.filter((c) => chipKey(c) !== chipKey(f)), f])} />
      <EventPicker elements={elements}
        onAdd={(f) => setChips([...chips.filter((c) => chipKey(c) !== chipKey(f)), f])} />
      <Chips chips={chips}
        onToggle={(c) => setChips(chips.map((x) => (chipKey(x) === chipKey(c) ? { ...x, exclude: !x.exclude } : x)))}
        onRemove={(c) => setChips(chips.filter((x) => chipKey(x) !== chipKey(c)))} />
      {request && (
        <Count key={JSON.stringify(request)} batch={batch} element={{}} kind="similar-group" extra={request}
          label="Show group" Result={GroupView} />
      )}
    </>
  );
}
