// The Journey tab (plan sections 23 to 26). Addresses look like #/<batch>/journey/<patient>/<part>.
import { PatientList } from './Patients.jsx';
import { Load } from './Load.jsx';
import JourneyGantt from './JourneyGantt.jsx';
import JourneyStory from './JourneyStory.jsx';
import JourneyChecks from './JourneyChecks.jsx';
import JourneyTracks from './JourneyTracks.jsx';
import JourneyCompare from './JourneyCompare.jsx';

export const PARTS = { gantt: ['Gantt', JourneyGantt], story: ['Journey', JourneyStory], checks: ['Checks', JourneyChecks], explore: ['Explore', JourneyTracks] };

export function PatientPick({ batch, patient, patients }) {
  return (
    <p><label>Patient{' '}
      <select value={patient ?? ''} onChange={(e) => { location.hash = `/${batch}/journey/${encodeURIComponent(e.target.value)}`; }}>
        <option value="" disabled>Choose a patient</option>
        {patient && !patients.some((p) => p.patientId === patient) && <option>{patient}</option>}
        {patients.map((p) => <option key={p.patientId}>{p.patientId}</option>)}
      </select>
    </label></p>
  );
}

export default function JourneyTab({ batch, parts }) {
  const patient = parts[0] ? decodeURIComponent(parts[0]) : undefined;
  const part = PARTS[parts[1]] ? parts[1] : 'gantt';
  const [, View] = PARTS[part];
  // An empty patient cannot be a real id, so it marks the comparison.
  if (parts[0] === '' && parts[1] === 'compare') {
    return <><p><a href={`#/${batch}/journey`}>Back to one patient</a></p><JourneyCompare batch={batch} /></>;
  }
  return (
    <>
      <Load path={`/api/batches/${batch}/patients`}>
        {({ patients }) => <PatientPick batch={batch} patient={patient} patients={patients} />}
      </Load>
      <p><a href={`#/${batch}/journey//compare`}>Compare saved journeys</a></p>
      {patient ? (
        <div key={patient}>
          <nav aria-label="Journey parts">
            {Object.entries(PARTS).map(([key, [label]]) => (
              <a key={key} href={`#/${batch}/journey/${encodeURIComponent(patient)}/${key}`}
                aria-current={part === key ? 'page' : undefined}>{label}{' '}</a>
            ))}
          </nav>
          <View key={part} batch={batch} patient={patient} />
        </div>
      ) : <PatientList batch={batch} to="journey" />}
    </>
  );
}
