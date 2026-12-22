import CountPatients from './CountPatients.jsx';
import { ElementLinks } from './element-links.jsx';
import { Count } from './Explore.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => (x === null ? 'Hidden' : `${Math.round(x * 100)}%`);
const shown = (n) => n ?? 'Hidden';

// head: column titles; the first column is text, the rest numbers. rows: [key, ...cells].
function Table({ head, rows }) {
  return (
    <div className="scroll"><table>
      <thead><tr>{head.map((h, i) => <th key={h} className={i ? 'num' : undefined}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(([id, first, ...cells]) => (
        <tr key={id}><td>{first}</td>{cells.map((c, i) => <td key={head[i + 1]} className="num">{c}</td>)}</tr>
      ))}</tbody>
    </table></div>
  );
}

function Split({ title, rows }) {
  return <Table head={[title, 'Patients']} rows={rows.map((r) => [r.name, r.name, shown(r.patients)])} />;
}

function Also({ title, label, rows, empty }) {
  return (
    <>
      <h3>{title}</h3>
      {rows.length ? (
        <Table head={[label, 'Patients', 'Share of these', 'Share of everyone']}
          rows={rows.map((e) => [key(e), name(e), e.patients, percent(e.share), percent(e.baseRate)])} />
      ) : <p>{empty}</p>}
    </>
  );
}

function Values({ values: { units, hiddenUnits, range } }) {
  if (!units.length && !hiddenUnits && !range) return null;
  return (
    <>
      <h3>Values</h3>
      {units.length > 0 && (
        <Table head={['Unit', 'Patients', '5th from lowest', 'Median', '5th from highest']}
          rows={units.map((u) => [u.unit ?? '', u.unit ?? 'No unit', shown(u.patients), u.low, u.median, u.high])} />
      )}
      {hiddenUnits > 0 && <p className="quiet">Units with fewer than 20 patients are not shown: {hiddenUnits}.</p>}
      <p className="quiet">Each patient gives their median in each unit. Units are not converted.</p>
      {range ? (
        <p>Of {range.judged} patients with a result the source flagged or gave a range for: any result above
          range {shown(range.above.patients)} ({percent(range.above.share)}), any result below range
          {' '}{shown(range.below.patients)} ({percent(range.below.share)}).</p>
      ) : <p className="quiet">Range shares are hidden, or the source gave no flag or range.</p>}
    </>
  );
}

export function DetailView({ result }) {
  const { element, patients } = result;
  if (patients === '<5') return <p>Fewer than 5 patients have {name(element)}, so nothing is shown.</p>;
  return (
    <>
      <p>Patients with {name(element)}: {patients}</p>
      <Split title="Age" rows={result.age} />
      <Split title="Sex" rows={result.sex} />
      <Also title="Goes with" label="Diagnosis or finding" rows={result.goesWith}
        empty="Nothing can be listed without giving away a count under 5." />
      <Also title="Treatments" label="Treatment or procedure" rows={result.treatments}
        empty="Nothing can be listed without giving away a count under 5." />
      <h3>Records per year</h3>
      <Split title="Year" rows={result.years} />
      <Values values={result.values} />
      <p className="quiet">
        Recorded at any time, not in any order, and not cause. An element that is not listed is not absent. Age is
        at each patient’s latest record.
      </p>
    </>
  );
}

// Pick one element and count it (rows P12.18a to c). Only the code is sent.
export default function ElementDetail({ batch, elements, filter, chosen, onChoose }) {
  const choices = elements.filter((e) => e.code);
  const element = choices.find((e) => key(e) === chosen);
  return (
    <>
      <h2 id="element-detail">Element detail</h2>
      <p><label>Element{' '}
        <select value={chosen} onChange={(e) => onChoose(e.target.value)}>
          <option value="">Pick one</option>
          {choices.map((e) => <option key={key(e)} value={key(e)}>{name(e)} ({codeText(e)})</option>)}
        </select>
      </label></p>
      {element && <ElementLinks batch={batch} element={element}
        similar={!['treatment', 'procedure', 'investigation'].includes(element.kind)} />}
      {element && <Count key={chosen} batch={batch} element={element} extra={{ filter }} kind="population/element" label="Show detail" Result={DetailView} />}
      {element && (
        <CountPatients key={`${chosen}|${JSON.stringify(filter)}`} batch={batch}
          ask={{ element: { system: element.system, code: element.code }, ...(filter && { filter }) }}
          label="List the patients who have it" />
      )}
    </>
  );
}
