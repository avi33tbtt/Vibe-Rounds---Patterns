import { useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import PatternRuns from './PatternRuns.jsx';
import { codeText } from './words.js';

const label = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;
const side = (s) => `${s.system}|${s.code}`;

// The patterns come as one row per version; show each pattern once with its versions.
export function PatternList({ patterns, batch }) {
  if (!patterns.length) return <p>No patterns yet. Define one above.</p>;
  const groups = Map.groupBy(patterns, (p) => p.id);
  return [...groups].map(([id, versions]) => (
    <section key={id}>
      <h3>{versions[0].name}</h3>
      <div className="scroll"><table>
        <thead><tr>
          <th>Version</th><th>A</th><th>Then B</th><th className="num">B within (days)</th>
          <th className="num">Follow-up needed (days)</th><th>Fingerprint</th>
        </tr></thead>
        <tbody>{versions.map((v) => (
          <tr key={v.version}>
            <td>{v.version}</td><td>{codeText(v.definition.a)}</td><td>{codeText(v.definition.b)}</td>
            <td className="num">{v.definition.windowDays}</td><td className="num">{v.definition.minFollowUpDays}</td>
            <td><small>{v.hash.slice(0, 12)}</small></td>
          </tr>
        ))}</tbody>
      </table></div>
      {batch && <PatternRuns batch={batch} pattern={id} versions={versions.map((v) => v.version)} />}
    </section>
  ));
}

// A and B are chosen from the batch's elements, so a typo cannot make an empty pattern.
export function PatternForm({ elements, onSave, error }) {
  const choices = elements.filter((e) => e.code);
  const submit = (event) => {
    event.preventDefault();
    const form = Object.fromEntries(new window.FormData(event.target));
    const pick = (value) => { const [system, ...code] = value.split('|'); return { system, code: code.join('|') }; };
    onSave({
      name: form.name,
      definition: {
        a: pick(form.a), b: pick(form.b), windowDays: Number(form.windowDays), minFollowUpDays: Number(form.minFollowUpDays),
      },
    });
  };
  const options = choices.map((e) => <option key={side(e)} value={side(e)}>{label(e)}</option>);
  return (
    <form className="sign-in" onSubmit={submit}>
      <label>Name<input name="name" maxLength="120" required /></label>
      <label>A<select name="a" required>{options}</select></label>
      <label>Then B<select name="b" required>{options}</select></label>
      <label>B counts within (days after A)<input name="windowDays" type="number" min="1" max="36500" defaultValue="90" required /></label>
      <label>Follow-up needed to say "no B recorded" (days)
        <input name="minFollowUpDays" type="number" min="1" max="36500" defaultValue="90" required /></label>
      <button>Save pattern</button>
      {error && <p className="warn" role="alert">{error}</p>}
    </form>
  );
}

export default function Patterns({ batch }) {
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState('');
  const save = (body) => {
    setError('');
    call('/api/patterns', body).then(() => setSaved((n) => n + 1), (failure) => setError(failure.message));
  };
  return (
    <>
      <p className="quiet">
        A then B means B is recorded within the chosen days after A. It shows timing in these records, not a cause.
        Day counts are demo values, not clinically reviewed. A saved version is never edited.
      </p>
      <h2>Define a pattern</h2>
      <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => (
        <PatternForm elements={elements} onSave={save} error={error} />
      )}</Load>
      <h2>Your patterns</h2>
      <Load path={`/api/patterns?saved=${saved}`}>{({ patterns }) => <PatternList patterns={patterns} batch={batch} />}</Load>
    </>
  );
}
