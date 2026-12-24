// Medicines beside the diagnoses they may go with (plan section 24). Each link keeps its source (ND-61).
import { useState } from 'react';
import { Cited, nameOf, SECTION_TITLES } from './JourneyStory.jsx';

const keyOf = (e) => `${e.system}|${e.code}`;
const MODEL = 'suggested by a model';
const SOURCE_CLASS = { 'recorded in the file': 'recorded', 'by date': 'dated', [MODEL]: 'model' };
const ROW = 34;

// The medicines and diagnoses of a journey, and the links between them that are switched on.
export function connectionsOf(journey, withModel) {
  const byRef = new Map(journey.events.map((e) => [e.ref, e]));
  const side = (items) => [...new Map((items ?? []).map((x) => [keyOf(byRef.get(x.ref)), { ...x, event: byRef.get(x.ref) }])).entries()];
  const medicines = side(journey.sections.medicines?.medicines);
  const diagnoses = side(journey.sections.diagnoses?.diagnoses);
  const on = (journey.sections.links ?? []).filter((l) => (withModel || l.source !== MODEL)
    && medicines.some(([k]) => k === l.from) && diagnoses.some(([k]) => k === l.to));
  return { medicines, diagnoses, links: on };
}

export default function Connections({ journey, batch, patient }) {
  const [withModel, setWithModel] = useState(true);
  if (!journey.sections.medicines) return null;
  const { medicines, diagnoses, links } = connectionsOf(journey, withModel);
  const y = (list, key) => list.findIndex(([k]) => k === key) * ROW + ROW / 2;
  const short = (name) => (name.length > 38 ? `${name.slice(0, 37)}…` : name);
  const names = new Map([...medicines, ...diagnoses].map(([k, x]) => [k, nameOf(x.event)]));
  const height = Math.max(medicines.length, diagnoses.length, 1) * ROW;
  return (
    <section>
      <h3>{SECTION_TITLES.medicines} and diagnoses</h3>
      <p><label><input type="checkbox" checked={withModel} onChange={(e) => setWithModel(e.target.checked)} /> Show links
        suggested by a model (dashed)</label> <small>Solid: recorded in the file. Dotted: the medicine was first
        recorded within 90 days after the diagnosis. No line means cause, and no line does not mean unrelated.</small></p>
      <div className="scroll">
        <svg className="connections" viewBox={`0 0 700 ${height}`} width="700" role="img" aria-label="Medicine and diagnosis links; the table below holds the same">
          {links.map((l) => (
            <path key={`${l.from}${l.to}${l.source}`} className={SOURCE_CLASS[l.source]}
              d={`M270 ${y(medicines, l.from)} C350 ${y(medicines, l.from)} 350 ${y(diagnoses, l.to)} 430 ${y(diagnoses, l.to)}`} />
          ))}
          {medicines.map(([k]) => <text key={k} x="264" y={y(medicines, k) + 4} textAnchor="end">{short(names.get(k))}</text>)}
          {diagnoses.map(([k]) => <text key={k} x="436" y={y(diagnoses, k) + 4}>{short(names.get(k))}</text>)}
        </svg>
      </div>
      <div className="scroll"><table>
        <thead><tr><th>Medicine</th><th>Diagnosis</th><th>Where the link comes from</th></tr></thead>
        <tbody>
          {links.map((l) => <tr key={`${l.from}${l.to}${l.source}`}><td>{names.get(l.from)}</td><td>{names.get(l.to)}</td><td>{l.source}</td></tr>)}
          {medicines.filter(([k]) => !links.some((l) => l.from === k)).map(([k]) => (
            <tr key={k}><td>{names.get(k)}</td><td>none shown</td><td /></tr>
          ))}
        </tbody>
      </table></div>
      <ul>{medicines.map(([k, m]) => <li key={k}><strong>{names.get(k)}</strong> {m.text}
        <Cited refs={[m.ref]} journey={journey} batch={batch} patient={patient} /></li>)}</ul>
    </section>
  );
}
