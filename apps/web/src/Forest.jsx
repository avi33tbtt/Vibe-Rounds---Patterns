// One line per stratum on a fixed -100 to +100 point axis. No pooled row (ND-38).
const NAMES = { all: 'All', sex: 'Sex', age: 'Age', records: 'Record density' };
const points = (x) => Math.round(100 * x);
const at = (x) => 150 + 150 * x;

export function ForestView({ result: { rows } }) {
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
            {rows.map(({ dimension, name, result: r, unusual }) => (
              <tr key={`${dimension}|${name}`}>
                <td>{NAMES[dimension]}: {name}{unusual && <strong> (unusual)</strong>}</td>
                {!r ? <td colSpan="4">Hidden: a group is too small</td> : (
                  <>
                    <td>{r.withFirst.both} of {r.withFirst.patients}</td>
                    <td>{r.without.both} of {r.without.patients}</td>
                    <td>{points(r.difference)} ({points(r.low)} to {points(r.high)})</td>
                    <td>
                      <svg viewBox="0 0 300 16" width="200" height="16" aria-hidden="true" stroke="currentColor">
                        <line x1="150" x2="150" y1="0" y2="16" opacity="0.3" />
                        <line x1={at(r.low)} x2={at(r.high)} y1="8" y2="8" strokeWidth="2" />
                        <circle cx={at(r.difference)} cy="8" r="4" fill="currentColor" />
                      </svg>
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
