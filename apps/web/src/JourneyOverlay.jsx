// Aligned lanes and lab charts for many patients (plan section 25). At most 6 are drawn at once.
export const MOST_LINES = 6;
const WIDTH = 600;
const HEIGHT = 140;
const COLOURS = ['#2e7d32', '#b26a00', '#1565c0', '#8e24aa', '#c62828', '#00838f'];

// One scale of days for everything drawn, so lanes and charts line up.
function scaleOf(prints) {
  const days = prints.flatMap((p) => [...p.items.map((i) => i.day),
    ...p.labs.flatMap((l) => l.series.flatMap((s) => s.points.map((pt) => pt.day)))]).filter((d) => d !== null);
  const from = Math.min(0, ...days);
  const span = Math.max(0, ...days) - from || 1;
  return { from, to: from + span, x: (day) => 8 + ((day - from) / span) * (WIDTH - 16) };
}

// One lane per feature; links are left to the matrix.
export function lanesOf(prints) {
  const lanes = new Map();
  prints.forEach((p, patient) => p.items.filter((i) => i.type !== 'link' && i.day !== null).forEach((i) => {
    if (!lanes.has(i.feature)) lanes.set(i.feature, { feature: i.feature, name: i.name, type: i.type, marks: [] });
    lanes.get(i.feature).marks.push({ patient, day: i.day });
  }));
  return [...lanes.values()];
}

// One chart for each test and unit; units are never converted.
export function chartsOf(prints) {
  const charts = new Map();
  prints.forEach((p, patient) => p.labs.forEach((lab) => lab.series.forEach((s) => {
    const key = `${lab.key}|${s.unit}`;
    const points = s.points.filter((pt) => pt.day !== null);
    if (!points.length) return;
    if (!charts.has(key)) charts.set(key, { key, name: lab.name, unit: s.unit, lines: [] });
    charts.get(key).lines.push({ patient, points });
  })));
  return [...charts.values()];
}

function Chart({ chart, prints, scale }) {
  const values = chart.lines.flatMap((l) => l.points.map((p) => p.value));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const y = (v) => HEIGHT - 8 - ((v - low) / (high - low || 1)) * (HEIGHT - 16);
  return (
    <figure className="trend">
      <figcaption><small>{chart.name}, {chart.unit}: {low} to {high}</small></figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${chart.name} in ${chart.unit} by day`}>
        {chart.lines.map((l) => (
          <g key={l.patient} stroke={COLOURS[l.patient]} fill={COLOURS[l.patient]}>
            <polyline style={{ stroke: COLOURS[l.patient] }} points={l.points.map((p) => `${scale.x(p.day)},${y(p.value)}`).join(' ')} />
            {l.points.map((p, i) => (
              <circle key={i} style={{ fill: COLOURS[l.patient] }} cx={scale.x(p.day)} cy={y(p.value)} r="3">
                <title>{prints[l.patient].patient}, day {p.day}: {p.value}</title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
    </figure>
  );
}

export default function Overlay({ aligned }) {
  const prints = aligned.slice(0, MOST_LINES);
  const scale = scaleOf(prints);
  return (
    <section>
      <h3>Aligned at day 0</h3>
      <p>{prints.map((p, i) => <span key={p.patient} style={{ color: COLOURS[i] }}>● {p.patient}{' '}</span>)}
        <small>Days {scale.from} to {scale.to}.</small></p>
      {aligned.length > MOST_LINES && <p className="quiet">The first {MOST_LINES} chosen patients are drawn.</p>}
      {lanesOf(prints).map((lane) => (
        <div className="lane" key={lane.feature}>
          <div>{lane.name} <small>{lane.type}</small></div>
          <svg viewBox={`0 0 ${WIDTH} ${prints.length * 8}`} preserveAspectRatio="none" role="img"
            aria-label={lane.marks.map((m) => `${prints[m.patient].patient} day ${m.day}`).join('; ')}>
            <line className="base" x1={scale.x(0)} x2={scale.x(0)} y1="0" y2={prints.length * 8} />
            {lane.marks.map((m) => (
              <rect key={m.patient} x={scale.x(m.day) - 3} y={m.patient * 8 + 1} width="6" height="6" style={{ fill: COLOURS[m.patient] }}>
                <title>{prints[m.patient].patient}, day {m.day}</title>
              </rect>
            ))}
          </svg>
        </div>
      ))}
      <h3>Lab overlay</h3>
      {chartsOf(prints).map((chart) => <Chart key={chart.key} chart={chart} prints={prints} scale={scale} />)}
      {!chartsOf(prints).length && <p className="quiet">No dated lab numbers to draw.</p>}
    </section>
  );
}
