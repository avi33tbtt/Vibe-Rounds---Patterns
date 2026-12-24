// Ways this link could come from how things were recorded (plan section 12). Counts only, no verdict.
const share = (c) => (!c ? 'hidden (small group)' : !c.of ? 'no patients'
  : `${c.n} of ${c.of} (${Math.round((100 * c.n) / c.of)}%)`);
// Only an asked-shown result has marked counts (ND-57): printed as hidden.
const cell = (c) => (!c?.small ? share(c)
  : <span className="revealed" data-masked="hidden (small group)">{share(c)}</span>);

export function ChecksView({ result: { both, undated, together, followUp, heavy } }) {
  const rows = [
    ['Patients with both elements', both],
    ['Of those, no day recorded for one or both', undated],
    ['Of those with days, recorded on the same day or in one encounter', together],
    ['Followed a year or more: with the second element', followUp.withSecond],
    ['Followed a year or more: without it', followUp.without],
    ['Heavy users among all patients', heavy.all],
    ['Heavy users among those with both', heavy.both],
    ['Have the second, among those with the first', heavy.shareAll],
    ['The same, heavy users left out', heavy.shareWithout],
  ];
  return (
    <>
      <p className="warn">Checks on recording, not a verdict: none of them proves or rules out a real link. Heavy
        users have more records than three quarters of patients.</p>
      <div className="scroll">
        <table>
          <tbody>{rows.map(([label, c]) => <tr key={label}><th scope="row">{label}</th><td>{cell(c)}</td></tr>)}</tbody>
        </table>
      </div>
    </>
  );
}
