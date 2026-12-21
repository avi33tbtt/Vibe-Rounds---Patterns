// One investigation (ND-40): element, linked element, lens and mode, kept in the URL hash. Element codes
// only, never patient ids, and nothing in browser storage.
import { createContext } from 'react';

export const LENSES = { links: 'Links', time: 'Time', cohorts: 'Cohorts', labs: 'Labs', evidence: 'Evidence' };
export const Mode = createContext(null);

const decode = (part = '') => {
  try { return decodeURIComponent(part); } catch { return ''; }
};

// parts: what follows #/{batch}/explore/ in the hash.
export function parseState([element, linked, lens, mode] = []) {
  return {
    element: decode(element), linked: decode(linked),
    lens: Object.hasOwn(LENSES, lens) ? lens : 'links', mode: mode === 'explore' ? 'explore' : 'signal',
  };
}

export const toHash = (batch, { element, linked, lens, mode }) =>
  `#/${batch}/explore/${encodeURIComponent(element)}/${encodeURIComponent(linked)}/${lens}/${mode}`;
