// Age and sex: the chip form, and the group beside the batch (row P13.12). The figures arrive masked (ND-2).
import { useState } from 'react';

const SEXES = ['female', 'male', 'other'];
const BANDS = ['under 40', '40 to 64', '65 and over'];
const percent = (x) => `${Math.round(x * 100)}%`;

export const ageSexText = ({ sex, band }) => [sex && `sex ${sex}`, band && `age ${band}`].filter(Boolean).join(', ');

export function AgeSexPicker({ onAdd }) {
  const [sex, setSex] = useState('');
  const [band, setBand] = useState('');
  const select = (label, value, set, options) => (
    <label>{label}{' '}
      <select value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Any</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
  return (
    <p>
      {select('Sex', sex, setSex, SEXES)}{' '}{select('Age', band, setBand, BANDS)}{' '}
      <button type="button" disabled={!sex && !band}
        onClick={() => { onAdd({ lens: 'ageSex', ...(sex && { sex }), ...(band && { band }) }); setSex(''); setBand(''); }}>
        Add age or sex
      </button>
    </p>
  );
}

const count = (n) => n ?? 'Hidden';
const share = (x) => (x === null ? 'Hidden' : percent(x));

function Split({ title, rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>{title}</th><th className="num">In group</th><th className="num">Group share</th>
        <th className="num">In batch</th><th className="num">Batch share</th>
      </tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.name}>
          <td>{r.name}</td><td className="num">{count(r.patients)}</td><td className="num">{share(r.share)}</td>
          <td className="num">{count(r.batchPatients)}</td><td className="num">{share(r.batchShare)}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export function AgeSex({ result: { demographics } }) {
  return (
    <>
      <h3>Group beside batch</h3>
      <Split title="Age" rows={demographics.age} />
      <Split title="Sex" rows={demographics.sex} />
      <p className="quiet">Age is at each patient’s latest record dated to the day. “Unknown” is never guessed.</p>
    </>
  );
}
