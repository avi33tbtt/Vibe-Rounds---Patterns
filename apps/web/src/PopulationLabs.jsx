import { ElementName } from './element-links.jsx';
import { shown } from './PopulationPairs.jsx';

const TRENDS = ['rising', 'falling', 'steady', 'swinging', 'too few dated results'];
const flagged = (row, value = row.patients) => shown(row.small, value ?? 'hidden', 'hidden');
const share = (s) => flagged(s, s.patients === null ? null : `${s.patients} (${(s.share * 100).toFixed(1)}%)`);
const trend = (rows, name) => flagged(rows.find((r) => r.name === name) ?? { patients: 0 });

// Every numeric test, one row for each unit. Hidden counts stay hidden (ND-2).
export function LabSummaryView({ result }) {
  const { tests } = result;
  if (!tests.length) return <p>No numeric result is recorded for 5 or more patients.</p>;
  return (
    <>
      <div className="scroll"><table>
        <thead><tr>
          <th>Test and unit</th><th className="num">Patients</th><th className="num">With a flag or range</th>
          <th className="num">Ever above</th><th className="num">Ever below</th>
          {TRENDS.map((t) => <th key={t} className="num">{t}</th>)}
        </tr></thead>
        <tbody>{tests.map((t) => (
          <tr key={`${t.system}|${t.code}|${t.unit}`}>
            <td><ElementName element={t} /><br /><small>{t.unit ?? 'no unit'}</small></td>
            <td className="num">{flagged(t)}</td>
            <td className="num">{t.range ? shown(t.range.small, t.range.judged, 'hidden') : 'hidden or none'}</td>
            <td className="num">{t.range ? share(t.range.above) : ''}</td>
            <td className="num">{t.range ? share(t.range.below) : ''}</td>
            {TRENDS.map((name) => <td key={name} className="num">{trend(t.trends, name)}</td>)}
          </tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">
        Above and below come only from the file’s own flag or range, as a share of the patients who have one. Trend is
        over all of a patient’s dated results in that unit, at least 3; a change under 10% of their median is level. A
        demo rule, not clinically reviewed.
      </p>
    </>
  );
}
