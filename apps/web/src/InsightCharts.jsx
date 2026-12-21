import { useState } from 'react';
import { codeText, count } from './words.js';

// Charts on the Insights tab (plan section 14). One chart per element, unit and time kind (ND-5): nothing is
// merged or converted. Every chart of a series has the same scales, so patients can be compared by eye.
const SMALL = 24;
const titleOf = (s) => `${s.meaning ?? codeText(s)}, ${s.unit ?? 'no unit'}, ${s.timeKind ?? 'no kind of'} time`;
const idOf = (s) => JSON.stringify([s.system, s.code, s.unit, s.timeKind]);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

function rangeOf(numbers) {
  return numbers.reduce(([low, high], n) => [Math.min(low, n), Math.max(high, n)], [Infinity, -Infinity]);
}

// The scales of one series, over every patient on the page.
function scaled(series) {
  const times = series.points.flatMap((p) => (p.time ? [Date.parse(p.time)] : []));
  const values = series.points.flatMap((p) => (p.time && typeof p.value === 'number' ? [p.value] : []));
  return { ...series, times: rangeOf(times), values: rangeOf(values), dated: times.length > 0 };
}

// Values joined in time order. A record with no number is a dot: mid-line, or at the foot of a numeric chart.
function Plot({ series, patientId }) {
  const mine = series.points.filter((p) => p.patientId === patientId);
  const dated = mine.filter((p) => p.time).map((p) => ({ ...p, at: Date.parse(p.time) }))
    .sort((a, b) => a.at - b.at);
  const [first, last] = series.times;
  const [low, high] = series.values;
  const x = (at) => (last > first ? 8 + (284 * (at - first)) / (last - first) : 150);
  const y = (value) => {
    if (typeof value !== 'number') return series.numeric ? 74 : 40;
    return high > low ? 66 - (56 * (value - low)) / (high - low) : 38;
  };
  const line = dated.filter((p) => typeof p.value === 'number').map((p) => `${x(p.at)},${y(p.value)}`);
  const undated = mine.length - dated.length;
  const label = `${titleOf(series)}: ${patientId}, ${count(dated.length, 'data points')} with a date`;
  return (
    <>
      {dated.length > 0 && (
        <svg viewBox="0 0 300 80" width="100%" role="img" aria-label={label} fill="currentColor">
          <line x1="0" x2="300" y1="79" y2="79" stroke="currentColor" strokeOpacity="0.3" />
          {line.length > 1 && <polyline points={line.join(' ')} fill="none" stroke="currentColor" />}
          {dated.map((p, i) => (
            <circle key={i} cx={x(p.at)} cy={y(p.value)} r="3.5">
              <title>{`${p.time}${p.value === null ? '' : `: ${p.value}`}`}</title>
            </circle>
          ))}
        </svg>
      )}
      {!mine.length && <small className="quiet">No record. </small>}
      {undated > 0 && <small className="quiet">{count(undated, 'data points')} with no date, not drawn.</small>}
    </>
  );
}

const Scale = ({ series: { dated, times: [first, last], values: [low, high], unit } }) => (dated ? (
  <p className="quiet">
    Across: {day(first)} to {day(last)}.{low <= high && ` Up: ${low} to ${high} ${unit ?? '(no unit)'}.`}
  </p>
) : null);

export function InsightCharts({ patientIds, series }) {
  const [chosen, setChosen] = useState();
  const [shown, setShown] = useState(SMALL);
  if (!patientIds.length || !series.length) return null;
  const all = series.map(scaled);
  const one = patientIds.includes(chosen) ? chosen : patientIds[0];
  return (
    <>
      <h3>One patient</h3>
      <label>Patient id{' '}
        <select value={one} onChange={(e) => setChosen(e.target.value)}>
          {patientIds.map((id) => <option key={id}>{id}</option>)}
        </select>
      </label>
      {all.map((s) => (
        <div key={idOf(s)} className="one-chart">
          <h4>{titleOf(s)}</h4>
          <Scale series={s} />
          <Plot series={s} patientId={one} />
        </div>
      ))}
      <h3>Each patient</h3>
      <p className="quiet">The patients on this page. Each element has the same scales for every patient.</p>
      {all.map((s) => (
        <div key={idOf(s)}>
          <h4>{titleOf(s)}</h4>
          <Scale series={s} />
          <div className="small-charts">
            {patientIds.slice(0, shown).map((id) => (
              <figure key={id}>
                <figcaption><small>{id}</small></figcaption>
                <Plot series={s} patientId={id} />
              </figure>
            ))}
          </div>
        </div>
      ))}
      {patientIds.length > shown && (
        <p>
          Showing {shown} of {count(patientIds.length, 'patients')} on this page.{' '}
          <button type="button" onClick={() => setShown(shown + SMALL)}>Show more</button>
        </p>
      )}
    </>
  );
}

// Every page joined into one list, a series per element, unit and time kind.
export function joinPages(pages) {
  const found = new Map();
  for (const s of pages.flatMap((page) => page.series)) {
    const one = found.get(idOf(s)) ?? { ...s, numeric: false, points: [] };
    one.numeric ||= s.numeric;
    for (const point of s.points) one.points.push(point);
    found.set(idOf(s), one);
  }
  return [...found.values()];
}

const median = (numbers) => {
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

// One row per year with a record. A numeric series counts each patient once, by the median of that patient's
// values in the year, so a patient with many records does not outweigh the others.
export function yearly({ numeric, points }) {
  const usable = points.filter((p) => p.time && (!numeric || typeof p.value === 'number'));
  return [...Map.groupBy(usable, (p) => new Date(p.time).getUTCFullYear())]
    .sort(([a], [b]) => a - b)
    .map(([year, inYear]) => {
      const patients = [...Map.groupBy(inYear, (p) => p.patientId).values()];
      return { year, patients: patients.length,
        median: numeric ? median(patients.map((mine) => median(mine.map((p) => p.value)))) : null };
    });
}

// Each patient thinly and the median per year thickly, plotted at mid-year. A series with no numbers draws
// the patients with a record in each year instead.
function Combined({ series }) {
  const rows = yearly(series);
  const left = series.points.length - series.points
    .filter((p) => p.time && (!series.numeric || typeof p.value === 'number')).length;
  const note = left > 0 && (
    <p className="quiet">
      {count(left, 'data points')} with no date{series.numeric && ' or no number'}, not drawn.
    </p>
  );
  if (!rows.length) return note || null;
  const from = Date.UTC(rows[0].year, 0, 1);
  const to = Date.UTC(rows.at(-1).year + 1, 0, 1);
  const x = (at) => 8 + (584 * (at - from)) / (to - from);
  const [low, high] = series.values;
  const y = (value) => (high > low ? 180 - (168 * (value - low)) / (high - low) : 96);
  const middle = (year) => x(Date.UTC(year, 6, 1));
  const most = Math.max(...rows.map((r) => r.patients));
  const lines = series.numeric ? [...Map.groupBy(series.points
    .filter((p) => p.time && typeof p.value === 'number')
    .map((p) => ({ ...p, at: Date.parse(p.time) }))
    .sort((a, b) => a.at - b.at), (p) => p.patientId)] : [];
  return (
    <>
      <p className="quiet">
        Across: {rows[0].year} to {rows.at(-1).year}.
        {series.numeric ? ` Up: ${low} to ${high} ${series.unit ?? '(no unit)'}.` : ` Up: 0 to ${most} patients.`}
      </p>
      <svg viewBox="0 0 600 192" width="100%" role="img" fill="currentColor"
        aria-label={`All patients, ${titleOf(series)}`}>
        <line x1="0" x2="600" y1="191" y2="191" stroke="currentColor" strokeOpacity="0.3" />
        {!series.numeric && rows.map((r) => (
          <rect key={r.year} x={middle(r.year) - (200 / (rows.at(-1).year - rows[0].year + 1))}
            y={190 - (180 * r.patients) / most} width={400 / (rows.at(-1).year - rows[0].year + 1)}
            height={(180 * r.patients) / most} />
        ))}
        {lines.map(([id, mine]) => (mine.length > 1
          ? <polyline key={id} className="one" fill="none" stroke="currentColor" strokeOpacity="0.2"
            points={mine.map((p) => `${x(p.at)},${y(p.value)}`).join(' ')} />
          : <circle key={id} className="one" cx={x(mine[0].at)} cy={y(mine[0].value)} r="2" fillOpacity="0.3" />))}
        {series.numeric && (
          <g className="median">
            <polyline fill="none" stroke="var(--accent)" strokeWidth="4"
              points={rows.map((r) => `${middle(r.year)},${y(r.median)}`).join(' ')} />
            {rows.map((r) => <circle key={r.year} cx={middle(r.year)} cy={y(r.median)} r="5" fill="var(--accent)" />)}
          </g>
        )}
      </svg>
      <div className="scroll"><table>
        <thead><tr>
          <th>Year</th><th className="num">{series.numeric ? 'Patients behind the point' : 'Patients with a record'}</th>
          {series.numeric && <th className="num">Median</th>}
        </tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.year}>
            <td>{r.year}</td><td className="num">{r.patients}</td>
            {series.numeric && <td className="num">{Number(r.median.toPrecision(6))}</td>}
          </tr>
        ))}</tbody>
      </table></div>
      {note}
    </>
  );
}

export function CombinedCharts({ total, series }) {
  if (!series.length) return null;
  return (
    <>
      <h3>All patients together</h3>
      <p>All {count(total, 'patients')} who remain after the filter.</p>
      <p className="warn">Crude, not adjusted. Who has a record changes from year to year, so a change in the
        median is not a change in any one patient, and order is not cause.</p>
      {series.map(scaled).map((s) => (
        <div key={idOf(s)} className="one-chart">
          <h4>{titleOf(s)}</h4>
          <Combined series={s} />
        </div>
      ))}
    </>
  );
}
