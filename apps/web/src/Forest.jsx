// One line per stratum on a fixed -100 to +100 point axis. No pooled row (ND-38).
import { shown } from './PopulationPairs.jsx';

const NAMES = { all: 'All', sex: 'Sex', age: 'Age', records: 'Record density' };
const points = (x) => Math.round(100 * x);
const at = (x) => 150 + 150 * x;
// A marked row comes only from an asked-shown result (ND-57): it prints as hidden, and 1 to 4 are warned.
const num = (marked, value) => {
  if (!marked) return value;
  if (typeof value === 'number' && value > 0 && value < 5) return shown(true, value, 'Hidden');
  return <span className="revealed" data-masked="Hidden">{value}</span>;
};

export function ForestView({ result: { rows, open } }) {
  return (
    <>
      <p className="warn">Second element recorded at any time, not only after the first. Share with it among
        patients with the first, minus the share among those without, in percentage points. Not adjusted. Not cause.</p>
      <p className="quiet">Heaviest users have more records than three quarters of patients. Unusual means the
        difference in everyone is outside the group’s 95% interval (demo rule). Some groups stand out by chance.</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Group</th><th>With first</th><th>Without first</th><th>Difference (95%)</th>
            <th>Plot (line at no difference)</th></tr></thead>
          <tbody>
            {rows.map(({ dimension, name, result: r, unusual, small }) => (
              <tr key={`${dimension}|${name}`}>
                <td>{NAMES[dimension]}: {name}{unusual && <strong> (unusual)</strong>}</td>
                {!r ? <td colSpan="4">{open ? 'Fewer than 20 on a side, so no figure' : 'Hidden: a group is too small'}</td> : (
                  <>
                    <td>{num(small, r.withFirst.both)} of {num(small, r.withFirst.patients)}</td>
                    <td>{num(small, r.without.both)} of {num(small, r.without.patients)}</td>
                    <td>{num(small, `${points(r.difference)} (${points(r.low)} to ${points(r.high)})`)}</td>
                    <td>
                      {!small && <svg viewBox="0 0 300 16" width="200" height="16" aria-hidden="true" stroke="currentColor">
                        <line x1="150" x2="150" y1="0" y2="16" opacity="0.3" />
                        <line x1={at(r.low)} x2={at(r.high)} y1="8" y2="8" strokeWidth="2" />
                        <circle cx={at(r.difference)} cy="8" r="4" fill="currentColor" />
                      </svg>}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
