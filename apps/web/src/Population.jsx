import { ElementName, OpenElement } from './element-links.jsx';
import { useState } from 'react';
import { Load } from './Load.jsx';
import { FilterBar, FilteredTables } from './PopulationFilter.jsx';
import { codeText } from './words.js';
import PopulationPairs, { shown } from './PopulationPairs.jsx';
import { Count } from './Explore.jsx';
import { OverviewView } from './PopulationOverview.jsx';
import { HeatmapsView } from './PopulationHeatmaps.jsx';
import { BurdenView } from './PopulationBurden.jsx';
import { LabSummaryView } from './PopulationLabs.jsx';
import { CoverageView } from './PopulationCoverage.jsx';
import ElementDetail, { ShownCount } from './ElementDetail.jsx';
import { Treemap } from './Treemap.jsx';
import { EncounterView, JourneyView } from './Journeys.jsx';

// One count with small numbers shown on request (ND-57). Off again after a reload or a new filter.
function Switched({ batch, filter, path, name, Result }) {
  const [reveal, setReveal] = useState(false);
  const label = `Show ${name}`;
  return (
    <>
      <p><label><input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} /> Show hidden
        values in {name}</label></p>
      {reveal ? <>
        <p className="quiet">Small counts are shown in {name}, and each use is audited.</p>
        <ShownCount key={JSON.stringify(filter)} batch={batch} path={path} body={{ filter }}
          label={`${label} with hidden values`} Result={Result} />
      </> : <Count batch={batch} element={{}} extra={{ filter }} kind={path} label={label} Result={Result} />}
    </>
  );
}

// Views over every patient in the batch, whatever element is being investigated (ND-40).
export function BatchViews({ batch, elements, filter }) {
  const named = elements.filter((e) => e.identified);
  return (
    <>
      <h2>Elements by patients</h2>
      {filter ? <p className="quiet">Shown for the whole batch only. Clear the filter to see it.</p>
        : <Treemap elements={named} />}
      <h2>Medication journey</h2>
      <Switched batch={batch} filter={filter} path="medication-journey" name="medication journey" Result={JourneyView} />
      <h2>Repeat encounters</h2>
      <Switched batch={batch} filter={filter} path="encounters" name="repeat encounters" Result={EncounterView} />
    </>
  );
}

export function PopulationGroups({ groups, empty }) {
  if (!groups.length) return <p>{empty}</p>;
  return groups.map((group) => (
    <div key={group.class} className="scroll">
      <h3>{group.class}</h3>
      <table>
        <thead><tr>
          <th>Element</th><th className="num">Patients</th><th className="num">Data points</th>
        </tr></thead>
        <tbody>{group.elements.map((e) => (
          <tr key={`${e.system}|${e.code}`}>
            <td>{e.meaning ? <ElementName element={e} /> : <span className="warn">No name loaded</span>}<br /><small>{codeText(e)}</small></td>
            <td className="num">{shown(e.small, e.patients, '<5')}</td>
            <td className="num">{shown(e.small, e.dataPoints ?? 'Hidden', 'Hidden')}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  ));
}

const COUNTS = [
  ['Overview', 'overview', 'Show overview', OverviewView],
  ['Data coverage', 'coverage', 'Show data coverage', CoverageView],
  ['Disease burden', 'burden', 'Show disease burden', BurdenView],
  ['Lab summary', 'labs', 'Show lab summary', LabSummaryView],
  ['Heatmaps', 'groups', 'Show heatmaps', HeatmapsView],
];

// Everything below the filter. It is made again when the filter changes, so no earlier count stays on screen.
function Views({ batch, elements, filter, reveal, onReveal }) {
  const [chosen, setChosen] = useState('');
  const open = (e) => {
    setChosen(`${e.system}|${e.code}`);
    document.getElementById('element-detail')?.scrollIntoView();
  };
  const tables = ({ conditions, treatments, observations }) => (
    <>
      <p className="quiet">{reveal ? 'Small counts are shown on the three tables below, on treatment pairs, overview, data coverage, disease burden, lab summary, heatmaps and element detail, and each use is audited.'
        : 'Counts for groups of fewer than 5 patients are hidden.'}</p>
      <h2>Conditions</h2>
      <PopulationGroups groups={conditions} empty="No conditions recorded." />
      <h2>Treatments</h2>
      <PopulationGroups groups={treatments} empty="No medications or procedures recorded." />
      <h2>Labs and observations</h2>
      <PopulationGroups groups={observations} empty="No observations recorded." />
      <PopulationPairs batch={batch} filter={filter} reveal={reveal} />
    </>
  );
  return (
    <OpenElement.Provider value={open}>
      <p><label>
        <input type="checkbox" checked={reveal} onChange={(e) => onReveal(e.target.checked)} /> Show hidden values
      </label></p>
      {reveal && <p className="quiet">The views below element detail stay masked.</p>}
      {COUNTS.map(([title, name, label, Result]) => (
        <section key={name}>
          <h2>{title}</h2>
          {reveal && ['overview', 'coverage', 'burden', 'labs', 'groups'].includes(name)
            ? <ShownCount batch={batch} path={`population/${name}`} body={{ filter }} label={`${label} with hidden values`} Result={Result} />
            : <Count batch={batch} element={{}} extra={{ filter }} kind={`population/${name}`} label={label} Result={Result} />}
        </section>
      ))}
      {filter ? <FilteredTables key={String(reveal)} batch={batch} filter={filter} reveal={reveal}>{tables}</FilteredTables>
        : <Load path={`/api/batches/${batch}/population/conditions-treatments${reveal ? '?reveal=1' : ''}`}>{tables}</Load>}
      <ElementDetail batch={batch} elements={elements} filter={filter} reveal={reveal} chosen={chosen} onChoose={setChosen} />
      <BatchViews batch={batch} elements={elements} filter={filter} />
    </OpenElement.Provider>
  );
}

export default function Population({ batch }) {
  const [filter, setFilter] = useState(null);
  // Held by batch and in memory only, so it is off again for another batch or after a reload.
  const [shownFor, setShownFor] = useState(null);
  return (
    <Load path={`/api/batches/${batch}/elements`}>
      {({ elements }) => (
        <>
          <FilterBar elements={elements.filter((e) => e.code)} filter={filter} onApply={setFilter} />
          <Views key={JSON.stringify([batch, filter])} batch={batch} elements={elements} filter={filter}
            reveal={shownFor === batch} onReveal={(on) => setShownFor(on ? batch : null)} />
        </>
      )}
    </Load>
  );
}
