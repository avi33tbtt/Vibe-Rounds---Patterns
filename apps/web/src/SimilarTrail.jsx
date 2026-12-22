// The steps that led to the group, each with its size. Any step can be gone back to (row P13.15).

// A step is added when a new group is counted, and only its size changes when it is counted again.
export function trailWith(steps, step) {
  if (steps.at(-1)?.id !== step.id) return [...steps, step];
  return steps.at(-1).size === step.size ? steps : [...steps.slice(0, -1), step];
}

export function Trail({ steps, onBack }) {
  if (!steps.length) return null;
  return (
    <>
      <h3>Trail</h3>
      <ol>{steps.map((s, i) => (
        <li key={i}>
          {s.text}: {s.size === '<5' ? 'fewer than 5' : s.size} patients{' '}
          {i < steps.length - 1 && <button type="button" onClick={() => onBack(i)}>Go back to here</button>}
        </li>
      ))}</ol>
    </>
  );
}
