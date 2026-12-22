import { useState } from 'react';
import { Load } from './Load.jsx';
import ResearchSetup from './ResearchSetup.jsx';
import { PastRuns, RunView } from './ResearchResult.jsx';

export const MISSIONS = [
  ['describe', 'Describe', 'What is in this population?'],
  ['characterize', 'Characterize', 'What does this condition or element look like?'],
  ['compare', 'Compare', 'How do groups differ?'],
  ['discover', 'Discover', 'What patterns, sequences and links are recorded?'],
  ['investigate', 'Investigate', 'Which patients and records support or contradict a pattern?'],
];

// The templates grouped by what they set out to do (row P16.5).
export function Library({ templates, onPick }) {
  if (!templates.length) return <p>No templates yet.</p>;
  return MISSIONS.filter(([key]) => templates.some((t) => t.mission === key)).map(([key, title, asks]) => (
    <section key={key}>
      <h2>{title}</h2>
      <p className="quiet">{asks}</p>
      <ul>{templates.filter((t) => t.mission === key).map((t) => (
        <li key={`${t.id}.${t.version}`}>
          <button type="button" onClick={() => onPick(t)}>{t.title}</button>{' '}
          {t.own ? `(yours, version ${t.version}) ` : ''}{t.question}
        </li>
      ))}</ul>
    </section>
  ));
}

export default function Research({ batch }) {
  const [picked, setPicked] = useState();
  const [saved, setSaved] = useState(0);
  return (
    <>
      <p className="quiet">Templates describe and explore these records. They give no clinical evidence.</p>
      <Load path={`/api/research/templates?saved=${saved}`}>{({ templates }) => <Library templates={templates} onPick={setPicked} />}</Load>
      {picked && (
        <section>
          <h2>{picked.title}</h2>
          <p>{picked.question}</p>
          <ul className="quiet">{picked.limits.map((l) => <li key={l}>{l}</li>)}</ul>
          <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => (
            <ResearchSetup key={`${picked.id}.${picked.version}`} batch={batch} template={picked} elements={elements} Result={RunView} onSaved={() => setSaved((n) => n + 1)} />
          )}</Load>
        </section>
      )}
      <h2>Stored runs on this batch</h2>
      <PastRuns batch={batch} />
    </>
  );
}
