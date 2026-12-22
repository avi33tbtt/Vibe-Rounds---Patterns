import { useState } from 'react';
import { call } from './api.js';

// The copy to save: a new name, question and steps. Saving under the same name makes the next version.
export function copyOf(template, cohortAndParameters, { title, question, keep }) {
  const { own: _, ...base } = template;
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return { ...base, ...cohortAndParameters, id, title, question, steps: base.steps.filter((_step, i) => keep[i]) };
}

export default function SaveTemplate({ template, criteria, onSaved }) {
  const [title, setTitle] = useState(template.own ? template.title : `My ${template.title.toLowerCase()}`);
  const [question, setQuestion] = useState(template.question);
  const [keep, setKeep] = useState(template.steps.map(() => true));
  const [note, setNote] = useState('');
  const save = () => {
    setNote('');
    call('/api/research/templates', { template: copyOf(template, criteria, { title, question, keep }) })
      .then((r) => { setNote(`Saved as version ${r.version}.`); onSaved(); }, (error) => setNote(`${error.message}.`));
  };
  return (
    <details>
      <summary>Copy, change and save as your own</summary>
      <p><label>Name{' '}<input value={title} maxLength="120" onChange={(e) => setTitle(e.target.value)} /></label></p>
      <p><label>Question{' '}<input value={question} maxLength="300" size="50" onChange={(e) => setQuestion(e.target.value)} /></label></p>
      <fieldset><legend>Steps to keep</legend>{template.steps.map((step, i) => (
        <label key={i}><input type="checkbox" checked={keep[i]}
          onChange={(e) => setKeep(keep.map((k, j) => (j === i ? e.target.checked : k)))} /> {step.op === 'template' ? `${step.id} v${step.version}` : step.op}{' '}</label>
      ))}</fieldset>
      <p className="quiet">The criteria set above are saved too. Element choices are made each time it is used.</p>
      <p><button type="button" disabled={!title.trim() || !keep.some(Boolean)} onClick={save}>Save</button></p>
      {note && <p role="status">{note}</p>}
    </details>
  );
}
