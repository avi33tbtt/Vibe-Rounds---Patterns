import Guide from './Guide.jsx';
import { learnNames } from './words.js';
import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import JourneyTab from './JourneyTab.jsx';
import Agentic from './Agentic.jsx';
import AiSettings from './AiSettings.jsx';
import Data from './Data.jsx';
import { DeleteBatches } from './DeleteBatch.jsx';
import Home from './Home.jsx';
import Users from './Users.jsx';
import Population from './Population.jsx';
import { Similar } from './Similar.jsx';
import SimilarGroup from './SimilarGroup.jsx';
import { PatientList, PatientSummary } from './Patients.jsx';
import ConditionsTreatments from './ConditionsTreatments.jsx';
import Dictionary from './Dictionary.jsx';
import Events from './Events.jsx';
import Explore from './Explore.jsx';
import Mining from './Mining.jsx';
import { OddRecords } from './OddRecords.jsx';
import { RuleRanking } from './RuleRanking.jsx';
import Labs from './Labs.jsx';
import Pairs from './Pairs.jsx';
import Patterns from './Patterns.jsx';
import Quality from './Quality.jsx';
import Registry from './Registry.jsx';
import Research from './Research.jsx';
import Timeline from './Timeline.jsx';
import AiSummary from './AiSummary.jsx';
import Trajectory from './Trajectory.jsx';

function SignIn({ onDone }) {
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    const { username, password } = Object.fromEntries(new window.FormData(event.target));
    try {
      await call('/api/sign-in', { username, password });
      onDone();
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <main className="login card">
      <h1>VibeRounds Patterns</h1>
      <p className="quiet">Find, test and review clinical event patterns. Synthetic data only.</p>
      <form className="sign-in" onSubmit={submit}>
        <label>User name<input name="username" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button>Sign in</button>
        {error && <p className="warn" role="alert">{error}</p>}
      </form>
    </main>
  );
}

// Addresses look like #/<batch>/<view>/<patient>.
function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const changed = () => setHash(location.hash);
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  const [, batch, view = 'home', patient, tab = 'summary'] = hash.split('/');
  return { batch, view, tab, parts: hash.split('/').slice(3), patient: view === 'patients' && patient ? decodeURIComponent(patient) : undefined };
}

const TABS = {
  summary: ['Conditions and treatments', ConditionsTreatments],
  events: ['Events', Events],
  labs: ['Labs', Labs],
  pairs: ['Treatment pairs', Pairs],
  timeline: ['Timeline', Timeline],
  trajectory: ['Trajectory', Trajectory],
  similar: ['Similar', Similar],
  narrative: ['AI summary', AiSummary],
};

function Page({ batch, route }) {
  if (route.view === 'journey') return <><h1>Journey</h1><JourneyTab batch={batch} parts={route.parts} /></>;
  if (route.view === 'ask') return <><h1>Ask a question</h1><Guide batch={batch} pattern={route.parts[0]} /></>;
  if (route.view === 'explore') return <><h1>Explore</h1><Explore batch={batch} parts={route.parts} /><RuleRanking batch={batch} /></>;
  if (route.view === 'mining') return <><h1>Mining</h1><Mining batch={batch} /></>;
  if (route.view === 'agentic') return <><h1>Agentic</h1><Agentic batch={batch} /></>;
  if (route.view === 'research') return <><h1>Research</h1><Research batch={batch} /></>;
  if (route.view === 'quality') return <><h1>Data quality</h1><Quality batch={batch} /><OddRecords key={batch} batch={batch} /></>;
  if (route.view === 'patterns') return <><h1>Patterns</h1><Patterns batch={batch} /></>;
  if (route.view === 'population') return <><h1>Population</h1><Population batch={batch} /></>;
  if (route.view !== 'patients') return <><h1>Element dictionary</h1><Dictionary batch={batch} /></>;
  if (!route.patient) {
    return (
      <>
        <h1>Patients</h1>
        <Load path={`/api/batches/${batch}/elements`}>
          {({ elements }) => <SimilarGroup batch={batch} elements={elements} />}
        </Load>
        <PatientList batch={batch} />
      </>
    );
  }
  const [, View] = TABS[route.tab] ?? TABS.summary;
  return (
    <div key={route.patient}>
      <h1>Patient {route.patient}</h1>
      <PatientSummary batch={batch} patient={route.patient} />
      <nav aria-label="Patient views">
        {Object.entries(TABS).map(([tab, [label]]) => (
          <a key={tab} href={`#/${batch}/patients/${encodeURIComponent(route.patient)}/${tab}`}
            aria-current={route.tab === tab ? 'page' : undefined}>{label}{' '}</a>
        ))}
      </nav>
      <View key={route.tab} batch={batch} patient={route.patient} />
    </div>
  );
}

const TITLES = {
  home: 'Home', ask: 'Ask a question', research: 'Research', agentic: 'Agentic', data: 'Data', elements: 'Elements', patients: 'Patients', journey: 'Journey', population: 'Population',
  explore: 'Explore', mining: 'Mining', quality: 'Data quality', patterns: 'Patterns', registry: 'Registry', ai: 'AI settings', users: 'Users',
};
const ADMIN = ['ai', 'users'];
const NEEDS_BATCH = ['ask', 'research', 'agentic', 'elements', 'patients', 'journey', 'population', 'explore', 'mining', 'quality', 'patterns'];

function Views({ batches, admin, reload }) {
  const route = useRoute();
  const view = TITLES[route.view] ? route.view : 'home';
  const batch = batches.find((b) => String(b.id) === route.batch) ?? batches[0];
  const id = batch?.id ?? 0;
  const imported = (next) => { location.hash = `/${next}/elements`; reload(); };

  let page;
  if (view === 'home') page = <Home batch={batch?.id} batches={batches.length} admin={admin} />;
  else if (view === 'data') page = <><h1>Data</h1><Data onDone={imported} />{admin && <DeleteBatches batches={batches} onDeleted={reload} />}</>;
  else if (view === 'registry') page = <><h1>Registry</h1><Registry /></>;
  else if (view === 'ai') page = <><h1>AI settings</h1><AiSettings /></>;
  else if (view === 'users') page = <><h1>Users</h1><Users /></>;
  else if (!batch) {
    page = (
      <section className="card"><h2>No data yet</h2><p>Load data to use this tab.</p>
        <a className="button" href="#/0/data">Load data</a></section>
    );
  } else {
    page = <Page key={batch.id} batch={batch.id} route={route} />;
  }

  return (
    <>
      <nav className="tabs" aria-label="Sections">
        {Object.entries(TITLES).filter(([key]) => admin || !ADMIN.includes(key)).map(([key, title]) => (
          <a key={key} href={`#/${id}/${key}`} aria-current={view === key ? 'page' : undefined}>{title}</a>
        ))}
      </nav>
      <main>
        {batch && NEEDS_BATCH.includes(view) && (
          <p className="noprint"><label>Batch{' '}
            <select value={batch.id} onChange={(e) => { location.hash = `/${e.target.value}/${view}`; }}>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label></p>
        )}
        {page}
      </main>
    </>
  );
}

export default function App() {
  const [me, setMe] = useState();
  const [loads, setLoads] = useState(0);
  const check = () => call('/api/me').then(setMe, () => setMe(null));
  useEffect(() => { check(); }, []);
  if (me === undefined) return null;
  if (!me) return <SignIn onDone={check} />;
  const signOut = () => call('/api/sign-out', {}).then(() => setMe(null));
  return (
    <>
      <header className="brand">
        <h1><a href="#/">VibeRounds Patterns</a></h1>
        <span>Synthetic data only. Not for clinical use.</span>
        <span className="who">{me.user} ({me.role})</span>
        <button type="button" onClick={signOut}>Sign out</button>
      </header>
      <Load path={`/api/batches?loads=${loads}`}>{({ batches }) => (
        <Load path={`/api/names?loads=${loads}`}>{({ names }) => {
          learnNames(names);
          return <Views batches={batches} admin={me.role === 'admin'} reload={() => setLoads((n) => n + 1)} />;
        }}</Load>
      )}</Load>
    </>
  );
}
