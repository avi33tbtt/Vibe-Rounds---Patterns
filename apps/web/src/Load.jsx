import { useLoad } from './api.js';

export function Load({ path, children }) {
  const { data, error } = useLoad(path);
  if (error) {
    return <p className="warn" role="alert">{error.message}. {error.status === 401 && 'Reload the page to sign in.'}</p>;
  }
  return data ? children(data) : <p className="quiet">Loading…</p>;
}
