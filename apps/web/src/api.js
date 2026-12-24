import { useEffect, useState } from 'react';

// Finished counts, in memory only, so coming back to a view does not count again. Emptied whenever the
// signed-in person may have changed, because a result belongs to the person who asked for it.
export const finished = new Map();
const MOST_KEPT = 50;
export function keep(key, job) {
  finished.delete(key);
  finished.set(key, job);
  if (finished.size > MOST_KEPT) finished.delete(finished.keys().next().value);
}

export async function call(path, body, method = 'POST') {
  const res = await window.fetch(path, body || method !== 'POST' ? {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  } : undefined);
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || (res.ok && /^\/api\/sign-(in|out)$/.test(path))) finished.clear();
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'The server did not answer'), { status: res.status });
  return data;
}

// Loads a path; a slow answer for an earlier path is dropped. Nothing is stored in the browser.
export function useLoad(path) {
  const [state, setState] = useState({});
  useEffect(() => {
    let current = true;
    call(path).then(
      (data) => current && setState({ path, data }),
      (error) => current && setState({ path, error }),
    );
    return () => { current = false; };
  }, [path]);
  return state.path === path ? state : {};
}
