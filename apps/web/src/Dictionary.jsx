import { useEffect, useState } from 'react';
import { Insights, MOST_TICKED, fromHash, keyOf, toHash } from './Insights.jsx';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const CLASSES = ['clinical condition', 'pregnancy', 'social determinant', 'behavioural', 'clinical workflow',
  'other finding'];

// With onTick each row has a tick box and clicking the row ticks it.
export function ElementTable({ elements, ticked = [], onTick }) {
  if (!elements.length) return <p>No elements in the chosen classes.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr>
        {onTick && <th>Tick</th>}
        <th>Element</th><th>Class</th><th>Kind</th>
        <th className="num">Records</th><th className="num">Data points</th><th className="num">Patients</th>
      </tr></thead>
      <tbody>{elements.map((e) => (
        <tr key={keyOf(e)} onClick={onTick && e.code ? () => onTick(keyOf(e)) : undefined}>
          {onTick && (
            <td>
              <input type="checkbox" aria-label={`Tick ${e.meaning ?? codeText(e)}`} disabled={!e.code}
                checked={ticked.includes(keyOf(e))} onClick={(event) => event.stopPropagation()}
                onChange={() => onTick(keyOf(e))} />
            </td>
          )}
          <td>{e.meaning ?? <span className="warn">No name loaded</span>}<br /><small>{codeText(e)}</small></td>
          <td>{e.class}</td><td>{e.kind}</td>
          <td className="num">{e.records}</td><td className="num">{e.dataPoints}</td><td className="num">{e.patients}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

// Keyed by batch, so ticks never carry from one batch to another.
export default function Dictionary({ batch }) {
  return <Elements key={batch} batch={batch} />;
}

function Elements({ batch }) {
  const [chosen, setChosen] = useState(CLASSES);
  const [{ mode, keys }, setPick] = useState(() => fromHash(window.location.hash));
  // replaceState: ticking adds no history entries, and Back from a patient page restores the ticks.
  useEffect(() => { window.history.replaceState(null, '', toHash(batch, mode, keys)); }, [batch, mode, keys]);
  const tick = (key) => setPick((now) => {
    if (now.keys.includes(key)) return { ...now, keys: now.keys.filter((k) => k !== key) };
    return now.keys.length < MOST_TICKED ? { ...now, keys: [...now.keys, key] } : now;
  });
  const toggle = (name) => setChosen((now) => (now.includes(name) ? now.filter((c) => c !== name) : [...now, name]));
  return (
    <Load path={`/api/batches/${batch}/elements`}>{({ totals, elements }) => {
      const shown = elements.filter((e) => chosen.includes(e.class));
      // Only codes this batch has: an old address may name others.
      const selected = elements.filter((e) => e.code && keys.includes(keyOf(e)))
        .map(({ system, code }) => ({ system, code }));
      return (
        <>
          <p className="totals">Whole batch: {count(totals.records, 'records')}, {count(totals.dataPoints, 'data points')},
            {' '}{count(totals.elements, 'elements')}, {count(totals.patients, 'patients')}.</p>
          <Insights batch={batch} selected={selected} mode={mode}
            onMode={(next) => setPick((now) => ({ ...now, mode: next }))}
            onClear={() => setPick((now) => ({ ...now, keys: [] }))} />
          <fieldset className="filters">
            <legend>Show these classes</legend>
            {CLASSES.map((name) => (
              <label key={name}>
                <input type="checkbox" checked={chosen.includes(name)} onChange={() => toggle(name)} /> {name}
              </label>
            ))}
          </fieldset>
          <p>Showing {shown.length} of {count(elements.length, 'elements')}. Classes come from demo rules that are not approved.</p>
          <ElementTable elements={shown} ticked={keys} onTick={tick} />
        </>
      );
    }}</Load>
  );
}
