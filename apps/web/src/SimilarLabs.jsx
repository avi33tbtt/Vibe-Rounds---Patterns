// Lab chips and the Labs tab of a similar group (row P13.9). The figures arrive masked (ND-2).
import { useState } from 'react';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${Math.round(x * 100)}%`;
const PICKS = ['latest', 'first', 'highest', 'lowest'];
const FLAGS = { high: 'above range', low: 'below range', normal: 'in range' };
const KINDS = { labFlag: 'Above or below range', labValue: 'Value band', labCombination: 'Lab combination' };
const unitText = (unit) => unit ?? 'no unit';

export function labText(f) {
  if (f.lens === 'labCombination') return `${f.labs.map(name).join(' and ')} ${FLAGS[f.is]} on one day`;
  if (f.lens === 'labFlag') return `${f.pick} ${name(f)} ${FLAGS[f.is]}`;
  const band = [f.min !== undefined && `from ${f.min}`, f.max !== undefined && `to ${f.max}`].filter(Boolean).join(' ');
  return `${f.pick} ${name(f)} ${band} (${unitText(f.unit)})`;
}

// The feature the form describes, or null while something is missing.
export function labFeature(labs, { lens, chosen, pick, is, min, max, unit }) {
  const found = chosen.map((value) => labs.find((l) => key(l) === value)).filter(Boolean)
    .map(({ system, code, meaning }) => ({ system, code, meaning }));
  if (lens === 'labCombination') return found.length > 1 ? { lens, labs: found, is } : null;
  if (!found.length) return null;
  if (lens === 'labFlag') return { lens, ...found[0], pick, is };
  const ends = Object.fromEntries(Object.entries({ min, max }).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
  if (!Object.keys(ends).length || ends.min > ends.max) return null;
  return { lens, ...found[0], unit: unit.trim() || null, pick, ...ends };
}

const START = { lens: 'labFlag', chosen: [], pick: 'latest', is: 'high', min: '', max: '', unit: '' };

export function LabPicker({ labs, onAdd }) {
  const [form, setForm] = useState(START);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const many = form.lens === 'labCombination';
  const feature = labFeature(labs, form);
  const select = (label, field, options) => (
    <label>{label}{' '}
      <select value={form[field]} onChange={set(field)}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  return (
    <fieldset>
      <legend>Add a lab condition</legend>
      {select('Kind', 'lens', Object.entries(KINDS))}{' '}
      <label>{many ? 'Labs (choose 2 or more)' : 'Lab'}{' '}
        <select multiple={many} value={many ? form.chosen : form.chosen[0] ?? ''}
          onChange={(e) => setForm({ ...form, chosen: [...e.target.selectedOptions].map((o) => o.value).filter(Boolean) })}>
          {!many && <option value="">Choose a lab</option>}
          {labs.map((l) => <option key={key(l)} value={key(l)}>{name(l)} ({codeText(l)})</option>)}
        </select>
      </label>{' '}
      {!many && select('Result', 'pick', PICKS.map((p) => [p, p]))}{' '}
      {form.lens === 'labValue' ? (
        <>
          <label>From{' '}<input type="number" step="any" value={form.min} onChange={set('min')} /></label>{' '}
          <label>To{' '}<input type="number" step="any" value={form.max} onChange={set('max')} /></label>{' '}
          <label>Unit, as in the file{' '}<input value={form.unit} onChange={set('unit')} /></label>
        </>
      ) : select('Is', 'is', Object.entries(FLAGS))}{' '}
      <button type="button" disabled={!feature} onClick={() => { onAdd(feature); setForm(START); }}>Add lab condition</button>
    </fieldset>
  );
}

const share = (s) => (s.patients === null ? 'Hidden' : `${s.patients} (${percent(s.share)})`);

function Lab({ lab }) {
  return (
    <section>
      <h4>{name(lab)}{lab.matchedOn && <small> (used to match)</small>}</h4>
      <p>{lab.patients ?? 'A hidden number of'} patients in the group have a result.
        {lab.range ? ` Of ${lab.range.judged} with a flag or range: above ${share(lab.range.above)}, below ${share(lab.range.below)}.`
          : ' Range shares are not shown.'}</p>
      {lab.units.length > 0 && (
        <div className="scroll"><table>
          <thead><tr><th>Unit</th><th className="num">Patients</th><th className="num">Low</th>
            <th className="num">Median</th><th className="num">High</th></tr></thead>
          <tbody>{lab.units.map((u) => (
            <tr key={u.unit ?? ''}>
              <td>{unitText(u.unit)}</td><td className="num">{u.patients ?? 'Hidden'}</td>
              <td className="num">{u.low}</td><td className="num">{u.median}</td><td className="num">{u.high}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {lab.hiddenUnits > 0 && <p className="quiet">Units with too few patients for a spread: {lab.hiddenUnits}.</p>}
    </section>
  );
}

export function Labs({ result: { labs } }) {
  if (!labs.length) return <p>No lab has results for 5 or more patients in this group.</p>;
  return (
    <>
      <h3>Labs in this group</h3>
      {labs.map((lab) => <Lab key={key(lab)} lab={lab} />)}
      <p className="quiet">Each patient gives their median per unit. High and low come only from the file.
        Low and high here are the 5th value from each end.</p>
    </>
  );
}
