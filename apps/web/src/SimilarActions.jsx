// What a row of a group result can do to the chips (row P13.15).
import { createContext, useContext } from 'react';
import { codeText } from './words.js';

export const GroupActions = createContext(null);

// chip: the feature this row stands for. Nothing is drawn where there are no chips to change.
export function RowActions({ chip }) {
  const actions = useContext(GroupActions);
  if (!actions) return null;
  const label = chip.meaning ?? codeText(chip);
  return (
    <>
      {' '}<button type="button" onClick={() => actions.add({ ...chip, require: true })} aria-label={`Require ${label}`}>Require</button>
      {' '}<button type="button" onClick={() => actions.add({ ...chip, exclude: true })} aria-label={`Exclude ${label}`}>Exclude</button>
    </>
  );
}
