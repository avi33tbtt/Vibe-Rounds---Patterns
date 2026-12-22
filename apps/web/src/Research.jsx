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

export const CATEGORIES = [
  ['outcomes', 'Outcomes research', 'What is recorded afterwards? No record is not recovery.'],
  ['comparison', 'Comparative cohort research', 'Two groups side by side, unadjusted. No treatment effect.'],
  ['pathway', 'Diagnostic and care pathway research', 'In what order are things recorded? Not why a decision was made.'],
  ['surveillance', 'Public health and surveillance research', 'Counts over time and by group. One batch is not a population.'],
];
const OTHER = 'none';

function Group({ title, asks, templates, onPick }) {
  return (
    <section>
      <h2>{title}</h2>
      <p className="quiet">{asks}</p>
      <ul>{templates.map((t) => (
        <li key={`${t.id}.${t.version}`}>
          <button type="button" onClick={() => onPick(t)}>{t.title}</button>{' '}
          {t.own ? `(yours, version ${t.version}) ` : ''}{t.question}
        </li>
      ))}</ul>
    </section>
  );
}

// Templates with a category are grouped by it (row P18.2); the rest by what they set out to do (row P16.5).
// only: a category, 'none' for those without one, or nothing for all.
export function Library({ templates, onPick, only = '' }) {
  if (!templates.length) return <p>No templates yet.</p>;
  const groups = [
    ...CATEGORIES.map(([key, title, asks]) => ({ key, title, asks, of: templates.filter((t) => t.category === key) })),
    ...MISSIONS.map(([key, title, asks]) => (
      { key: OTHER, title, asks, of: templates.filter((t) => !t.category && t.mission === key) })),
  ].filter((g) => g.of.length && (!only || g.key === only));
  if (!groups.length) return <p>No templates in this category yet.</p>;
  return groups.map((g) => <Group key={g.title} title={g.title} asks={g.asks} templates={g.of} onPick={onPick} />);
}

export default function Research({ batch }) {
  const [picked, setPicked] = useState();
  const [saved, setSaved] = useState(0);
  const [only, setOnly] = useState('');
  return (
    <>
      <p className="quiet">Templates describe and explore these records. They give no clinical evidence.</p>
      <p><label>Category{' '}
        <select value={only} onChange={(e) => setOnly(e.target.value)}>
          <option value="">All</option>
          {CATEGORIES.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          <option value={OTHER}>Without a category</option>
        </select></label></p>
      <Load path={`/api/research/templates?saved=${saved}`}>{({ templates }) => (
        <Library templates={templates} only={only} onPick={setPicked} />
      )}</Load>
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
