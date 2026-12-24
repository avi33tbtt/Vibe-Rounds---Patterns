// Research only: how well a later record can be told from earlier ones (row P31.4b, ND-65). No patient scores.
import { useState } from 'react';
import { KINDS, MethodRun } from './method-job.jsx';

const percent = (x) => `${Math.round(100 * x)}%`;

// A square plot from 0 to 1 both ways, with the line of chance or of perfect calibration.
function Plot({ title, across, up, points }) {
  const at = ({ x, y }) => `${40 + 200 * x},${210 - 200 * y}`;
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox="0 0 260 250" width="100%" style={{ maxWidth: '22rem' }} role="img"
        aria-label={`${title}. The table below holds the numbers.`} fill="currentColor">
        <path d="M40 10V210H240" fill="none" stroke="currentColor" />
        <path d="M40 210L240 10" fill="none" stroke="currentColor" strokeDasharray="4 4" opacity="0.4" />
        <polyline points={points.map(at).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" />
        {points.map((p) => <circle key={at(p)} cx={40 + 200 * p.x} cy={210 - 200 * p.y} r="3" fill="var(--accent)" />)}
        <text x="140" y="238" fontSize="11" textAnchor="middle">{across}</text>
        <text transform="translate(14 110) rotate(-90)" fontSize="11" textAnchor="middle">{up}</text>
        <text x="36" y="224" fontSize="10" textAnchor="end">0</text>
        <text x="240" y="224" fontSize="10" textAnchor="middle">1</text>
        <text x="34" y="14" fontSize="10" textAnchor="end">1</text>
      </svg>
    </figure>
  );
}

function Model({ name, scored }) {
  return (
    <>
      <h3>{name}</h3>
      <p>AUC {scored.auc.toFixed(2)} (95% interval {scored.low.toFixed(2)} to {scored.high.toFixed(2)}; 0.50 is chance),
        on {scored.patients} patients not used in training, {scored.outcomes} with the later record.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
        <Plot title="ROC curve" across="False alarm share" up="Share found" points={scored.roc} />
        <Plot title="Calibration" across="Predicted" up="Observed"
          points={scored.calibration.map((b) => ({ x: b.predicted, y: b.observed }))} />
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th className="num">Patients in bin</th><th className="num">Predicted</th><th className="num">Observed</th></tr></thead>
          <tbody>{scored.calibration.map((b, i) => (
            <tr key={i}><td className="num">{b.patients}</td><td className="num">{percent(b.predicted)}</td>
              <td className="num">{percent(b.observed)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

function Report({ result: r }) {
  if (r.refused) return <p>{r.refused}</p>;
  return (
    <>
      <p>{r.target} first recorded on or after {r.index}, from {r.features} kinds of earlier record.
        {' '}{r.trainPatients} patients trained the model. It was recorded for {percent(r.baseRate)} of them: the base
        rate to beat.</p>
      <p className="quiet">Left out: already recorded {r.leftOut.already}, nothing recorded before {r.leftOut.noHistory},
        nothing recorded after {r.leftOut.noFollowUp}.</p>
      <Model name="Logistic regression" scored={r.logistic} />
      {r.boosting && (
        <>
          <p>Gradient boosting changed the AUC by {r.boosting.gain.toFixed(2)} (95% interval {r.boosting.low.toFixed(2)} to
            {' '}{r.boosting.high.toFixed(2)}) on the same patients, so it is {r.boosting.kept ? 'kept' : 'not kept'}.</p>
          {r.boosting.kept && <Model name="Gradient boosting" scored={r.boosting.scored} />}
        </>
      )}
    </>
  );
}

export function Prediction({ batch, elements }) {
  const [form, setForm] = useState({ timeKind: 'onset', target: '', index: '' });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <section>
      <h2>Research only: can a later record be told from earlier ones?</h2>
      <p className="warn">A study of a model on synthetic data. Not validated, not for any patient, and no patient is
        scored.</p>
      <p className="filters">
        <label>Record to predict{' '}<select value={form.target} onChange={set('target')}>
          <option value="">Choose</option>
          {elements.filter((e) => e.code && e.meaning).map((e) => (
            <option key={`${e.system}|${e.code}`} value={`${e.system}|${e.code}`}>{e.meaning}</option>))}
        </select></label>
        <label>Index day (blank: the middle one){' '}<input type="date" value={form.index} onChange={set('index')} /></label>
        <label>Kind of date{' '}<select value={form.timeKind} onChange={set('timeKind')}>
          {Object.entries(KINDS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select></label>
      </p>
      {form.target ? <MethodRun key={JSON.stringify(form)} batch={batch} method="prediction" label="Train and test"
        settings={() => form} View={Report} /> : <p className="quiet">Choose a record to predict.</p>}
    </section>
  );
}
