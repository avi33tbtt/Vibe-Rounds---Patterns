import { useEffect, useState, useContext } from 'react';
import { call, finished, keep } from './api.js';
import Saved from './Saved.jsx';
import CountPatients from './CountPatients.jsx';
import { Load } from './Load.jsx';
import { CompareTable } from './Compare.jsx';
import { ShownCount } from './ElementDetail.jsx';
import { shown } from './PopulationPairs.jsx';
import { BoxPlots, Histogram, LabDetailView, ScatterGrid } from './LabDetail.jsx';
import { ForestView } from './Forest.jsx';
import { ChecksView } from './LinkChecks.jsx';
import { StabilityView } from './Stability.jsx';
import { LENSES, Mode, parseState, toHash } from './investigation.js';
import { SurvivalView } from './Survival.jsx';
import { Pathways } from './Sequences.jsx';
import { RecurrenceView } from './Journeys.jsx';
import { Communities, Heatmap, LinkName, Network } from './Pictures.jsx';
import { codeText, count } from './words.js';
import Triage, { arrange, labelOf, TriageControls, TriageProvider, TriageView } from './Triage.jsx';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (share) => (share === null ? 'Hidden' : `${Math.round(share * 100)}%`);
const side = ({ system, code }) => ({ system, code });
// A count opens its patients only where it is shown and gives no hidden rest away; the server checks again.
const opens = (e) => e.both >= 5 && e.share !== null;
// Only asked-shown results hold counts of 1 to 4 (ND-57): marked, and printed as the masked value.
const small = (n) => n > 0 && n < 5;
const anySmall = (parts) => Object.values(parts ?? {}).some(small);
// Marks a small value. One that would give a small value away is printed as hidden too.
const guard = (few, hide, value) => (!few && hide
  ? <span className="revealed" data-masked="Hidden">{value}</span> : shown(few, value, 'Hidden'));

// Demo cut-off, not reviewed (ND-6, ND-34): 10 percentage points from the share of all patients.
const GAP = 0.1;
const gap = (e) => e.share - e.baseRate;

// Signal keeps links whose counts can be shown and that differ enough from the base rate, biggest gap first.
export function signalLinks(elements) {
  return elements.filter((e) => e.share !== null && e.baseRate !== null && Math.abs(gap(e)) >= GAP - 1e-9)
    .sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)) || name(a).localeCompare(name(b)));
}

function ModeSwitch({ mode, setMode }) {
  return [['signal', 'Signal'], ['explore', 'Explore']].map(([id, label]) => (
    <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
  ));
}

// Says what the label filter leaves out of a picture, with the way back.
function LeftOut({ what, total, shown }) {
  const triage = useContext(TriageView);
  if (shown === total) return null;
  return (
    <p>{what}: {total - shown} of {count(total, 'links')} left out by the label filter.{' '}
      <button type="button" onClick={() => triage.setOnly('all')}>Show all</button></p>
  );
}

// The heatmap lists the same links as the table: Signal ones, or all of them, under the same sort and filter.
export function LinkHeatmap({ result }) {
  const mode = useContext(Mode)?.mode;
  const triage = useContext(TriageView);
  const listed = mode === 'signal' ? signalLinks(result.elements) : result.elements;
  const elements = arrange(listed, triage);
  return (
    <>
      <LeftOut what="Heatmap" total={listed.length} shown={elements.length} />
      <Heatmap result={{ ...result, elements }} />
    </>
  );
}

const NoRanking = () => (
  <p className="quiet">Signal and Explore do not change this lens: it has no ranking, so every row is listed.</p>
);

export function CoOccurrenceTable({ result, batch, initialView = 'signal' }) {
  const [asked, setAsked] = useState();
  const shared = useContext(Mode);
  const [local, setLocal] = useState(initialView);
  const view = shared?.mode ?? local;
  const setView = shared?.setMode ?? setLocal;
  const { element, selected, total, compared } = result;
  const triage = useContext(TriageView);
  const listed = view === 'signal' ? signalLinks(result.elements) : result.elements;
  const elements = arrange(listed, triage);
  const labelled = !!triage?.labels.size;
  const open = batch && elements.find((e) => key(e) === asked);
  return (
    <>
      <p>{name(element)}: {shown(small(selected), selected, '<5')} of {shown(small(total), total, '<5')} patients. Compared with {count(compared, 'elements')}.</p>
      <p>
        {!shared && <ModeSwitch mode={view} setMode={setView} />}{' '}
        Showing {elements.length} of {count(result.elements.length, 'links')}.
      </p>
      <p className="quiet">{view === 'signal'
        ? 'Links 10 or more points from the share of all patients, biggest gap first. A demo cut-off; hidden counts are left out.'
        : 'Every link, unranked, including weak ones and hidden counts.'}</p>
      <p className="warn">With many comparisons, some links appear by chance. A gap is not importance or cause.</p>
      <TriageControls />
      {elements.length < listed.length && (
        <p>{listed.length - elements.length} left out by the label filter.{' '}
          <button type="button" onClick={() => triage.setOnly('all')}>Show all</button></p>
      )}
      {!listed.length ? (
        <p>{view === 'signal' ? 'No link passes the Signal cut-off. Explore lists every link.'
          : 'No other named element is recorded in these patients.'}</p>
      ) : (
        <div className="scroll"><table>
          <thead><tr>
            <th>Also recorded</th><th className="num">Patients with both</th>
            <th className="num">Share of those selected</th><th className="num">Share of all patients</th>
            {labelled && <th>Model label, unverified</th>}
          </tr></thead>
          <tbody>{elements.map((e) => {
            const [few, rare] = [small(e.both) || small(selected), small(e.patients) || small(total)];
            return (
            <tr key={key(e)}>
              <td><LinkName element={e} /><br /><small>{codeText(e)}</small></td>
              <td className="num">{batch && opens(e) ? (
                <button type="button" className="link" title="List these patients"
                  aria-label={`List the ${e.both} patients with ${name(element)} and ${name(e)}`}
                  onClick={() => setAsked(key(e))}>{e.both}</button>
              ) : shown(few, e.both, '<5')}</td><td className="num">{shown(few, percent(e.share), 'Hidden')}</td>
              <td className="num">{shown(rare, percent(e.baseRate), 'Hidden')}</td>
              {labelled && <td>{labelOf(triage, e)}</td>}
            </tr>
            );
          })}</tbody>
        </table></div>
      )}
      {open && (
        <>
          <h3>Patients with {name(element)} and {name(open)}</h3>
          <CountPatients key={`${batch}|${asked}`} batch={batch} open
            ask={{ element: side(element), with: side(open) }} />
        </>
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
        <tbody>{rows.map((r) => {
          const hide = small(r.patients) || anySmall(r.states);
          return (
            <tr key={`${key(r)}|${r.fromKind}|${r.toKind}`}>
              <td>{name(r)}<br /><small>{codeText(r)}</small></td><td>{r.fromKind} / {r.toKind}</td>
              <td className="num">{shown(small(r.patients), r.patients, '<5')}</td>
              {['before', 'same', 'after', 'unknown'].map((s) => (
                <td key={s} className="num">{r.states ? guard(small(r.states[s]), hide, r.states[s]) : 'Hidden'}</td>
              ))}
              {[r.gaps.before, r.gaps.after].map((g, i) => (
                <td key={i}>{guard(anySmall(g), hide, gapText(g))}</td>
              ))}
            </tr>
          );
        })}</tbody>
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
        <p key={timeKind}>{timeKind}: {bands ? FOLLOW.map(([id, label], i) => (
          <span key={id}>{i > 0 && ', '}{label}: {guard(small(bands[id]), anySmall(bands), bands[id])}</span>
        )) : 'Hidden'}</p>
      ))}
      <h3>Lab trends available after it</h3>
      <p className="quiet">Patients with numeric results in one unit on 2 or more days, from the day of the first
        record onward. It says a trend can be looked at, not what it shows. No lab listed is not a normal result.</p>
      {!labs.length ? <p>No lab has results on 2 or more days here.</p> : (
        <ul>{labs.map((l) => (
          <li key={`${key(l)}|${l.unit}|${l.fromKind}`}>{name(l)} ({l.unit}, from {l.fromKind} date): {shown(small(l.patients), l.patients, '<5')} patients</li>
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

// Caps (demo values): neighbours added per step, and steps.
const PER_STEP = 5;
const STEPS = 3;

// The network grows one picked node at a time. The trail says which counts each new node came from.
export function GrowingNetwork({ batch, element, links, initial = [] }) {
  const linked = useContext(Mode)?.linked;
  const triage = useContext(TriageView);
  const [trail, setTrail] = useState(initial);
  const kept = arrange(links, triage); // labels cover this element's own links, not added neighbours
  const nodes = [...kept.slice(0, 12), ...trail.flatMap((step) => step.links)];
  const on = new Set([element, ...nodes].map(key));
  const picked = nodes.find((e) => key(e) === linked);
  const open = picked && trail.length < STEPS && !trail.some((step) => step.from === key(picked));
  const Offer = ({ result }) => {
    const more = signalLinks(result.elements).filter((e) => !on.has(key(e))).slice(0, PER_STEP);
    return more.length ? (
      <p><button type="button" onClick={() => setTrail([...trail, { from: key(picked), name: name(picked), links: more }])}>
        Add {more.length} to the network</button> {more.map(name).join(', ')}</p>
    ) : <p>No further Signal link of {name(picked)} can be added.</p>;
  };
  if (!links.length) return null;
  return (
    <>
      <LeftOut what="Network" total={links.length} shown={kept.length} />
      {kept.length < links.length && trail.length > 0 && (
        <p className="quiet">Neighbours added from a left-out link are not drawn until it is shown again.</p>
      )}
      <Network element={element} links={kept} added={trail} />
      {trail.length > 0 && (
        <p>Trail: {[name(element), ...trail.map((step) => step.name)].join(' → ')}{' '}
          <button type="button" onClick={() => setTrail(trail.slice(0, -1))}>Remove last step</button></p>
      )}
      {open ? (
        <>
          <p className="quiet">Neighbours of {name(picked)} are counted among all patients with it, not only those
            with {name(element)}. A trail is not a path patients took.</p>
          <Count key={key(picked)} batch={batch} element={picked} kind="co-occurrence"
            label={`Find neighbours of ${name(picked)}`} Result={Offer} />
        </>
      ) : <p className="quiet">{trail.length >= STEPS ? `The network stops at ${STEPS} steps.`
        : 'Pick a node or link to add its neighbours.'}</p>}
    </>
  );
}

// Starts the count for one element and asks about the job once a second until it ends.
export function Count({ batch, element, kind, label, Result, extra, idle, auto }) {
  const kept = JSON.stringify([batch, kind, element.system, element.code, extra]);
  const [id, setId] = useState();
  const [own, setJob] = useState();
  // A count finished in another lens is read from memory, never worked out twice.
  const job = id ? own : own ?? finished.get(kept);
  const [error, setError] = useState('');
  const running = !error && !!id && (!job || job.state === 'queued' || job.state === 'running');
  const fail = (failure) => setError(failure.message);
  const start = () => {
    setError('');
    finished.delete(kept);
    setJob(undefined);
    setId(undefined);
    const { system, code } = element;
    call(`/api/batches/${batch}/${kind}`, { system, code, ...extra }).then((r) => setId(r.job), fail);
  };
  // A count asked for by an earlier click starts by itself, unless it is already in memory.
  useEffect(() => { if (auto && !job) start(); }, []);
  useEffect(() => {
    if (!running) return undefined;
    const take = (answer) => {
      if (answer.state === 'done') keep(kept, answer);
      setJob(answer);
    };
    const timer = window.setTimeout(() => call(`/api/jobs/${id}`).then(take, fail), 1000);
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
      {idle && !running && job?.state !== 'done' && <p className="quiet">{idle}</p>}
      <TriageProvider key={job?.id}>
        {job?.state === 'done' && <Result result={job.result} batch={batch} />}
        {job?.state === 'done' && Result === CoOccurrenceTable && <LinkHeatmap result={job.result} />}
        {job?.state === 'done' && Result === CoOccurrenceTable && (
          <GrowingNetwork batch={batch} element={job.result.element} links={signalLinks(job.result.elements)} />
        )}
        {job?.state === 'done' && Result === CoOccurrenceTable && job.id && (
          <Triage key={job.id} source={job.id} elements={job.result.elements} />
        )}
        {job?.state === 'done' && Result === CoOccurrenceTable && <SaveDraft batch={batch} result={job.result} />}
      </TriageProvider>
      {job?.state === 'failed' && <p className="warn" role="alert">The count failed. Try again.</p>}
      {job?.state === 'cancelled' && <p>The count was cancelled.</p>}
    </>
  );
}

function CompareWith({ batch, element, others }) {
  const [chosen, setChosen] = useState('');
  const [third, setThird] = useState('');
  const [reveal, setReveal] = useState(false);
  if (!others.length) return <p>There is no second element to compare with.</p>;
  const other = others.find((e) => key(e) === chosen) ?? others[0];
  const rest = others.filter((e) => e !== other);
  const within = rest.find((e) => key(e) === third);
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
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values
      </label></p>
      {reveal ? <>
        <p className="quiet">Small counts are shown in the group comparison only, and each use is audited.</p>
        <ShownCount key={`${key(element)}|${key(other)}|${within ? key(within) : ''}`} batch={batch} path="compare"
          body={{ ...side(element), other: side(other), ...(within && { within: side(within) }) }}
          label="Compare groups with hidden values" Result={CompareTable} />
      </> : <Count key={`${key(element)}|${key(other)}|${within ? key(within) : ''}`} batch={batch} element={element} kind="compare"
        label="Compare groups" Result={CompareTable} extra={{ other: side(other), ...(within && { within: side(within) }) }} />}
      <LabBoxes key={`boxes|${key(element)}|${key(other)}`} batch={batch} first={element} second={other}
        labs={[element, ...others].filter((e) => e.kind === 'investigation')} />
    </>
  );
}

// The selected lab against one other lab.
function LabPair({ batch, lab, labs, reveal }) {
  const [chosen, setChosen] = useState('');
  if (!labs.length) return null;
  const other = labs.find((e) => key(e) === chosen) ?? labs[0];
  return (
    <>
      <p><label>Against{' '}
        <select value={key(other)} onChange={(e) => setChosen(e.target.value)}>
          {labs.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      {reveal
        ? <ShownCount key={key(other)} batch={batch} path="lab-scatter" label="Show binned scatter with hidden values"
          body={{ first: side(lab), second: side(other) }} Result={ScatterGrid} />
        : <Count key={key(other)} batch={batch} element={{}} kind="lab-scatter" label="Show binned scatter"
          Result={ScatterGrid} extra={{ first: side(lab), second: side(other) }} />}
    </>
  );
}

// One check of a link, with small groups shown on request (ND-57). Off again for another pair or after a reload.
function PairCount({ batch, element, other, kind, label, what, Result }) {
  const [reveal, setReveal] = useState(false);
  return (
    <>
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values in {what}
      </label></p>
      {reveal ? <>
        <p className="quiet">Small counts are shown in {what} only, and each use is audited.</p>
        <ShownCount batch={batch} path={kind} body={{ ...side(element), other: side(other) }}
          label={`${label} with hidden values`} Result={Result} />
      </> : <Count batch={batch} element={element} kind={kind} label={label} Result={Result} extra={{ other: side(other) }} />}
    </>
  );
}

function TimeTo({ batch, element, other }) {
  return (
    <>
      <PairCount key={key(other)} batch={batch} element={element} other={other} kind="survival" what="the survival curve"
        label="Show survival curve" Result={SurvivalView} />
      <Count key={`strata|${key(other)}`} batch={batch} element={element} kind="strata" label="Compare by sex, age and records"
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
  const [reveal, setReveal] = useState(false);
  const chosen = [...new Set(picked)].map((id) => others.find((e) => key(e) === id)).filter(Boolean);
  const rest = others.filter((e) => !chosen.includes(e));
  const split = rest.find((e) => key(e) === splitBy);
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
          <p><label>
            <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values
          </label></p>
          {reveal ? <>
            <p className="quiet">Small counts are shown in overlap and order only, and each use is audited.</p>
            <ShownCount key={`${chosen.map(key).join()}|${split ? key(split) : ''}`} batch={batch} path="sequences"
              body={{ ...side(element), others: chosen.map(side), ...(split && { split: side(split) }) }}
              label="Show overlap and order with hidden values" Result={Pathways} />
          </> : <Count key={`${chosen.map(key).join()}|${split ? key(split) : ''}`} batch={batch} element={element} kind="sequences"
            label="Show overlap and order" Result={Pathways}
            extra={{ others: chosen.map(side), ...(split && { split: side(split) }) }} />}
        </>
      )}
    </>
  );
}

// The evidence for one link, each kind apart and with no combined score (ND-18). Counts are shared with
// the other lenses.
export function Evidence({ batch, element, other }) {
  const pair = { other: side(other) };
  const same = (e) => key(e) === key(other);
  const BaseRate = ({ result: { selected, elements, period, undated } }) => {
    const link = elements.find(same);
    return (
      <>
        {link
          ? <p>Patients with both: {link.both}. Share of the {selected} with {name(element)}: {percent(link.share)}. Share
            of all patients: {percent(link.baseRate)}.</p>
          : <p>No patient is listed with both.</p>}
        {link && opens(link) && (
          <CountPatients batch={batch} ask={{ element: side(element), with: side(link) }}
            label="List the patients with both" />
        )}
        {period && <p>Observation period: {period.from ? `${period.from} to ${period.to}` : 'no dated record'}, all
          records in this batch. No time window: recorded together at any time.</p>}
        {link && undated !== undefined && <p>Patients with no date on any record of {name(element)}: {undated}. Of
          {' '}{name(other)}: {link.undated}. Their order cannot be known.</p>}
      </>
    );
  };
  const Timing = ({ result }) => {
    const rows = result.rows.filter(same);
    return rows.length ? <TimingTable result={{ ...result, rows }} />
      : <p>No timing row for this pair.</p>;
  };
  const checks = [
    ['Base rate', 'co-occurrence', 'Count the base rate', BaseRate],
    ['Timing', 'timing', 'Check timing', Timing],
    ['Sex, age and record density', 'strata', 'Compare by sex, age and records', ForestView, pair],
    ['Stability', 'stability', 'Check stability', StabilityView, pair],
    ['Recording artifacts', 'link-checks', 'Check for artifacts', ChecksView, pair],
  ];
  return (
    <>
      <p>{name(element)} and {name(other)}. Each check is read on its own; there is no combined score.</p>
      <p className="warn">Recorded together is not order and not cause.</p>
      {checks.map(([title, kind, label, Result, extra]) => (
        <div key={kind}>
          <h3>{title}</h3>
          <Count batch={batch} element={element} kind={kind} label={label} Result={Result} extra={extra}
            idle="Not run." />
        </div>
      ))}
      <SaveDraft batch={batch} result={{ element, elements: [other] }} />
    </>
  );
}

// The linked elements table, with small groups shown on request (ND-57).
function LinkedElements({ batch, element }) {
  const [reveal, setReveal] = useState(false);
  return (
    <>
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values
      </label></p>
      {reveal ? <>
        <p className="quiet">Small counts are shown in this table only, and each use is audited. Turn this off for the
          heatmap, network, model labels and saving a draft.</p>
        <ShownCount batch={batch} path="co-occurrence" body={side(element)} label="Show linked elements with hidden values"
          Result={CoOccurrenceTable} />
      </> : <Count batch={batch} element={element} kind="co-occurrence" label="Show what goes with it"
        Result={CoOccurrenceTable} />}
    </>
  );
}

// Before and after, with small groups shown on request (ND-57).
function TimeOrder({ batch, element }) {
  const [reveal, setReveal] = useState(false);
  return (
    <>
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values
      </label></p>
      {reveal ? <>
        <p className="quiet">Small counts are shown in before and after only, and each use is audited.</p>
        <ShownCount batch={batch} path="timing" body={side(element)} label="Show before and after with hidden values"
          Result={BeforeAfter} />
      </> : <Count batch={batch} element={element} kind="timing" label="Show before and after" Result={BeforeAfter} />}
    </>
  );
}

// Recorded again, with small groups shown on request (ND-57).
function Again({ batch, element }) {
  const [reveal, setReveal] = useState(false);
  return (
    <>
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values
      </label></p>
      {reveal ? <>
        <p className="quiet">Small counts are shown in recorded again only, and each use is audited.</p>
        <ShownCount batch={batch} path="recurrence" body={side(element)} label="Show recurrence with hidden values"
          Result={RecurrenceView} />
      </> : <Count batch={batch} element={element} kind="recurrence" label="Show recurrence" Result={RecurrenceView} />}
    </>
  );
}

// The lab views, with small groups shown on request (ND-57). Off again for another element or after a reload.
function LabViews({ batch, element, labs }) {
  const [reveal, setReveal] = useState(false);
  return (
    <>
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden values
      </label></p>
      {reveal && <p className="quiet">Small counts are shown in these three views only, and each use is audited.
        Units with fewer than 20 patients stay left out of the histogram and scatter.</p>}
      <h2>Lab values across patients</h2>
      {reveal
        ? <ShownCount batch={batch} path="lab-spread" body={side(element)} label="Show histogram with hidden values"
          Result={Histogram} />
        : <Count batch={batch} element={element} kind="lab-spread" label="Show histogram" Result={Histogram} />}
      <LabPair batch={batch} lab={element} labs={labs} reveal={reveal} />
      <h2>Lab detail</h2>
      {reveal
        ? <ShownCount batch={batch} path="lab-detail" body={side(element)} label="Show lab values with hidden values"
          Result={LabDetailView} />
        : <Count batch={batch} element={element} kind="lab-detail" label="Show lab values" Result={LabDetailView} />}
    </>
  );
}

export function Picker({ batch, elements, selected = '', linked = '', lens = 'links', mode, onChange }) {
  const [local, setLocal] = useState(selected);
  const chosen = onChange ? selected : local;
  const named = elements.filter((e) => e.identified).sort((a, b) => name(a).localeCompare(name(b)));
  if (!named.length) return <p>No named elements in this batch, so there is nothing to compare.</p>;
  const element = named.find((e) => key(e) === chosen) ?? named[0];
  const others = named.filter((e) => e !== element);
  const other = others.find((e) => key(e) === linked) ?? others[0];
  const lab = element.kind === 'investigation';
  const shown = lens === 'labs' && !lab ? 'links' : lens;
  // The whole state goes out, so the address always says what is on screen.
  const change = (patch) => {
    const now = { element: key(element), linked: other ? key(other) : '', lens: shown, mode: mode ?? 'signal' };
    if (patch.element) setLocal(patch.element);
    onChange?.(now, { ...now, ...patch });
  };
  const option = (e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>;
  return (
    <Mode.Provider value={onChange ? {
      mode, setMode: (next) => change({ mode: next }),
      linked: other ? key(other) : '', pick: (next) => change({ linked: key(next) }),
      open: (from, to) => change({ element: key(from), linked: key(to), lens: 'evidence' }),
    } : null}>
      <p><label>Element{' '}
        <select value={key(element)} onChange={(e) => change({ element: e.target.value })}>{named.map(option)}</select>
      </label>{' '}
      {other && <label>Linked element{' '}
        <select value={key(other)} onChange={(e) => change({ linked: e.target.value })}>{others.map(option)}</select>
      </label>}</p>
      <p>{name(element)}: {count(element.patients, 'patients')}.</p>
      <p>
        {Object.entries(LENSES).filter(([id]) => id !== 'labs' || lab).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={shown === id} onClick={() => change({ lens: id })}>{label}</button>
        ))}
      </p>
      {onChange && <p>Links shown: <ModeSwitch mode={mode} setMode={(next) => change({ mode: next })} /></p>}
      {onChange && (
        <Saved batch={batch}
          now={{ element: key(element), linked: other ? key(other) : '', lens: shown, mode: mode ?? 'signal' }} />
      )}

      {/* Lenses are hidden, not removed, so a finished count survives a change of lens. */}
      <section hidden={shown !== 'links'}>
        <p className="quiet">Recorded in the same patients, at any time. Not order and not cause. Fewer than 5 is shown as &lt;5.</p>
        <LinkedElements key={key(element)} batch={batch} element={element} />
        <h2>Groups and bridges</h2>
        <Count key={`groups|${key(element)}`} batch={batch} element={element} kind="communities"
          label="Show groups among linked elements" Result={Communities} />
      </section>
      <section hidden={shown !== 'time'}>
        <NoRanking />
        <h2>Before and after</h2>
        <TimeOrder key={`timing|${key(element)}`} batch={batch} element={element} />
        <h2>Time to the linked element, and checks on the link</h2>
        {other ? <TimeTo key={`${key(element)}|${key(other)}`} batch={batch} element={element} other={other} />
          : <p>There is no second element to follow to.</p>}
        <h2>Recorded again</h2>
        <Again key={`again|${key(element)}`} batch={batch} element={element} />
      </section>
      <section hidden={shown !== 'cohorts'}>
        <NoRanking />
        <h2>Overlap and order</h2>
        <SequencePick key={`order|${key(element)}`} batch={batch} element={element} others={others} />
        <h2>Compare two groups</h2>
        <CompareWith key={`compare|${key(element)}`} batch={batch} element={element} others={others} />
      </section>
      <section hidden={shown !== 'evidence'}>
        <h2>Evidence for one link</h2>
        {other ? <Evidence key={`${key(element)}|${key(other)}`} batch={batch} element={element} other={other} />
          : <p>There is no second element, so there is no link.</p>}
      </section>
      {lab && (
        <section hidden={shown !== 'labs'}>
          <LabViews key={`lab|${key(element)}`} batch={batch} element={element}
            labs={others.filter((e) => e.kind === 'investigation')} />
        </section>
      )}
    </Mode.Provider>
  );
}

// The last investigation of each batch, in memory only, so the Explore tab comes back to it.
const remembered = new Map();

export default function Explore({ batch, parts = [] }) {
  const state = parts[0] ? parseState(parts) : remembered.get(batch) ?? parseState();
  if (parts[0]) remembered.set(batch, state);
  const change = (now, next) => {
    // Write the current view into this history entry first, so Back returns to it.
    window.history.replaceState(null, '', toHash(batch, now));
    window.location.hash = toHash(batch, next);
  };
  return (
    <Load path={`/api/batches/${batch}/elements`}>
      {({ elements }) => (
        <Picker batch={batch} elements={elements} selected={state.element} linked={state.linked} lens={state.lens}
          mode={state.mode} onChange={change} />
      )}
    </Load>
  );
}
