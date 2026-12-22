import { ElementName, OpenElement } from './element-links.jsx';
import { useState } from 'react';
import { Load } from './Load.jsx';
import { FilterBar, FilteredTables } from './PopulationFilter.jsx';
import { codeText } from './words.js';
import PopulationPairs from './PopulationPairs.jsx';
import { Count } from './Explore.jsx';
import { OverviewView } from './PopulationOverview.jsx';
import { HeatmapsView } from './PopulationHeatmaps.jsx';
import { BurdenView } from './PopulationBurden.jsx';
import { LabSummaryView } from './PopulationLabs.jsx';
import { CoverageView } from './PopulationCoverage.jsx';
import ElementDetail from './ElementDetail.jsx';
import { Treemap } from './Treemap.jsx';
import { EncounterView, JourneyView } from './Journeys.jsx';

// Views over every patient in the batch, whatever element is being investigated (ND-40).
export function BatchViews({ batch, elements, filter }) {
  const named = elements.filter((e) => e.identified);
  return (
    <>
      <h2>Elements by patients</h2>
      {filter ? <p className="quiet">Shown for the whole batch only. Clear the filter to see it.</p>
        : <Treemap elements={named} />}
      <h2>Medication journey</h2>
      <Count batch={batch} element={{}} extra={{ filter }} kind="medication-journey" label="Show medication journey" Result={JourneyView} />
      <h2>Repeat encounters</h2>
      <Count batch={batch} element={{}} extra={{ filter }} kind="encounters" label="Show repeat encounters" Result={EncounterView} />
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
            <td className="num">{e.patients}</td><td className="num">{e.dataPoints ?? 'Hidden'}</td>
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
function Views({ batch, elements, filter }) {
  const [chosen, setChosen] = useState('');
  const open = (e) => {
    setChosen(`${e.system}|${e.code}`);
    document.getElementById('element-detail')?.scrollIntoView();
  };
  const tables = ({ conditions, treatments, observations }) => (
    <>
      <p className="quiet">Counts for groups of fewer than 5 patients are hidden.</p>
      <h2>Conditions</h2>
      <PopulationGroups groups={conditions} empty="No conditions recorded." />
      <h2>Treatments</h2>
      <PopulationGroups groups={treatments} empty="No medications or procedures recorded." />
      <h2>Labs and observations</h2>
      <PopulationGroups groups={observations} empty="No observations recorded." />
      <PopulationPairs batch={batch} filter={filter} />
    </>
  );
  return (
    <OpenElement.Provider value={open}>
      {COUNTS.map(([title, name, label, Result]) => (
        <section key={name}>
          <h2>{title}</h2>
          <Count batch={batch} element={{}} extra={{ filter }} kind={`population/${name}`} label={label} Result={Result} />
        </section>
      ))}
      {filter ? <FilteredTables batch={batch} filter={filter}>{tables}</FilteredTables>
        : <Load path={`/api/batches/${batch}/population/conditions-treatments`}>{tables}</Load>}
      <ElementDetail batch={batch} elements={elements} filter={filter} chosen={chosen} onChoose={setChosen} />
      <BatchViews batch={batch} elements={elements} filter={filter} />
    </OpenElement.Provider>
  );
}

export default function Population({ batch }) {
  const [filter, setFilter] = useState(null);
  return (
    <Load path={`/api/batches/${batch}/elements`}>
      {({ elements }) => (
        <>
          <FilterBar elements={elements.filter((e) => e.code)} filter={filter} onApply={setFilter} />
          <Views key={JSON.stringify([batch, filter])} batch={batch} elements={elements} filter={filter} />
        </>
      )}
    </Load>
  );
}
