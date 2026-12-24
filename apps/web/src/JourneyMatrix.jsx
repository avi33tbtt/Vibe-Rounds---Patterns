// Patients by features, sorted by likeness to one of them, and tracing a feature or an order of features
// (plan section 25). A demo aid: the groups seen here are not a clinical phenotype.
import { useState } from 'react';

// Jaccard scores of every patient against the reference, from the pairs the API sends.
export function sortedBy(aligned, pairs, reference) {
  const scores = new Map(pairs.filter((p) => p.a === reference || p.b === reference)
    .map((p) => [p.a === reference ? p.b : p.a, p]));
  const score = (p) => (p.patient === reference ? 2 : scores.get(p.patient)?.score ?? -1);
  return aligned.toSorted((a, b) => score(b) - score(a)).map((p) => ({ print: p, pair: scores.get(p.patient) ?? null }));
}

// Patients holding every chosen feature; with two or more, on days that do not go back in the order chosen.
export function traceOf(aligned, steps) {
  if (!steps.length) return [];
  return aligned.filter((p) => {
    const days = steps.map((f) => p.items.find((i) => i.feature === f));
    return days.every((item, i) => item && (steps.length === 1
      || (item.day !== null && (i === 0 || item.day >= days[i - 1].day))));
  }).map((p) => p.patient);
}

export default function Matrix({ aligned, pairs }) {
  const [reference, setReference] = useState('');
  const [steps, setSteps] = useState([]);
  const first = aligned.some((p) => p.patient === reference) ? reference : aligned[0].patient;
  const rows = sortedBy(aligned, pairs, first);
  const features = [...new Map(aligned.flatMap((p) => p.items).map((i) => [i.feature, i])).values()]
    .toSorted((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  const live = steps.filter((s) => features.some((f) => f.feature === s));
  const found = traceOf(aligned, live);
  const names = new Map(features.map((f) => [f.feature, `${f.type}: ${f.name}`]));
  return (
    <section>
      <h3>Feature matrix</h3>
      <p><label>Sort by likeness to{' '}
        <select value={first} onChange={(e) => setReference(e.target.value)}>
          {aligned.map((p) => <option key={p.patient}>{p.patient}</option>)}
        </select></label></p>
      <p><label>Trace a feature, then add more to trace an order{' '}
        <select value="" onChange={(e) => setSteps([...live, e.target.value])}>
          <option value="" disabled>Add a feature</option>
          {features.filter((f) => !live.includes(f.feature)).map((f) => <option key={f.feature} value={f.feature}>{names.get(f.feature)}</option>)}
        </select></label>{' '}
        {live.length > 0 && <button type="button" className="link" onClick={() => setSteps([])}>Clear</button>}</p>
      {live.length > 0 && (
        <p role="status">{live.map((s) => names.get(s)).join(', then ')}: {found.length ? found.join(', ') : 'no chosen patient'}
          {' '}({found.length} of {aligned.length}).</p>
      )}
      <div className="scroll"><table>
        <thead><tr><th>Feature</th>{rows.map(({ print, pair }) => (
          <th key={print.patient}>{print.patient}{' '}
            <small>{print.patient === first ? 'reference' : pair?.score === null || !pair ? 'no score' : `${pair.shared.length} shared of ${pair.shared.length + pair.onlyA.length + pair.onlyB.length}`}</small></th>
        ))}</tr></thead>
        <tbody>{features.map((f) => (
          <tr key={f.feature}><td>{names.get(f.feature)}</td>{rows.map(({ print }) => (
            <td key={print.patient}>{print.items.some((i) => i.feature === f.feature) ? '●' : ''}</td>
          ))}</tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">An empty cell means not recorded in the journey, not absent.</p>
    </section>
  );
}
