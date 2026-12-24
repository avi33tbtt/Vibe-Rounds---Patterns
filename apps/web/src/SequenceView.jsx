// Frequent orders of codes: support bars, a flow diagram of two-step orders and a table (row P27.4).
// Draws only what the masked result holds.
import { useState } from 'react';
import { KINDS } from './method-job.jsx';

const percent = (x) => (x === null ? 'hidden' : `${Math.round(100 * x)}%`);
const name = (step) => step.name ?? step.code;
const title = (row) => row.steps.map(name).join(' → ');
const short = (text) => (text.length > 30 ? `${text.slice(0, 29)}…` : text);

function Bars({ rows }) {
  const most = rows[0].patients;
  return (
    <figure className="chart">
      <figcaption>Most common orders (patients)</figcaption>
      {rows.map((row) => (
        <div className="bar-row" key={title(row)}>
          <span>{title(row)}</span>
          <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
            <rect width={(100 * row.patients) / most} height="8" rx="1" />
          </svg>
          <strong>{row.patients}</strong>
        </div>
      ))}
    </figure>
  );
}

// First step on the left, the next on the right; a wider band means more patients.
function Flow({ rows }) {
  const pairs = rows.filter((r) => r.steps.length === 2).slice(0, 12);
  if (!pairs.length) return null;
  const column = (at) => [...new Set(pairs.map((r) => name(r.steps[at])))];
  const [from, to] = [column(0), column(1)];
  const height = 44 * Math.max(from.length, to.length);
  const y = (list, value) => ((list.indexOf(value) + 0.5) * height) / list.length;
  const most = pairs[0].patients;
  return (
    <figure className="chart">
      <figcaption>What follows what (two-step orders, widest is most common)</figcaption>
      <div className="scroll">
        <svg viewBox={`0 0 640 ${height}`} className="flow" role="img" aria-label="Flow from a first code to a later one">
          {pairs.map((r) => {
            const [a, b] = [y(from, name(r.steps[0])), y(to, name(r.steps[1]))];
            return (
              <path key={title(r)} className="band" d={`M200,${a} C320,${a} 320,${b} 440,${b}`}
                strokeWidth={2 + (20 * r.patients) / most}><title>{`${title(r)}: ${r.patients} patients`}</title></path>
            );
          })}
          {from.map((n) => <text key={n} x="192" y={y(from, n)} textAnchor="end"><title>{n}</title>{short(n)}</text>)}
          {to.map((n) => <text key={n} x="448" y={y(to, n)}><title>{n}</title>{short(n)}</text>)}
        </svg>
      </div>
    </figure>
  );
}

export function SequenceView({ result: { rows, used, leftOut, settings }, onDraft }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <p className="warn">Order in these records, not cause. Each code counts at its first day, and codes of the same
        day have no order. A code not recorded is not a code the patient lacks.</p>
      <p className="quiet">{KINDS[settings.timeKind]} dates. {used ?? 'Under 5'} patients used, {leftOut} left out with
        no such date. Orders of at least {settings.least} patients.</p>
      {!rows.length ? <p>No order reaches that many patients. Try a smaller number.</p> : (
        <>
          <Bars rows={rows.slice(0, 12)} />
          <Flow rows={rows} />
          <div className="scroll">
            <table>
              <caption>Share: of those with the earlier steps, how many went on. Base: how many of all patients have
                the last code at all. Reverse: two codes the other way round.</caption>
              <thead><tr><th>Order</th><th>Patients</th><th>Share</th><th>Base</th><th>Reverse</th><th /></tr></thead>
              <tbody>
                {rows.slice(0, all ? rows.length : 25).map((r) => (
                  <tr key={title(r)}>
                    <td>{title(r)}</td><td className="num">{r.patients}</td><td className="num">{percent(r.share)}</td>
                    <td className="num">{percent(r.baseRate)}</td><td className="num">{r.reverse ?? '-'}</td>
                    <td>{onDraft && <button type="button" onClick={() => onDraft(r.steps)}>Draft pattern</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!all && rows.length > 25 && <p><button type="button" onClick={() => setAll(true)}>Show all {rows.length}</button></p>}
        </>
      )}
    </>
  );
}
