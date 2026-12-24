import { ElementName } from './element-links.jsx';
import { shown } from './PopulationPairs.jsx';

const key = (e) => `${e.system}|${e.code}`;
// Darker is a larger share of the column or row. The number is always written; a hidden cell has no colour.
const shade = (share) => (share ? { background: `rgba(59, 130, 246, ${(share * 0.45).toFixed(2)})` } : undefined);

// columns: texts. rows: { key, label, cells: [{ text, share }] }.
function Grid({ title, note, corner, columns, rows }) {
  return (
    <>
      <h3>{title}</h3>
      {note && <p className="quiet">{note}</p>}
      <div className="scroll"><table>
        <thead><tr><th>{corner}</th>{columns.map((c) => <th key={c} className="num">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">{r.label}</th>
            {r.cells.map((cell, i) => <td key={columns[i]} className="num" style={shade(cell.share)}>{cell.text}</td>)}
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

// Elements down, age bands or sexes across. A share is of all patients in that column.
function ByGroup({ title, by, columns, rows }) {
  return (
    <Grid title={title} corner="Element" columns={columns[by].map((c) => c.name)}
      note={<>Patients, and their share of everyone in that column. Column sizes:{columns[by].map((c, i) => (
        <span key={c.name}>{i ? ',' : ''} {c.name} {shown(c.small, c.patients ?? 'hidden', 'hidden')}</span>
      ))}.</>}
      rows={rows.map((r) => ({
        key: `${r.kind}|${key(r)}`, label: <><ElementName element={r} /> ({r.kind})</>,
        cells: columns[by].map(({ name: column }) => {
          const cell = r[by].find((g) => g.name === column);
          if (!cell) return { text: 0 };
          if (cell.patients === null) return { text: 'Hidden' };
          if (!cell.patients) return { text: 0 };
          const text = `${cell.patients} (${Math.round(cell.share * 100)}%)`;
          // No shade on a small cell: it would still show on paper.
          return { text: shown(cell.small, text, 'Hidden'), share: cell.small ? undefined : cell.share };
        }),
      }))} />
  );
}

function Conditions({ conditions: { list, pairs, years } }) {
  if (!list.length) return <p>No condition is recorded for 5 or more patients.</p>;
  // A masked result never holds 1 to 4 here, so such a number was asked for (ND-57).
  const few = (n) => n > 0 && n < 5;
  const cell = (n, of) => (n === null ? { text: 'Hidden' }
    : { text: shown(few(n), n, 'Hidden'), share: few(n) ? undefined : n / of });
  return (
    <>
      <Grid title="Condition by condition" corner="Condition" columns={list.map((c, i) => `${i + 1}`)}
        note={`Patients with both, for the ${list.length} most common conditions. Columns are numbered as the rows.
          Colour is the share of the row’s patients.`}
        rows={list.map((c, i) => ({
          key: key(c), label: <>{i + 1}. <ElementName element={c} /> ({shown(c.small, c.patients, '<5')})</>, cells: pairs[i].map((n) => cell(n, c.patients)),
        }))} />
      {years.columns.length > 0 && (
        <Grid title="Condition by year" corner="Condition" columns={years.columns}
          note="Patients with a record of the condition in that year. A patient can be in several years."
          rows={list.map((c, i) => ({
            key: key(c), label: <ElementName element={c} />, cells: years.rows[i].map((n) => cell(n, c.patients)),
          }))} />
      )}
    </>
  );
}

// Conditions and findings by age and sex, and conditions by each other and by year (rows P12.17a to c).
export function HeatmapsView({ result: { columns, rows, conditions } }) {
  if (!conditions) return <p>Fewer than 5 patients, so nothing is shown.</p>;
  if (!rows.length) return <p>No condition or finding is recorded for 5 or more patients.</p>;
  return (
    <>
      <p className="quiet">
        Hidden means a count of fewer than 5 patients, or one that would give such a count away. Elements under 5
        patients are not listed. These are records, not causes, and a missing record is not a negative.
      </p>
      <ByGroup title="By age band" by="age" columns={columns} rows={rows} />
      <ByGroup title="By sex" by="sex" columns={columns} rows={rows} />
      <Conditions conditions={conditions} />
    </>
  );
}
