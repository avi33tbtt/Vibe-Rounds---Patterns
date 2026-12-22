// The surveillance step of a research run (row P18.10): one element by year, and the change between years.
import { codeText } from './words.js';

const percent = (v) => `${Math.round(v * 100)}%`;
const points = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)} points`;

function Groups({ title, rows }) {
  if (!rows?.length) return <p className="quiet">Not shown by {title.toLowerCase()}: a count could give away 1 to 4 patients.</p>;
  const names = Object.keys(rows[0]).filter((k) => k !== 'year');
  return (
    <div className="scroll"><table>
      <thead><tr><th>{title}</th>{names.map((n) => <th key={n} className="num">{n}</th>)}</tr></thead>
      <tbody>{rows.map((row) => (
        <tr key={row.year}><td>{row.year}</td>{names.map((n) => <td key={n} className="num">{row[n]}</td>)}</tr>
      ))}</tbody>
    </table></div>
  );
}

export function TrendView({ result }) {
  const { element, dateKinds, periods, leftOut, bySex, byAge, limits } = result;
  return (
    <>
      <p>{element.meaning ?? 'No name loaded'} ({codeText(element)}). Date kinds used: {dateKinds.join(', ') || 'none'}.</p>
      <div className="scroll"><table>
        <thead><tr><th>Year</th><th className="num">Patients with any record</th><th className="num">With the element</th>
          <th className="num">Share</th><th className="num">Change from the year before</th></tr></thead>
        <tbody>{periods.map((p) => (
          <tr key={p.year}><td>{p.year}</td><td className="num">{p.recorded}</td><td className="num">{p.patients ?? 'hidden'}</td>
            <td className="num">{p.share === null ? 'hidden' : percent(p.share)}</td>
            <td className="num">{p.change === null ? 'not given' : points(p.change)}</td></tr>
        ))}</tbody>
      </table></div>
      {leftOut > 0 && <p className="quiet">Years with fewer than 5 patients recorded are not listed: {leftOut}.</p>}
      <Groups title="Sex" rows={bySex} />
      <Groups title="Age" rows={byAge} />
      <ul className="quiet">{limits.map((l) => <li key={l}>{l}</li>)}</ul>
    </>
  );
}
