// From a Population chart to one element's detail, and from there to Explore, Similar or a new pattern (row P15.9).
// What is handed over stays in memory: nothing goes to browser storage.
import { createContext, useContext } from 'react';
import { toHash } from './investigation.js';
import { codeText } from './words.js';

export const OpenElement = createContext(null);
export const handoff = new Map(); // 'similar' or 'pattern' -> { batch, element }

const label = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;

// An element name. Where a detail can be opened, it is a button.
export function ElementName({ element }) {
  const open = useContext(OpenElement);
  if (!open || !element.code) return label(element);
  return <button type="button" className="link" onClick={() => open(element)}>{label(element)}</button>;
}

export function ElementLinks({ batch, element, similar }) {
  const carry = (to) => handoff.set(to, { batch, element: { system: element.system, code: element.code, meaning: element.meaning } });
  return (
    <p>
      <a href={toHash(batch, { element: key(element), linked: '', lens: 'links', mode: 'signal' })}>Open in Explore</a>
      {similar && <>{' '}· <a href={`#/${batch}/patients`} onClick={() => carry('similar')}>Find similar patients</a></>}
      {' '}· <a href={`#/${batch}/patterns`} onClick={() => carry('pattern')}>New pattern from this</a>
    </p>
  );
}
