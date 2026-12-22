import { Load } from './Load.jsx';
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
export function BatchViews({ batch, elements }) {
  const named = elements.filter((e) => e.identified);
  return (
    <>
      <h2>Elements by patients</h2>
      <Treemap elements={named} />
      <h2>Medication journey</h2>
      <Count batch={batch} element={{}} kind="medication-journey" label="Show medication journey" Result={JourneyView} />
      <h2>Repeat encounters</h2>
      <Count batch={batch} element={{}} kind="encounters" label="Show repeat encounters" Result={EncounterView} />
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
            <td>{e.meaning ?? <span className="warn">No name loaded</span>}<br /><small>{codeText(e)}</small></td>
            <td className="num">{e.patients}</td><td className="num">{e.dataPoints ?? 'Hidden'}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  ));
}

export default function Population({ batch }) {
  return (
    <>
      <h2>Overview</h2>
      <Count batch={batch} element={{}} kind="population/overview" label="Show overview" Result={OverviewView} />
      <h2>Data coverage</h2>
      <Count batch={batch} element={{}} kind="population/coverage" label="Show data coverage" Result={CoverageView} />
      <h2>Disease burden</h2>
      <Count batch={batch} element={{}} kind="population/burden" label="Show disease burden" Result={BurdenView} />
      <h2>Lab summary</h2>
      <Count batch={batch} element={{}} kind="population/labs" label="Show lab summary" Result={LabSummaryView} />
      <h2>Heatmaps</h2>
      <Count batch={batch} element={{}} kind="population/groups" label="Show heatmaps" Result={HeatmapsView} />
      <Load path={`/api/batches/${batch}/population/conditions-treatments`}>{({ conditions, treatments, observations }) => (
        <>
          <p className="quiet">Counts for groups of fewer than 5 patients are hidden.</p>
          <h2>Conditions</h2>
          <PopulationGroups groups={conditions} empty="No conditions recorded." />
          <h2>Treatments</h2>
          <PopulationGroups groups={treatments} empty="No medications or procedures recorded." />
          <h2>Labs and observations</h2>
          <PopulationGroups groups={observations} empty="No observations recorded." />
          <PopulationPairs batch={batch} />
        </>
      )}</Load>
    <Load path={`/api/batches/${batch}/elements`}>
      {({ elements }) => (
        <>
          <ElementDetail batch={batch} elements={elements} />
          <BatchViews batch={batch} elements={elements} />
        </>
      )}
    </Load>
    </>
  );
}
