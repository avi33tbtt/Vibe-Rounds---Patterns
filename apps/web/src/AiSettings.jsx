import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';

// The key box is always empty: the server never sends a key back, only its last four characters (ND-32).
export function AiForm({ settings, onSave, onTest, message, error, testing }) {
  const [provider, setProvider] = useState(settings.provider);
  const chosen = settings.providers.find((p) => p.id === provider);
  const changed = provider !== settings.provider;
  const submit = (event) => {
    event.preventDefault();
    const form = event.target;
    const { apiKey, model, enabled } = Object.fromEntries(new window.FormData(form));
    onSave({ enabled: enabled === 'on', provider, apiKey: apiKey.trim(), model: model.trim() }, () => { form.elements.apiKey.value = ''; });
  };
  return (
    <form className="sign-in" onSubmit={submit}>
      <p className={settings.enabled ? undefined : 'quiet'}>AI is {settings.enabled ? 'on' : 'off'}. Everything else works either way.</p>
      <span className="check"><input id="ai-on" name="enabled" type="checkbox" defaultChecked={settings.enabled} /> <label htmlFor="ai-on">Turn AI on</label></span>
      <label>Provider<select name="provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
        {settings.providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select></label>
      <label>API key
        <input name="apiKey" type="password" autoComplete="off" required={changed && settings.hasKey}
          placeholder={settings.hasKey && !changed ? `saved, ends ${settings.keyLast4}` : ''} />
      </label>
      <label key={provider}>Model
        <input name="model" defaultValue={changed ? '' : settings.model} placeholder={chosen.hint} required={changed && settings.hasKey} />
      </label>
      <button>Save</button>
      <button type="button" onClick={onTest} disabled={testing || changed || !settings.enabled || !settings.hasKey || !settings.model}>Test connection</button>
      {message && <p role="status">{message}</p>}
      {error && <p className="warn" role="alert">{error}</p>}
    </form>
  );
}

export default function AiSettings() {
  const [saved, setSaved] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [job, setJob] = useState();
  const fail = (failure) => { setJob(undefined); setMessage(''); setError(failure.message); };
  const start = (text) => { setError(''); setMessage(text); };
  const save = (body, clear) => {
    start('Saving…');
    call('/api/ai/settings', body).then(() => { clear(); setMessage('Saved.'); setSaved((n) => n + 1); }, fail);
  };
  const test = () => {
    start('Testing…');
    call('/api/ai/test', {}).then((r) => setJob({ id: r.job }), fail);
  };
  // Asks about the test job once a second until it ends.
  useEffect(() => {
    if (!job) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ id: next.id });
      setJob(undefined);
      const result = next.result;
      setMessage(result?.ok ? `Connected to ${result.model}.` : '');
      if (!result?.ok) setError(result?.error ?? 'The test did not finish');
      return undefined;
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job]);

  return (
    <>
      <p className="quiet">
        The key is kept on the server in the app database, not encrypted, and is used only for the chosen provider.
        The model is to get names, codes and counts only, never patient rows. Synthetic data only.
      </p>
      <Load path={`/api/ai/settings?saved=${saved}`}>{(settings) => (
        <AiForm settings={settings} onSave={save} onTest={test} message={message} error={error} testing={!!job} />
      )}</Load>
    </>
  );
}
