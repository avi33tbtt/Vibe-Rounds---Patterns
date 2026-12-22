// Lab chips and the Labs tab of a similar group (row P13.9). The figures arrive masked (ND-2).
import { useState } from 'react';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${Math.round(x * 100)}%`;
const PICKS = ['latest', 'first', 'highest', 'lowest'];
const FLAGS = { high: 'above range', low: 'below range', normal: 'in range' };
const TRENDS = ['rising', 'falling', 'steady', 'swinging'];
const CROSSINGS = { out: 'went out of range', back: 'came back into range' };
const KINDS = {
  labFlag: 'Above or below range', labValue: 'Value band', labCombination: 'Lab combination',
  labTrend: 'Trend', labCrossing: 'Crossing',
};
const unitText = (unit) => unit ?? 'no unit';

export function labText(f) {
  if (f.lens === 'labCombination') return `${f.labs.map(name).join(' and ')} ${FLAGS[f.is]} on one day`;
  if (f.lens === 'labTrend') return `${name(f)} ${f.is} (${unitText(f.unit)})`;
  if (f.lens === 'labCrossing') return `${name(f)} ${CROSSINGS[f.to]}`;
  if (f.lens === 'labFlag') return `${f.pick} ${name(f)} ${FLAGS[f.is]}`;
  const band = [f.min !== undefined && `from ${f.min}`, f.max !== undefined && `to ${f.max}`].filter(Boolean).join(' ');
  return `${f.pick} ${name(f)} ${band} (${unitText(f.unit)})`;
}

// The feature the form describes, or null while something is missing.
export function labFeature(labs, { lens, chosen, pick, is, min, max, unit, trend, to }) {
  const found = chosen.map((value) => labs.find((l) => key(l) === value)).filter(Boolean)
    .map(({ system, code, meaning }) => ({ system, code, meaning }));
  if (lens === 'labCombination') return found.length > 1 ? { lens, labs: found, is } : null;
  if (!found.length) return null;
  if (lens === 'labTrend') return { lens, ...found[0], unit: unit.trim() || null, is: trend };
  if (lens === 'labCrossing') return { lens, ...found[0], to };
  if (lens === 'labFlag') return { lens, ...found[0], pick, is };
  const ends = Object.fromEntries(Object.entries({ min, max }).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
  if (!Object.keys(ends).length || ends.min > ends.max) return null;
  return { lens, ...found[0], unit: unit.trim() || null, pick, ...ends };
}

const START = { lens: 'labFlag', chosen: [], pick: 'latest', is: 'high', min: '', max: '', unit: '', trend: 'rising', to: 'out' };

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
      {(form.lens === 'labFlag' || form.lens === 'labValue') && select('Result', 'pick', PICKS.map((p) => [p, p]))}{' '}
      {form.lens === 'labValue' && (
        <>
          <label>From{' '}<input type="number" step="any" value={form.min} onChange={set('min')} /></label>{' '}
          <label>To{' '}<input type="number" step="any" value={form.max} onChange={set('max')} /></label>{' '}
        </>
      )}
      {(form.lens === 'labValue' || form.lens === 'labTrend')
        && <label>Unit, as in the file{' '}<input value={form.unit} onChange={set('unit')} /></label>}{' '}
      {(form.lens === 'labFlag' || many) && select('Is', 'is', Object.entries(FLAGS))}
      {form.lens === 'labTrend' && select('Is', 'trend', TRENDS.map((t) => [t, t]))}
      {form.lens === 'labCrossing' && select('Which', 'to', Object.entries(CROSSINGS))}{' '}
      <button type="button" disabled={!feature} onClick={() => { onAdd(feature); setForm(START); }}>Add lab condition</button>
    </fieldset>
  );
}

const share = (s) => (s.patients === null ? 'Hidden' : `${s.patients} (${percent(s.share)})`);

// Each patient's line by year, faint, with the group's median on top.
function Lines({ chart: { unit, timeKind, medians, lines }, label }) {
  const points = [...lines.flat(), ...medians];
  const [years, values] = [0, 1].map((i) => points.map((p) => p[i]));
  const [from, to, low, high] = [Math.min(...years), Math.max(...years), Math.min(...values), Math.max(...values)];
  const path = (line) => line.map(([year, value]) =>
    `${((year - from) / (to - from || 1)) * 600},${100 - ((value - low) / (high - low || 1)) * 100}`).join(' ');
  return (
    <figure>
      <figcaption>By year, {timeKind} dates, {unitText(unit)}. Thick line: median. From {from} to {to},
        {' '}{low} to {high}.</figcaption>
      <svg viewBox="-3 -3 606 106" width="100%" role="img" aria-label={`${label} over time`} fill="none" stroke="currentColor">
        {lines.map((line, i) => <polyline key={i} points={path(line)} strokeOpacity="0.2" />)}
        <polyline points={path(medians)} strokeWidth="3" />
      </svg>
    </figure>
  );
}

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
      {lab.trends?.map((t) => (
        <p key={t.unit ?? ''}>Trend of {t.judged} patients with 3 or more dated results ({unitText(t.unit)}):{' '}
          {TRENDS.map((name) => `${name} ${t[name] ?? 'hidden'}`).join(', ')}.</p>
      ))}
      {lab.charts?.map((c) => <Lines key={`${c.unit}|${c.timeKind}`} chart={c} label={name(lab)} />)}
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
