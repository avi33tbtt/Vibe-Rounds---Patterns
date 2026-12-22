// Treatment, sequence and timing chips, and the Treatments tab (row P13.14). The figures arrive masked (ND-2).
import { useState } from 'react';
import { RowActions } from './SimilarActions.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${Math.round(x * 100)}%`;
const KINDS = { treatment: 'Had a treatment or procedure', sequence: 'One thing then another', ageAtFirst: 'Age at first record' };

export function eventText(f) {
  if (f.lens === 'treatment') return `had ${name(f)}`;
  if (f.lens === 'ageAtFirst') return `${name(f)} first recorded at age ${f.min} to ${f.max}`;
  return `${f.elements.map(name).join(' then ')}${f.within ? `, each within ${f.within} days` : ''}`;
}

// The feature the form describes, or null while something is missing.
export function eventFeature(elements, { lens, first, second, within, min, max }) {
  const pick = (value) => {
    const found = elements.find((e) => key(e) === value);
    return found && { system: found.system, code: found.code, meaning: found.meaning };
  };
  const one = pick(first);
  if (!one) return null;
  if (lens === 'treatment') return { lens, ...one };
  if (lens === 'sequence') {
    const two = pick(second);
    const days = within === '' ? undefined : Number(within);
    if (!two || (days !== undefined && !(Number.isInteger(days) && days > 0))) return null;
    return { lens, elements: [one, two], ...(days && { within: days }) };
  }
  const ages = [min, max].map(Number);
  return min === '' || max === '' || ages[0] > ages[1] || !ages.every((a) => Number.isInteger(a) && a >= 0)
    ? null : { lens, ...one, min: ages[0], max: ages[1] };
}

const START = { lens: 'treatment', first: '', second: '', within: '', min: '', max: '' };

export function EventPicker({ elements, onAdd }) {
  const [form, setForm] = useState(START);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const coded = elements.filter((e) => e.code);
  const choices = form.lens === 'treatment' ? coded.filter((e) => ['treatment', 'procedure'].includes(e.kind)) : coded;
  const feature = eventFeature(choices, form);
  const select = (label, field) => (
    <label>{label}{' '}
      <select value={form[field]} onChange={set(field)}>
        <option value="">Choose one</option>
        {choices.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
      </select>
    </label>
  );
  const number = (label, field) => (
    <label>{label}{' '}<input type="number" min="0" value={form[field]} onChange={set(field)} /></label>
  );
  return (
    <fieldset>
      <legend>Add a treatment, order or timing</legend>
      <label>Kind{' '}
        <select value={form.lens} onChange={(e) => setForm({ ...START, lens: e.target.value })}>
          {Object.entries(KINDS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </label>{' '}
      {select(form.lens === 'sequence' ? 'First' : 'Element', 'first')}{' '}
      {form.lens === 'sequence' && <>{select('Then', 'second')}{' '}{number('Within days (optional)', 'within')}</>}
      {form.lens === 'ageAtFirst' && <>{number('Youngest', 'min')}{' '}{number('Oldest', 'max')}</>}{' '}
      <button type="button" disabled={!feature} onClick={() => { onAdd(feature); setForm(START); }}>Add condition</button>
    </fieldset>
  );
}

const names = (found) => found.map(name).join(' + ');

export function Treatments({ result: { treatments: { given, order } } }) {
  return (
    <>
      <h3>What was given, group beside batch</h3>
      {given.length ? (
        <div className="scroll"><table>
          <thead><tr>
            <th>Treatment or procedure</th><th className="num">In group</th><th className="num">Group share</th>
            <th className="num">In batch</th><th className="num">Batch share</th>
          </tr></thead>
          <tbody>{given.map((t) => (
            <tr key={key(t)}>
              <td>{name(t)}<RowActions chip={{ lens: 'treatment', system: t.system, code: t.code, meaning: t.meaning }} /></td><td className="num">{t.patients}</td><td className="num">{percent(t.share)}</td>
              <td className="num">{t.batchPatients}</td><td className="num">{percent(t.batchShare)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>Nothing can be listed without giving away a count under 5.</p>}
      <h3>Order of medications</h3>
      {order?.paths.length ? (
        <div className="scroll"><table>
          <thead><tr><th>First recorded</th><th>Next new one</th><th className="num">Patients</th></tr></thead>
          <tbody>{order.paths.map((p) => (
            <tr key={JSON.stringify([p.first, p.next])}>
              <td>{names(p.first)}</td><td>{p.next ? names(p.next) : 'No other recorded'}</td>
              <td className="num">{p.patients}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No order can be shown without giving away a count under 5.</p>}
      <p className="quiet">A record of a treatment does not show it was taken. A difference is not a cause.</p>
    </>
  );
}
