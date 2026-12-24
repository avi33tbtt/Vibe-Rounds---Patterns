// Two aligned fingerprints side by side: shared, only in one, and where order or day differs.
const TYPES = { diagnosis: 'Diagnoses', treatment: 'Treatments', link: 'Links', lab: 'Important labs', decision: 'Key decisions' };
export const dayText = (day) => (day === null || day === undefined ? 'day unknown' : `day ${day}`);

// Rows: one per feature, with each side's item. Order: that of the shared features by day.
export function differencesOf([a, b]) {
  const right = new Map(b.items.map((i) => [i.feature, i]));
  const shared = a.items.filter((i) => right.has(i.feature)).map((i) => ({ a: i, b: right.get(i.feature) }));
  const orderBy = (side) => shared.filter((s) => s.a.day !== null && s.b.day !== null)
    .toSorted((x, y) => x[side].day - y[side].day || x.a.feature.localeCompare(y.a.feature)).map((s) => s.a.feature);
  const [first, second] = [orderBy('a'), orderBy('b')];
  const moved = new Set(first.filter((f, i) => second[i] !== f));
  const only = (from, other) => {
    const there = new Set(other.items.map((i) => i.feature));
    return from.items.filter((i) => !there.has(i.feature));
  };
  return { shared: shared.map((s) => ({ ...s, moved: moved.has(s.a.feature) })), onlyA: only(a, b), onlyB: only(b, a) };
}

export default function SideBySide({ pair }) {
  const [a, b] = pair;
  const { shared, onlyA, onlyB } = differencesOf(pair);
  const types = Object.entries(TYPES);
  const row = (key, type, name, left, right, note) => <tr key={key}><td>{type}</td><td>{name}</td><td>{left}</td><td>{right}</td><td>{note}</td></tr>;
  return (
    <section>
      <h3>{a.patient} and {b.patient}</h3>
      <div className="scroll"><table>
        <thead><tr><th>Kind</th><th>Feature</th><th>{a.patient}</th><th>{b.patient}</th><th>Difference</th></tr></thead>
        <tbody>
          {types.flatMap(([type, title]) => [
            ...shared.filter((s) => s.a.type === type).map((s) => row(s.a.feature, title, s.a.name, dayText(s.a.day), dayText(s.b.day),
              [s.moved && 'different order', s.a.day !== s.b.day && 'different day'].filter(Boolean).join(', '))),
            ...onlyA.filter((i) => i.type === type).map((i) => row(i.feature, title, i.name, dayText(i.day), '—', `only ${a.patient}`)),
            ...onlyB.filter((i) => i.type === type).map((i) => row(i.feature, title, i.name, '—', dayText(i.day), `only ${b.patient}`)),
          ])}
        </tbody>
      </table></div>
      {pair.map((p) => (
        <div key={p.patient}>
          <h4>{p.patient}: phases in order</h4>
          <ol>{p.phases.map((phase, i) => <li key={i}><small>{dayText(phase.day)}</small> {phase.text}</li>)}</ol>
        </div>
      ))}
    </section>
  );
}
