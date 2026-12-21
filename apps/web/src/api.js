import { useEffect, useState } from 'react';

export async function call(path, body) {
  const res = await window.fetch(path, body && {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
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
