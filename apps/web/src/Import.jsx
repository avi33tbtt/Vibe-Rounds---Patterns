import { useState } from 'react';
import { call } from './api.js';

const wait = () => new Promise((done) => { window.setTimeout(done, 1000); });

// A .json file is read as it is; a .ndjson file has one resource per line.
export function parseFile(name, text) {
  const clean = text.replace(/^\uFEFF/, '');
  if (!/\.ndjson$/i.test(name)) return JSON.parse(clean);
  return clean.split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line));
}

// Sends one file per request into one batch, then waits for the import. A file that fails is named and left out.
export async function importFiles(files, batchName, report, send = call, pause = wait) {
  let batch;
  const problems = [];
  const skipped = {};
  let sent = 0;
  for (const [i, file] of files.entries()) {
    report(`Uploading file ${i + 1} of ${files.length}`);
    try {
      const bundle = parseFile(file.name, await file.text());
      const reply = batch
        ? await send(`/api/batches/${batch}/parts`, { bundle, more: true })
        : await send('/api/batches', { dataKind: 'synthetic', batchName, bundle, more: true });
      batch = reply.batch;
      sent += 1;
      for (const [reason, n] of Object.entries(reply.skipped)) skipped[reason] = (skipped[reason] ?? 0) + n;
    } catch (error) {
      if (error.status === 401 || error.status === 409 && !batch) throw error;
      problems.push(`${file.name}: ${error.message}`);
    }
  }
  if (!batch) return { sent, problems, skipped };
  const { job } = await send(`/api/batches/${batch}/parts`, { more: false });
  for (let missed = 0; ;) {
    let state;
    try {
      state = await send(`/api/jobs/${job}`);
      missed = 0;
    } catch (error) {
      // The import runs on the server, so one missed answer must not end the wait.
      if (error.status === 401) throw error;
      if (++missed === 5) throw new Error('Lost contact with the server. Reload the page: the batch is listed if the import finished.', { cause: error });
      await pause();
      continue;
    }
    if (state.state === 'done') return { batch, sent, skipped, problems: [...problems, ...state.result.problems], stored: state.result.stored };
    if (state.state === 'failed' || state.state === 'cancelled') throw new Error(`The import ${state.state}. You can try again with the same name.`);
    report(`Importing: part ${state.progress ?? 0} of ${state.total ?? '?'}`);
    await pause();
  }
}

// Opens the batch straight away when everything went in; otherwise says first what was left out.
export default function Import({ onDone }) {
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState();
  const [error, setError] = useState('');
  const pick = (event) => setFiles([...event.target.files].filter((f) => /\.(nd)?json$/i.test(f.name)));
  const submit = async (event) => {
    event.preventDefault();
    const name = new window.FormData(event.target).get('name');
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const done = await importFiles(files, name, setStatus);
      if (done.batch && !done.problems.length && !Object.keys(done.skipped).length) return onDone(done.batch);
      setResult(done);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  };
  return (
    <>
      <form className="sign-in" onSubmit={submit}>
        <label>Batch name<input name="name" maxLength="30" required /></label>
        <label>FHIR files (.json or .ndjson; select many at once)
          <input type="file" accept=".json,.ndjson" multiple onChange={pick} /></label>
        <label>Or a whole folder<input type="file" webkitdirectory="" onChange={pick} /></label>
        <label className="check"><input type="checkbox" required /> These files hold no real patient data</label>
        <button className="primary" disabled={busy || !files.length}>Import {files.length} {files.length === 1 ? 'file' : 'files'}</button>
      </form>
      {busy && <p role="status">{status}. Keep this page open.</p>}
      {error && <p className="warn" role="alert">{error}</p>}
      {result && (
        <>
          <p>{result.batch ? `Imported ${result.stored} records from ${result.sent} files.` : 'Nothing was imported.'}{' '}
            {result.batch && <button type="button" onClick={() => onDone(result.batch)}>Open the batch</button>}</p>
          {Object.keys(result.skipped).length > 0 && (
            <p className="quiet">Not used: {Object.entries(result.skipped).map(([reason, n]) => `${reason} ${n}`).join(', ')}.</p>
          )}
          {result.problems.map((p) => <p key={p} className="warn">{p}</p>)}
        </>
      )}
    </>
  );
}
