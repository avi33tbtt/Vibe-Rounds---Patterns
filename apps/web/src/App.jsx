import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import AiSettings from './AiSettings.jsx';
import Population from './Population.jsx';
import { PatientList, PatientSummary } from './Patients.jsx';
import ConditionsTreatments from './ConditionsTreatments.jsx';
import Dictionary from './Dictionary.jsx';
import Events from './Events.jsx';
import Labs from './Labs.jsx';
import Pairs from './Pairs.jsx';
import Patterns from './Patterns.jsx';
import Registry from './Registry.jsx';
import Timeline from './Timeline.jsx';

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
    <main>
      <h1>Sign in</h1>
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
  const [, batch, view = 'elements', patient, tab = 'summary'] = hash.split('/');
  return { batch, view, tab, patient: patient && decodeURIComponent(patient) };
}

const TABS = {
  summary: ['Conditions and treatments', ConditionsTreatments],
  events: ['Events', Events],
  labs: ['Labs', Labs],
  pairs: ['Treatment pairs', Pairs],
  timeline: ['Timeline', Timeline],
};

function Page({ batch, route }) {
  if (route.view === 'patterns') return <><h1>Patterns</h1><Patterns batch={batch} /></>;
  if (route.view === 'population') return <><h1>Population</h1><Population batch={batch} /></>;
  if (route.view !== 'patients') return <><h1>Element dictionary</h1><Dictionary batch={batch} /></>;
  if (!route.patient) return <><h1>Patients</h1><PatientList batch={batch} /></>;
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

function Views({ batches }) {
  const route = useRoute();
  // The registry is not tied to a batch: a reviewer may have imported none.
  if (route.view === 'registry') return <><h1>Registry</h1><Registry /></>;
  if (route.view === 'ai') return <><h1>AI settings</h1><AiSettings /></>;
  if (!batches.length) return <p>No batches yet. Import one with POST /api/batches, then reload this page.</p>;
  const batch = batches.find((b) => String(b.id) === route.batch) ?? batches[0];
  return (
    <>
      <p><label>Batch{' '}
        <select value={batch.id} onChange={(e) => { location.hash = `/${e.target.value}/${route.view}`; }}>
          {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label></p>
      <nav>
        <a href={`#/${batch.id}/elements`} aria-current={route.view === 'elements' ? 'page' : undefined}>Elements</a>{' '}
        <a href={`#/${batch.id}/patients`} aria-current={route.view === 'patients' ? 'page' : undefined}>Patients</a>{' '}
        <a href={`#/${batch.id}/population`} aria-current={route.view === 'population' ? 'page' : undefined}>Population</a>{' '}
        <a href={`#/${batch.id}/patterns`} aria-current={route.view === 'patterns' ? 'page' : undefined}>Patterns</a>
      </nav>
      <Page key={batch.id} batch={batch.id} route={route} />
    </>
  );
}

export default function App() {
  const [user, setUser] = useState();
  const [role, setRole] = useState();
  const check = () => call('/api/me').then((me) => { setRole(me.role); setUser(me.user); }, () => setUser(null));
  useEffect(() => { check(); }, []);
  if (user === undefined) return null;
  if (!user) return <SignIn onDone={check} />;
  const signOut = () => call('/api/sign-out', {}).then(() => setUser(null));
  return (
    <>
      <header>
        <strong>VibeRounds Patterns</strong>
        <a href="#/0/registry">Registry</a>
        <a href="#/">Batches</a>
        {role === 'admin' && <a href="#/0/ai">AI settings</a>}
        <span className="quiet">Synthetic data only. Not for clinical use.</span>
        <button type="button" onClick={signOut}>Sign out</button>
      </header>
      <main><Load path="/api/batches">{({ batches }) => <Views batches={batches} />}</Load></main>
    </>
  );
}
