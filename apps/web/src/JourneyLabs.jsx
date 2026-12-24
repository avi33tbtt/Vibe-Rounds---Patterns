// Key decisions, and the trend of each important lab with the decision dates marked (plan section 24).
// Every value and date on the charts is drawn from the records, never from the model's text.
import { Load } from './Load.jsx';
import { Cited, nameOf, SECTION_TITLES } from './JourneyStory.jsx';

const WIDTH = 600;
const HEIGHT = 120;
const ms = (t) => Date.parse(t.slice(0, 10));

// Decisions in date order; the date is that of the first cited event. Undated ones come last.
export function decisionsOf(journey) {
  const dates = new Map(journey.events.map((e) => [e.ref, e.date]));
  return (journey.sections.decisions?.decisions ?? []).map((d) => ({ ...d, date: dates.get(d.refs[0]) ?? null }))
    .sort((a, b) => Number(!a.date) - Number(!b.date) || (a.date ?? '').localeCompare(b.date ?? ''))
    .map((d, i) => ({ ...d, n: i + 1 }));
}

// One chart per unit; units are never converted.
export function TrendCharts({ records, marks }) {
  const dated = records.filter((r) => Number.isFinite(r.value) && r.start);
  if (!dated.length) return <p className="quiet">No dated number values to draw.</p>;
  return [...Map.groupBy(dated, (r) => r.unit ?? 'no unit')].map(([unit, rows]) => {
    const points = rows.toSorted((a, b) => ms(a.start) - ms(b.start));
    const times = points.map((p) => ms(p.start));
    const values = points.map((p) => p.value);
    const [from, to, low, high] = [Math.min(...times), Math.max(...times), Math.min(...values), Math.max(...values)];
    const x = (t) => 8 + ((t - from) / (to - from || 1)) * (WIDTH - 16);
    const y = (v) => HEIGHT - 8 - ((v - low) / (high - low || 1)) * (HEIGHT - 16);
    return (
      <figure key={unit} className="trend">
        <figcaption><small>{unit}: {low} to {high}, {points[0].start.slice(0, 10)} to {points.at(-1).start.slice(0, 10)}</small></figcaption>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={points.map((p) => `${p.start.slice(0, 10)}: ${p.value}`).join('; ')}>
          {marks.filter((m) => m.date && ms(m.date) >= from && ms(m.date) <= to).map((m) => (
            <g key={m.n} className="mark"><line x1={x(ms(m.date))} x2={x(ms(m.date))} y1="0" y2={HEIGHT} />
              <text x={x(ms(m.date)) + 3} y="12">{m.n}</text></g>
          ))}
          <polyline points={points.map((p) => `${x(ms(p.start))},${y(p.value)}`).join(' ')} />
          {points.map((p, i) => <circle key={i} cx={x(ms(p.start))} cy={y(p.value)} r="3"><title>{p.start.slice(0, 10)}: {p.value}</title></circle>)}
        </svg>
      </figure>
    );
  });
}

export default function DecisionsAndLabs({ journey, batch, patient }) {
  const byRef = new Map(journey.events.map((e) => [e.ref, e]));
  const decisions = decisionsOf(journey);
  const where = { journey, batch, patient };
  const path = (e) => `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/records`
    + `?system=${encodeURIComponent(e.system)}&code=${encodeURIComponent(e.code)}`;
  return (
    <>
      {journey.sections.decisions && (
        <section>
          <h3>{SECTION_TITLES.decisions}</h3>
          <ol className="decisions">{decisions.map((d) => (
            <li key={d.n}><strong>{d.date ?? 'date unknown'}</strong> <span className="kind">{d.kind}</span> {d.text}
              <Cited refs={d.refs} {...where} /></li>
          ))}</ol>
        </section>
      )}
      {journey.sections.labs && (
        <section>
          <h3>{SECTION_TITLES.labs}</h3>
          <p className="quiet">Numbered lines on a chart are the key decisions above. Order is not cause.</p>
          {journey.sections.labs.labs.map((lab) => (
            <div key={lab.ref}>
              <h4>{nameOf(byRef.get(lab.ref))}</h4>
              <p>{lab.text}</p>
              <Load path={path(byRef.get(lab.ref))}>{({ records, total }) => (
                <>
                  <TrendCharts records={records} marks={decisions} />
                  {total > records.length && <p className="quiet">The chart holds {records.length} of {total} records.</p>}
                </>
              )}</Load>
              <Cited refs={[lab.ref]} {...where} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}
