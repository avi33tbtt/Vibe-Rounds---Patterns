import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { CompareTable } from './Compare.jsx';
import { BoxPlots, Histogram, LabDetailView, ScatterGrid } from './LabDetail.jsx';
import { ForestView } from './Forest.jsx';
import { ChecksView } from './LinkChecks.jsx';
import { StabilityView } from './Stability.jsx';
import { SurvivalView } from './Survival.jsx';
import { Treemap } from './Treemap.jsx';
import { Pathways } from './Sequences.jsx';
import { EncounterView, JourneyView, RecurrenceView } from './Journeys.jsx';
import { Communities, Heatmap, Network } from './Pictures.jsx';
import { codeText, count } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (share) => (share === null ? 'Hidden' : `${Math.round(share * 100)}%`);

// Demo cut-off, not reviewed (ND-6, ND-34): 10 percentage points from the share of all patients.
const GAP = 0.1;
const gap = (e) => e.share - e.baseRate;

// Signal keeps links whose counts can be shown and that differ enough from the base rate, biggest gap first.
export function signalLinks(elements) {
  return elements.filter((e) => e.share !== null && e.baseRate !== null && Math.abs(gap(e)) >= GAP - 1e-9)
    .sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)) || name(a).localeCompare(name(b)));
}

export function CoOccurrenceTable({ result, initialView = 'signal' }) {
  const [view, setView] = useState(initialView);
  const { element, selected, total, compared } = result;
  const elements = view === 'signal' ? signalLinks(result.elements) : result.elements;
  return (
    <>
      <p>{name(element)}: {selected} of {total} patients. Compared with {count(compared, 'elements')}.</p>
      <p>
        {[['signal', 'Signal'], ['explore', 'Explore']].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
        ))}{' '}
        Showing {elements.length} of {count(result.elements.length, 'links')}.
      </p>
      <p className="quiet">{view === 'signal'
        ? 'Links 10 or more points from the share of all patients, biggest gap first. A demo cut-off; hidden counts are left out.'
        : 'Every link, unranked, including weak ones and hidden counts.'}</p>
      <p className="warn">With many comparisons, some links appear by chance. A gap is not importance or cause.</p>
      {!elements.length ? (
        <p>{view === 'signal' ? 'No link passes the Signal cut-off. Explore lists every link.'
          : 'No other named element is recorded in these patients.'}</p>
      ) : (
        <div className="scroll"><table>
          <thead><tr>
            <th>Also recorded</th><th className="num">Patients with both</th>
            <th className="num">Share of those selected</th><th className="num">Share of all patients</th>
          </tr></thead>
          <tbody>{elements.map((e) => (
            <tr key={key(e)}>
              <td>{name(e)}<br /><small>{codeText(e)}</small></td>
              <td className="num">{e.both}</td><td className="num">{percent(e.share)}</td>
              <td className="num">{percent(e.baseRate)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

const GAPS = [['under30', 'under 30 days'], ['under365', '30 to 364 days'], ['more', '365 days or more'],
  ['unknown', 'gap unknown']];
const gapText = (gaps) => (gaps
  ? GAPS.filter(([id]) => gaps[id]).map(([id, label]) => `${gaps[id]} ${label}`).join(', ') || '-' : 'Hidden');

export function TimingTable({ result: { element, rows } }) {
  if (!rows.length) return <p>No other named element is recorded in patients with {name(element)}.</p>;
  return (
    <>
      <p className="quiet">First record of each, compared with the first record of {name(element)}. Each pair of date
        kinds has its own row. Unknown means the dates are too coarse to order.</p>
      <p className="warn">Earlier or later in the records is not cause, and may not be the order things happened.</p>
      <div className="scroll"><table>
        <thead><tr>
          <th>Also recorded</th><th>Date kinds (selected / other)</th><th className="num">Patients</th>
          <th className="num">Before</th><th className="num">Same day</th><th className="num">After</th>
          <th className="num">Unknown</th><th>Gaps before</th><th>Gaps after</th>
        </tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={`${key(r)}|${r.fromKind}|${r.toKind}`}>
            <td>{name(r)}<br /><small>{codeText(r)}</small></td><td>{r.fromKind} / {r.toKind}</td>
            <td className="num">{r.patients}</td>
            {['before', 'same', 'after', 'unknown'].map((s) => (
              <td key={s} className="num">{r.states ? r.states[s] : 'Hidden'}</td>
            ))}
            <td>{gapText(r.gaps.before)}</td><td>{gapText(r.gaps.after)}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

const FOLLOW = [['unknown', 'Unknown'], ['none', 'No later record'], ['under365', 'Under 1 year'],
  ['more', '1 year or more']];

export function Available({ result: { followUp = [], labs = [] } }) {
  return (
    <>
      <h3>Follow-up available after it (patients)</h3>
      {followUp.map(({ timeKind, bands }) => (
        <p key={timeKind}>{timeKind}: {bands ? FOLLOW.map(([id, label]) => `${label}: ${bands[id]}`).join(', ') : 'Hidden'}</p>
      ))}
      <h3>Lab trends available after it</h3>
      <p className="quiet">Patients with numeric results in one unit on 2 or more days, from the day of the first
        record onward. It says a trend can be looked at, not what it shows. No lab listed is not a normal result.</p>
      {!labs.length ? <p>No lab has results on 2 or more days here.</p> : (
        <ul>{labs.map((l) => (
          <li key={`${key(l)}|${l.unit}|${l.fromKind}`}>{name(l)} ({l.unit}, from {l.fromKind} date): {l.patients} patients</li>
        ))}</ul>
      )}
    </>
  );
}

function BeforeAfter({ result }) {
  return <><TimingTable result={result} /><Available result={result} /></>;
}

// Saves "selected, then other" as a draft that remembers this batch (ND-35). The day counts are the demo
// defaults of ND-30, applied by the server.
export function SaveDraft({ batch, result: { element, elements } }) {
  const [chosen, setChosen] = useState('');
  const [said, setSaid] = useState('');
  if (!elements.length) return null;
  const other = elements.find((e) => key(e) === chosen) ?? elements[0];
  const side = ({ system, code }) => ({ system, code });
  const save = () => {
    setSaid('');
    call('/api/patterns', {
      name: `${name(element)} then ${name(other)}`.slice(0, 120), foundIn: batch,
      definition: { a: side(element), b: side(other) },
    }).then(() => setSaid('Saved as a draft. See Patterns.'), (failure) => setSaid(failure.message));
  };
  return (
    <>
      <h3>Save as a draft pattern</h3>
      <p className="quiet">"{name(element)}, then B within 90 days" (demo value). Found in this batch, so a run here
        is not a test. Run it on another batch.</p>
      <p>
        <label>B{' '}
          <select value={key(other)} onChange={(e) => { setChosen(e.target.value); setSaid(''); }}>
            {elements.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
          </select>
        </label>{' '}
        <button type="button" onClick={save}>Save draft</button>
      </p>
      {said && <p role="status">{said}</p>}
    </>
  );
}

// Starts the count for one element and asks about the job once a second until it ends.
export function Count({ batch, element, kind, label, Result, extra }) {
  const [id, setId] = useState();
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const running = !error && !!id && (!job || job.state === 'queued' || job.state === 'running');
  const fail = (failure) => setError(failure.message);
  const start = () => {
    setError('');
    setJob(undefined);
    setId(undefined);
    const { system, code } = element;
    call(`/api/batches/${batch}/${kind}`, { system, code, ...extra }).then((r) => setId(r.job), fail);
  };
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${id}`).then(setJob, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [id, job, running]);
  return (
    <>
      {running ? (
        <p role="status">
          Counting{job?.total ? `: part ${job.progress} of ${job.total}` : ''}.{' '}
          <button type="button" onClick={() => call(`/api/jobs/${id}/cancel`, {}).catch(fail)}>Cancel</button>
        </p>
      ) : <p><button type="button" className="primary" onClick={start}>{label}</button></p>}
      {error && <p className="warn" role="alert">{error}. Try again.</p>}
      {job?.state === 'done' && <Result result={job.result} />}
      {job?.state === 'done' && kind === 'co-occurrence' && <Heatmap result={job.result} />}
      {job?.state === 'done' && kind === 'co-occurrence' && (
        <Network element={job.result.element} links={signalLinks(job.result.elements)} />
      )}
      {job?.state === 'done' && kind === 'co-occurrence' && <SaveDraft batch={batch} result={job.result} />}
      {job?.state === 'failed' && <p className="warn" role="alert">The count failed. Try again.</p>}
      {job?.state === 'cancelled' && <p>The count was cancelled.</p>}
    </>
  );
}

function CompareWith({ batch, element, others }) {
  const [chosen, setChosen] = useState('');
  const [third, setThird] = useState('');
  if (!others.length) return <p>There is no second element to compare with.</p>;
  const other = others.find((e) => key(e) === chosen) ?? others[0];
  const rest = others.filter((e) => e !== other);
  const within = rest.find((e) => key(e) === third);
  const side = ({ system, code }) => ({ system, code });
  return (
    <>
      <p><label>Compare with{' '}
        <select value={key(other)} onChange={(e) => setChosen(e.target.value)}>
          {others.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      <p><label>Show links of{' '}
        <select value={within ? key(within) : ''} onChange={(e) => setThird(e.target.value)}>
          <option value="">None: everything in each group</option>
          {rest.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      <Count key={`${key(element)}|${key(other)}|${within ? key(within) : ''}`} batch={batch} element={element} kind="compare" label="Compare groups"
        Result={CompareTable} extra={{ other: side(other), ...(within && { within: side(within) }) }} />
      <LabBoxes key={`boxes|${key(element)}|${key(other)}`} batch={batch} first={element} second={other}
        labs={[element, ...others].filter((e) => e.kind === 'investigation')} />
    </>
  );
}

// The selected lab against one other lab.
function LabPair({ batch, lab, labs }) {
  const [chosen, setChosen] = useState('');
  if (!labs.length) return null;
  const other = labs.find((e) => key(e) === chosen) ?? labs[0];
  const side = ({ system, code }) => ({ system, code });
  return (
    <>
      <p><label>Against{' '}
        <select value={key(other)} onChange={(e) => setChosen(e.target.value)}>
          {labs.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      <Count key={key(other)} batch={batch} element={{}} kind="lab-scatter" label="Show binned scatter"
        Result={ScatterGrid} extra={{ first: side(lab), second: side(other) }} />
    </>
  );
}

function TimeTo({ batch, element, others }) {
  const [chosen, setChosen] = useState('');
  if (!others.length) return <p>There is no second element to follow to.</p>;
  const other = others.find((e) => key(e) === chosen) ?? others[0];
  return (
    <>
      <p><label>Until first{' '}
        <select value={key(other)} onChange={(e) => setChosen(e.target.value)}>
          {others.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      <Count key={key(other)} batch={batch} element={element} kind="survival" label="Show survival curve"
        Result={SurvivalView} extra={{ other: { system: other.system, code: other.code } }} />
      <Count key={`strata|${key(other)}`} batch={batch} element={element} kind="strata" label="Compare by sex and age"
        Result={ForestView} extra={{ other: { system: other.system, code: other.code } }} />
      <Count key={`checks|${key(other)}`} batch={batch} element={element} kind="link-checks" label="Check for artifacts"
        Result={ChecksView} extra={{ other: { system: other.system, code: other.code } }} />
      <Count key={`stable|${key(other)}`} batch={batch} element={element} kind="stability" label="Check stability"
        Result={StabilityView} extra={{ other: { system: other.system, code: other.code } }} />
    </>
  );
}

// Box plots of one lab in the two groups chosen above.
function LabBoxes({ batch, first, second, labs }) {
  const [chosen, setChosen] = useState('');
  if (!labs.length) return null;
  const lab = labs.find((e) => key(e) === chosen) ?? labs[0];
  const side = ({ system, code }) => ({ system, code });
  return (
    <>
      <h3>Lab values in each group</h3>
      <p><label>Lab{' '}
        <select value={key(lab)} onChange={(e) => setChosen(e.target.value)}>
          {labs.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      <Count key={key(lab)} batch={batch} element={lab} kind="lab-groups" label="Show box plots" Result={BoxPlots}
        extra={{ first: side(first), second: side(second) }} />
    </>
  );
}

function SequencePick({ batch, element, others }) {
  const [picked, setPicked] = useState(['', '', '']);
  const [splitBy, setSplitBy] = useState('');
  const chosen = [...new Set(picked)].map((id) => others.find((e) => key(e) === id)).filter(Boolean);
  const rest = others.filter((e) => !chosen.includes(e));
  const split = rest.find((e) => key(e) === splitBy);
  const side = ({ system, code }) => ({ system, code });
  return (
    <>
      <p>{picked.map((id, at) => (
        <label key={at}>Also {at + 1}{' '}
          <select value={id} onChange={(e) => setPicked(picked.map((old, i) => (i === at ? e.target.value : old)))}>
            <option value="">None</option>
            {others.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
          </select>{' '}
        </label>
      ))}</p>
      {!chosen.length ? <p className="quiet">Choose at least one more element.</p> : (
        <>
          <p><label>Compare with and without{' '}
            <select value={split ? key(split) : ''} onChange={(e) => setSplitBy(e.target.value)}>
              <option value="">No comparison</option>
              {rest.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
            </select>
          </label></p>
          <Count key={`${chosen.map(key).join()}|${split ? key(split) : ''}`} batch={batch} element={element} kind="sequences"
            label="Show overlap and order" Result={Pathways}
            extra={{ others: chosen.map(side), ...(split && { split: side(split) }) }} />
        </>
      )}
    </>
  );
}

export function Picker({ batch, elements, selected = '', onSelect }) {
  const [chosen, setChosen] = useState(selected);
  const named = elements.filter((e) => e.identified).sort((a, b) => name(a).localeCompare(name(b)));
  if (!named.length) return <p>No named elements in this batch, so there is nothing to compare.</p>;
  const element = named.find((e) => key(e) === chosen) ?? named[0];
  return (
    <>
      <p className="quiet">Recorded in the same patients, at any time. Not order and not cause. Fewer than 5 is shown as &lt;5.</p>
      <p><label>Element{' '}
        <select value={key(element)} onChange={(e) => { setChosen(e.target.value); onSelect?.(e.target.value); }}>
          {named.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      <Count key={key(element)} batch={batch} element={element} kind="co-occurrence" label="Show what goes with it"
        Result={CoOccurrenceTable} />
      <Treemap elements={named} />
      <h2>Groups and bridges</h2>
      <Count key={`groups|${key(element)}`} batch={batch} element={element} kind="communities"
        label="Show groups among linked elements" Result={Communities} />
      {element.kind === 'investigation' && (
        <>
          <h2>Lab values across patients</h2>
          <Count key={`spread|${key(element)}`} batch={batch} element={element} kind="lab-spread" label="Show histogram"
            Result={Histogram} />
          <LabPair key={`pair|${key(element)}`} batch={batch} lab={element}
            labs={named.filter((e) => e.kind === 'investigation' && key(e) !== key(element))} />
        </>
      )}
      <h2>Before and after</h2>
      <Count key={`timing|${key(element)}`} batch={batch} element={element} kind="timing"
        label="Show before and after" Result={BeforeAfter} />
      <h2>Time to another element</h2>
      <TimeTo key={`survival|${key(element)}`} batch={batch} element={element}
        others={named.filter((e) => key(e) !== key(element))} />
      <h2>Recorded again</h2>
      <Count key={`again|${key(element)}`} batch={batch} element={element} kind="recurrence" label="Show recurrence"
        Result={RecurrenceView} />
      <h2>Lab detail</h2>
      <Count key={`lab|${key(element)}`} batch={batch} element={element} kind="lab-detail" label="Show lab values"
        Result={LabDetailView} />
      <h2>Overlap and order</h2>
      <SequencePick key={`order|${key(element)}`} batch={batch} element={element}
        others={named.filter((e) => key(e) !== key(element))} />
      <h2>Compare two groups</h2>
      <CompareWith key={`compare|${key(element)}`} batch={batch} element={element}
        others={named.filter((e) => key(e) !== key(element))} />
      <h2>Medication journey</h2>
      <p className="quiet">All patients in this batch, whatever element is chosen above.</p>
      <Count batch={batch} element={{}} kind="medication-journey" label="Show medication journey" Result={JourneyView} />
      <h2>Repeat encounters</h2>
      <p className="quiet">All patients in this batch, whatever element is chosen above.</p>
      <Count batch={batch} element={{}} kind="encounters" label="Show repeat encounters" Result={EncounterView} />
    </>
  );
}

export default function Explore({ batch, selected, onSelect }) {
  return (
    <Load path={`/api/batches/${batch}/elements`}>
      {({ elements }) => <Picker batch={batch} elements={elements} selected={selected} onSelect={onSelect} />}
    </Load>
  );
}
