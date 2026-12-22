import { createContext, useContext, useState } from 'react';
import { Count } from './Explore.jsx';
import SaveTemplate from './SaveTemplate.jsx';
import { codeText } from './words.js';

const SEXES = ['female', 'male', 'other', 'unknown'];
const REASONS = {
  notIncluded: 'Required element not recorded', excluded: 'Excluded element recorded, or possibly recorded',
  age: 'Outside the age range', ageUnknown: 'Age unknown', sex: 'Other sex', noneInDates: 'No record dated in the range',
};
const Request = createContext(null);

// The person's cohort and parameters, as a template writes them.
export function criteriaFrom(template, { ageMin, ageMax, sex, from, to, followUp }) {
  const base = template;
  const cohort = {
    include: base.cohort.include, exclude: base.cohort.exclude,
    ...((ageMin || ageMax) && { age: { ...(ageMin && { min: Number(ageMin) }), ...(ageMax && { max: Number(ageMax) }) } }),
    ...(sex.length && { sex }),
    ...((from || to) && { dates: { ...(from && { from }), ...(to && { to }) } }),
  };
  return { cohort, parameters: { ...base.parameters, minFollowUpDays: Number(followUp) } };
}

// The template to send: only the fields it defines, with the person's criteria.
export function requestOf(template, values, elements) {
  const { own: _, ...base } = template;
  const { picks } = values;
  const chosen = base.slots.map((s) => [s.name, elements.find((e) => `${e.system}|${e.code}` === picks[s.name])]);
  if (chosen.some(([, e]) => !e)) return null;
  return {
    template: { ...base, ...criteriaFrom(base, values) },
    elements: Object.fromEntries(chosen.map(([name, e]) => [name, { system: e.system, code: e.code }])),
  };
}

const share = (rows, name) => {
  const found = rows.find((r) => r.name === name);
  return found ? found.patients ?? 'hidden' : 0;
};

// Eligible patients, why others are left out, what is missing and how long they are followed. Hidden stays hidden.
export function FeasibilityView({ result }) {
  const { eligible, of, runnable, left, coverage, followUp } = result;
  if (!runnable) {
    return <p className="warn">This cohort cannot be analysed: it, or the rest of the batch, could be fewer than 5 patients.</p>;
  }
  return (
    <>
      <p>Eligible patients: {eligible} of {of} patients in the batch.</p>
      {left.length > 0 && (
        <div className="scroll"><table>
          <thead><tr><th>Left out because</th><th className="num">Patients</th></tr></thead>
          <tbody>{left.map((r) => <tr key={r.name}><td>{REASONS[r.name]}</td><td className="num">{r.patients ?? 'hidden'}</td></tr>)}</tbody>
        </table></div>
      )}
      <div className="scroll"><table>
        <thead><tr><th>Missing among the eligible</th><th className="num">Patients</th></tr></thead>
        <tbody>{coverage.map((g) => <tr key={g.name}><td>{g.name}</td><td className="num">{g.patients ?? 'hidden'}</td></tr>)}</tbody>
      </table></div>
      <p>Follow-up between first and last dated record: long enough {share(followUp, 'enough')}, too short{' '}
        {share(followUp, 'short')}, no dated record {share(followUp, 'unknown')}.</p>
    </>
  );
}

function ThenRun({ result }) {
  const { batch, request, Result } = useContext(Request);
  return (
    <>
      <FeasibilityView result={result} />
      {result.runnable && (
        <Count batch={batch} element={{}} extra={request} kind="research/run" label="Run the template" Result={Result} />
      )}
    </>
  );
}

const Stored = () => <p>The run is stored.</p>;

export default function ResearchSetup({ batch, template, elements, Result = Stored, onSaved }) {
  const choices = elements.filter((e) => e.code);
  const cohort = template.cohort;
  const [values, setValues] = useState({
    picks: {}, ageMin: cohort.age?.min ?? '', ageMax: cohort.age?.max ?? '', sex: cohort.sex ?? [],
    from: cohort.dates?.from ?? '', to: cohort.dates?.to ?? '', followUp: template.parameters.minFollowUpDays,
  });
  const set = (name) => (event) => setValues({ ...values, [name]: event.target.value });
  const request = requestOf(template, values, choices);
  const field = (name, label, type, more) => (
    <label>{label}{' '}<input type={type} value={values[name]} onChange={set(name)} {...more} /></label>
  );
  return (
    <>
      {template.slots.map((slot) => (
        <p key={slot.name}><label>{slot.label}{cohort.exclude.includes(slot.name) ? ' (excluded)' : ''}{' '}
          <select value={values.picks[slot.name] ?? ''}
            onChange={(e) => setValues({ ...values, picks: { ...values.picks, [slot.name]: e.target.value } })}>
            <option value="">Pick one</option>
            {choices.map((e) => (
              <option key={`${e.system}|${e.code}`} value={`${e.system}|${e.code}`}>{e.meaning ?? codeText(e)} ({codeText(e)})</option>
            ))}
          </select>
        </label></p>
      ))}
      <p>{field('ageMin', 'Age from', 'number', { min: 0, max: 130 })} {field('ageMax', 'to', 'number', { min: 0, max: 130 })}</p>
      <fieldset><legend>Sex (none ticked means all)</legend>{SEXES.map((s) => (
        <label key={s}><input type="checkbox" checked={values.sex.includes(s)} onChange={(e) => setValues({
          ...values, sex: e.target.checked ? [...values.sex, s] : values.sex.filter((x) => x !== s) })} /> {s}{' '}</label>
      ))}</fieldset>
      <p>{field('from', 'Records dated from', 'date')} {field('to', 'to', 'date')}</p>
      <p>{field('followUp', 'Follow-up needed (days)', 'number', { min: 0, max: 36500 })}</p>
      {request ? (
        <Request.Provider value={{ batch, request, Result }}>
          <Count key={JSON.stringify(request)} batch={batch} element={{}} extra={request} kind="research/feasibility"
            label="Check feasibility" Result={ThenRun} />
        </Request.Provider>
      ) : <p className="quiet">Pick an element for each slot to check feasibility.</p>}
      <SaveTemplate template={template} criteria={criteriaFrom(template, values)} onSaved={onSaved} />
    </>
  );
}
