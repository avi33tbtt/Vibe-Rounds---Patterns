import { Load } from './Load.jsx';

const Step = ({ n, title, text, href, action }) => (
  <section className="card">
    <span className="step">{n}</span>
    <h2>{title}</h2>
    <p>{text}</p>
    <a className="button" href={href}>{action}</a>
  </section>
);

export default function Home({ batch, batches, admin }) {
  const at = (view) => `#/${batch ?? 0}/${view}`;
  return (
    <>
      <div className="stats">
        <div className="stat"><strong>{batches}</strong> your data batches</div>
        <Load path="/api/registry">{({ patterns }) => <div className="stat"><strong>{patterns.length}</strong> patterns</div>}</Load>
      </div>
      {batch && (
        <section className="card">
          <h2>Did the expected next step happen, and how soon?</h2>
          <p>Ask one question, see the result and its limits, get it reviewed and print a report.</p>
          <a className="button" href={at('ask')}>Ask a question</a>
        </section>
      )}
      <div className="cards">
        <Step n="1" title="Load data" text="Use the demo cohort or upload a FHIR Bundle." href={at('data')} action="Load data" />
        <Step n="2" title="Explore" text="See conditions, medicines, labs and each patient's timeline." href={at('population')} action="Open population" />
        <Step n="3" title="Define and test a pattern" text="Choose A then B, and run it on your batch." href={at('patterns')} action="Open patterns" />
        <Step n="4" title="Review" text="Check results and their limits, record a decision, ask for an AI opinion." href={at('registry')} action="Open registry" />
        {admin && <Step n="5" title="Set up the team" text="Add users and reviewers, and connect an AI model." href={at('users')} action="Manage users" />}
      </div>
    </>
  );
}
