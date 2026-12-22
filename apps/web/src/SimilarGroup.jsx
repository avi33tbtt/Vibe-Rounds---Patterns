import { handoff } from './element-links.jsx';
import { useContext, useEffect, useState } from 'react';
import { call } from './api.js';
import { GroupActions } from './SimilarActions.jsx';
import { Trail, trailWith } from './SimilarTrail.jsx';
import { Count } from './Explore.jsx';
import { Comorbidities } from './SimilarComorbidities.jsx';
import { LabPicker, Labs, labText } from './SimilarLabs.jsx';
import { AgeSex, AgeSexPicker, ageSexText } from './SimilarAge.jsx';
import { EventPicker, Treatments, eventText } from './SimilarTreatments.jsx';
import { SplitPicker, SplitView, splitOfValue } from './SimilarSplit.jsx';
import { Heatmap } from './SimilarHeatmap.jsx';
import SimilarSaved, { stateOf } from './SimilarSaved.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const element = ({ system, code }) => ({ system, code });
// A chip with no lens is a diagnosis or finding. Names are for the screen only.
const chipKey = (c) => (c.lens ? JSON.stringify({ ...c, exclude: undefined, require: undefined }) : key(c));
const bare = ({ meaning: _, labs, elements, ...rest }) => ({
  ...rest, ...(labs && { labs: labs.map(element) }), ...(elements && { elements: elements.map(element) }),
});
const MODES = { all: 'All', any: 'Any', atLeast: 'At least', profile: 'Profile overlap' };

// The request for these chips, or null when nothing is chosen. A profile takes the chips not excluded as one set.
export function requestOf({ mode, k, overlap, chips }) {
  if (!chips.length) return null;
  const single = (c) => (c.lens ? bare(c)
    : { lens: 'diagnosis', ...element(c), ...(c.exclude && { exclude: true }), ...(c.require && { require: true }) });
  if (mode === 'profile') {
    const inProfile = (c) => !c.lens && !c.exclude && !c.require;
    const wanted = chips.filter(inProfile);
    const profile = wanted.length ? [{ lens: 'profile', elements: wanted.map(element), overlap: overlap / 100 }] : [];
    return { mode: 'all', features: [...profile, ...chips.filter((c) => !inProfile(c)).map(single)] };
  }
  const wanted = chips.filter((c) => !c.exclude && !c.require).length;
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
        <strong>{c.exclude ? 'Without ' : ''}{c.require ? 'Required: ' : ''}{featureText(c)}</strong>{' '}
        <button type="button" aria-pressed={!!c.exclude} onClick={() => onToggle(c)}>Exclude</button>{' '}
        <button type="button" onClick={() => onRemove(c)} aria-label={`Remove ${featureText(c)}`}>Remove</button>
      </li>
    ))}</ul>
  );
}

export function GroupPatients({ result: { batch, features, patients, list } }) {
  const actions = useContext(GroupActions);
  return (
    <>
      {patients > list.length && <p>The first {list.length} of {patients} patients are listed.</p>}
      <div className="scroll"><table>
        <thead><tr><th>Patient</th><th>Why matched</th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p.id}>
            <td>
              <a href={`#/${batch}/patients/${encodeURIComponent(p.id)}`}>{p.id}</a>
              {actions && <>{' '}<button type="button" onClick={() => actions.restart(p.id)}>Start from them</button></>}
            </td>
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

const TABS = { Patients: GroupPatients, Comorbidities, Labs, Treatments, 'Age and sex': AgeSex, Heatmap };

export function GroupView({ result }) {
  const actions = useContext(GroupActions);
  const own = useState('Patients');
  // The open tab is kept while the chips change.
  const [tab, setTab] = actions?.tab ?? own;
  const views = result.split ? { ...TABS, Split: SplitView } : TABS;
  const View = views[tab] ?? GroupPatients;
  useEffect(() => actions?.sized(result.patients), [result]);
  if (result.patients === '<5') return <p>Fewer than 5 patients match, so nothing is shown.</p>;
  return (
    <>
      <p className="totals">{result.patients} of {result.batchPatients} patients match.</p>
      <p role="group" aria-label="Group views">
        {Object.keys(views).map((label) => (
          <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>
        ))}
      </p>
      <View result={result} />
      <p className="quiet">A missing record is not a negative. Being alike here does not say patients will do the same.</p>
    </>
  );
}

// One patient's diagnoses and findings, from their conditions and their observations.
export function theirElements({ conditions }, { elements }) {
  const found = [...conditions.flatMap((group) => group.elements),
    ...elements.filter((e) => e.kind !== 'investigation')];
  return [...new Map(found.filter((e) => e.code)
    .map(({ system, code, meaning }) => [key({ system, code }), { system, code, meaning }])).values()];
}

// Choose what "similar" means, then count the group (rows P13.5 and P13.6). Only codes are sent.
export default function SimilarGroup({ batch, elements }) {
  // An element handed over from the Population tab starts the group.
  const given = handoff.get('similar');
  const [chips, setChips] = useState(given?.batch === batch ? [given.element] : []);
  useEffect(() => { handoff.delete('similar'); }, []);
  const [mode, setMode] = useState('all');
  const [k, setK] = useState(2);
  const [overlap, setOverlap] = useState(50);
  const [steps, setSteps] = useState([]);
  const [auto, setAuto] = useState(false);
  const [note, setNote] = useState('');
  const tab = useState('Patients');
  const [splitBy, setSplitBy] = useState('');
  // Treatments, procedures and measurements are added with their own forms.
  const choices = elements.filter((e) => e.code && !['treatment', 'procedure', 'investigation'].includes(e.kind)
    && !chips.some((c) => key(c) === key(e)));
  const labs = elements.filter((e) => e.code && e.kind === 'investigation');
  const asked = requestOf({ mode, k, overlap, chips });
  const split = splitOfValue(splitBy);
  const request = asked && { ...asked, ...(split && { split }) };
  const add = (value) => setChips([...chips, ...choices.filter((e) => key(e) === value)]);
  // A change made from a result is counted at once.
  const change = (next) => { setAuto(true); setChips(next); };
  const actions = {
    tab,
    add: (chip) => {
      // One chip per element, however it was added.
      const same = (c) => chipKey(c) === chipKey(chip)
        || (chip.system && c.system === chip.system && c.code === chip.code && (!c.lens || c.lens === 'treatment'));
      change([...chips.filter((c) => !same(c)), chip]);
    },
    restart: (patient) => {
      setNote('');
      const path = `/api/batches/${batch}/patients/${encodeURIComponent(patient)}`;
      Promise.all([call(`${path}/conditions-treatments?class=all`), call(`${path}/labs`)]).then(([recorded, observed]) => {
        const theirs = theirElements(recorded, observed);
        if (!theirs.length) return setNote(`${patient} has no diagnosis or finding to start from.`);
        setMode('profile');
        return change(theirs);
      }, (error) => setNote(`${error.message}. Try again.`));
    },
    sized: (size) => setSteps((old) => trailWith(old, {
      id: JSON.stringify(asked), size, chips, mode, k, overlap,
      text: `${MODES[mode]}: ${chips.map((c) => `${c.exclude ? 'without ' : ''}${featureText(c)}`).join(', ')}`,
    })),
  };
  const open = (saved) => {
    const state = stateOf(saved, elements);
    setMode(state.mode);
    setK(state.k);
    setOverlap(state.overlap);
    setSplitBy(state.splitBy);
    change(state.chips);
  };
  const back = (i) => {
    const step = steps[i];
    setSteps(steps.slice(0, i + 1));
    setMode(step.mode);
    setK(step.k);
    setOverlap(step.overlap);
    change(step.chips);
  };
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
      <SplitPicker elements={elements} value={splitBy} onChange={(value) => { setSplitBy(value); setAuto(false); }} />
      {note && <p className="warn" role="alert">{note}</p>}
      <SimilarSaved batch={batch} request={request} chips={chips} elements={elements} onOpen={open} />
      <Trail steps={steps} onBack={back} />
      {request && (
        <GroupActions.Provider value={actions}>
          <Count key={JSON.stringify(request)} batch={batch} element={{}} kind="similar-group" extra={request} auto={auto}
            label="Show group" Result={GroupView} />
        </GroupActions.Provider>
      )}
    </>
  );
}
