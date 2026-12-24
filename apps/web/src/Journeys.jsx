import { PairLink, shown } from './PopulationPairs.jsx';
import { Sankey } from './Sequences.jsx';
import { codeText } from './words.js';

const name = (m) => `${m.meaning ?? codeText(m)} (${m.kind})`;
const stepText = (step) => step.map(name).join(' + ');
const BANDS = [['under30', 'Under 30 days'], ['under365', '30 to 364 days'], ['more', '365 days or more']];
const NONE = 'No new medication recorded';

// The first medication recorded and the next new one. The flow is drawn from the shown rows only.
export function JourneyView({ result: { any, paths, unordered, hidden } }) {
  if (any === '<5') return <p>Fewer than 5 patients have a medication record, so nothing is shown.</p>;
  // Asked shown (ND-57): a result with any count of 1 to 4 is marked, and its flow and small rows do not print.
  const tiny = small(any) || paths.some((p) => small(p.patients) || Object.values(p.gaps ?? {}).some(small));
  // The flow diagram refers to elements by position.
  const elements = [];
  const at = (m) => ({ element: elements.push({ meaning: m.meaning ?? codeText(m) }) - 1, kind: m.kind });
  const flows = paths.map((p) => ({ of: [p.first, p.next].filter(Boolean).map((step) => step.map(at)), patients: p.patients }));
  return (
    <>
      <p>{shown(small(any), any, '<5')} patients have a medication record.</p>
      <p className="warn">The first record here may not be the first treatment ever, and a new medication is not proof
        of a switch or a stop. No new one recorded is not proof of none. Order is not cause.</p>
      <div className={tiny ? 'no-print' : undefined}><Sankey elements={elements} paths={flows} /></div>
      <div className="scroll"><table>
        <thead><tr><th>First recorded</th><th>Next new</th><th className="num">Patients</th>
          {BANDS.map(([id, text]) => <th key={id} className="num">{text}</th>)}</tr></thead>
        <tbody>{paths.map((p) => (
          <tr key={JSON.stringify([p.first, p.next])} className={small(p.patients) ? 'no-print' : undefined}>
            <td>{stepText(p.first)}</td>
            <td>{p.next ? stepText(p.next) : NONE}
              {/* One link for each first and next medication of the row; a shown row has 5 patients or more. */}
              {p.next?.flatMap((to) => p.first.map((from) => (
                <div key={`${from.system}|${from.code} ${to.system}|${to.code}`}>
                  <PairLink from={from} to={to} text={p.first.length + p.next.length > 2
                    ? `Investigate ${from.meaning ?? codeText(from)}, then ${to.meaning ?? codeText(to)}` : 'Investigate'} />
                </div>
              )))}
            </td><td className="num">{shown(small(p.patients), p.patients, 'Hidden')}</td>
            {BANDS.map(([id]) => <td key={id} className="num">{p.next
              ? shown(small(p.gaps?.[id]), p.gaps?.[id] ?? 'Hidden', 'Hidden') : '–'}</td>)}
          </tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">"+" means the same day. Order unknown (a medication with no day-level date or no name):{' '}
        {unordered ?? 'Hidden'}.{hidden > 0 && ` ${hidden} small groups are hidden.`}</p>
    </>
  );
}

const STATES = [['within365', 'Recorded again 30 to 364 days after a record'], ['later', 'Recorded again 365 days or more after'],
  ['closeOnly', 'Recorded on other days, all under 30 days apart'], ['oneDay', 'Recorded on one day only'],
  ['unknown', 'Unknown (no day-level date)']];

// Only asked-shown results hold counts of 1 to 4 (ND-57): marked, and printed as the masked value.
const small = (n) => n > 0 && n < 5;

export function RecurrenceView({ result: { total, states } }) {
  const hide = !!states && (small(total) || Object.values(states).some(small));
  if (total === '<5') return <p>Fewer than 5 patients have this, so nothing is shown.</p>;
  return (
    <>
      <p>{shown(small(total), total, '<5')} patients have this element. Each is in one row.</p>
      <p className="warn">A second record may be follow-up of the same problem, not a new episode. One day only is not
        proof it did not come back.</p>
      <div className="scroll"><table>
        <thead><tr><th>Records</th><th className="num">Patients</th></tr></thead>
        <tbody>{STATES.map(([id, text]) => (
          <tr key={id}><td>{text}</td><td className="num">{!small(states[id]) && hide
            ? <span className="revealed" data-masked="Hidden">{states[id] ?? 'Hidden'}</span>
            : shown(small(states[id]), states[id] ?? 'Hidden', 'Hidden')}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

const VISITS = [['none', 'No encounter recorded'], ['one', '1'], ['few', '2 or 3'], ['several', '4 to 9'], ['many', '10 or more']];

export function EncounterView({ result: { total, bands } }) {
  const hide = !!bands && (small(total) || Object.values(bands).some(small));
  if (total === '<5') return <p>Fewer than 5 patients, so nothing is shown.</p>;
  return (
    <>
      <p>{shown(small(total), total, '<5')} patients have an element record.</p>
      <p className="warn">No encounter recorded is not proof of none. A batch imported before encounters were kept
        shows none until it is imported again.</p>
      <div className="scroll"><table>
        <thead><tr><th>Encounters recorded</th><th className="num">Patients</th></tr></thead>
        <tbody>{VISITS.map(([id, text]) => (
          <tr key={id}><td>{text}</td><td className="num">{!small(bands[id]) && hide
            ? <span className="revealed" data-masked="Hidden">{bands[id] ?? 'Hidden'}</span>
            : shown(small(bands[id]), bands[id] ?? 'Hidden', 'Hidden')}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
