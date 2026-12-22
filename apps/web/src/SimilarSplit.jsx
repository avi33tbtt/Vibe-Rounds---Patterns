// Split the group and set the sides beside each other (row P13.16). The figures arrive masked (ND-2).
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${Math.round(x * 100)}%`;
const BY = { element: 'one element', flag: 'the latest flag of one lab', age: 'age band', sex: 'sex' };

// The value of the select, back as the split of a request, or null for none.
export function splitOfValue(value) {
  if (!value) return null;
  const [by, system, code] = JSON.parse(value);
  return { by, ...(system && { system, code }) };
}

export function SplitPicker({ elements, value, onChange }) {
  const coded = elements.filter((e) => e.code);
  const options = (by, list) => list.map((e) => (
    <option key={`${by}|${key(e)}`} value={JSON.stringify([by, e.system, e.code])}>{name(e)} ({codeText(e)})</option>
  ));
  return (
    <p>
      <label>Split the group by{' '}
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Nothing</option>
          <option value={JSON.stringify(['age'])}>Age band</option>
          <option value={JSON.stringify(['sex'])}>Sex</option>
          <optgroup label="Has a record of">{options('element', coded.filter((e) => e.kind !== 'investigation'))}</optgroup>
          <optgroup label="Latest flag of">{options('flag', coded.filter((e) => e.kind === 'investigation'))}</optgroup>
        </select>
      </label>
    </p>
  );
}

export function SplitView({ result: { split: { by, element, sides, rows } } }) {
  return (
    <>
      <h3>Split by {element ? `${BY[by]}: ${name(element)}` : BY[by]}</h3>
      {rows.length ? (
        <div className="scroll"><table>
          <thead><tr>
            <th>Also recorded</th>
            {sides.map((s) => <th key={s.name} className="num">{s.name} ({s.patients ?? 'hidden'})</th>)}
          </tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={key(r)}>
              <td>{name(r)} <small>({r.group})</small></td>
              {r.cells.map((c, i) => (
                <td key={sides[i].name} className="num">
                  {c.patients === null ? 'Hidden' : `${c.patients} (${percent(c.share)})`}
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No row can be shown without giving away a count under 5.</p>}
      <p className="quiet">Biggest difference between sides first. A difference is not a cause.</p>
    </>
  );
}
