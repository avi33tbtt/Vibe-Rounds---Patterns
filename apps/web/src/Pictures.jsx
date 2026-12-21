import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => (x === null ? 'Hidden' : `${Math.round(x * 100)}%`);
// Darker is a larger share. The number is always written too; a hidden cell has no colour.
const shade = (x) => (x === null ? undefined : { background: `rgba(59, 130, 246, ${(x * 0.45).toFixed(2)})` });

// The same figures as the table, as colour. Every link, sorted by code.
export function Heatmap({ result: { element, elements } }) {
  if (!elements.length) return null;
  return (
    <details>
      <summary>Heatmap</summary>
      <div className="scroll"><table>
        <thead><tr>
          <th>Also recorded</th><th className="num">With {name(element)}</th><th className="num">All patients</th>
        </tr></thead>
        <tbody>{elements.map((e) => (
          <tr key={key(e)}>
            <td>{name(e)}</td>
            <td className="num" style={shade(e.share)}>{percent(e.share)}</td>
            <td className="num" style={shade(e.baseRate)}>{percent(e.baseRate)}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </details>
  );
}
