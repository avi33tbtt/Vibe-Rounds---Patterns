import { useContext } from 'react';
import { Mode } from './investigation.js';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => (x === null ? 'Hidden' : `${Math.round(x * 100)}%`);
// Darker is a larger share. The number is always written too; a hidden cell has no colour.
const shade = (x) => (x === null ? undefined : { background: `rgba(59, 130, 246, ${(x * 0.45).toFixed(2)})` });

// A link's name. Inside an investigation it is a button that makes it the linked element of every lens.
export function LinkName({ element }) {
  const shared = useContext(Mode);
  if (!shared?.pick) return name(element);
  return (
    <button type="button" aria-pressed={shared.linked === key(element)} onClick={() => shared.pick(element)}>
      {name(element)}
    </button>
  );
}

// The same figures as the table, as colour. Every link, sorted by code.
export function Heatmap({ result: { element, elements } }) {
  if (!elements.length) return null;
  return (
    <details>
      <summary>Heatmap</summary>
      <div className="scroll"><table>
        <thead><tr>
          <th>Also recorded</th><th className="num">With {name(element)}</th><th className="num">All patients</th>
        </tr></thead>
        <tbody>{elements.map((e) => (
          <tr key={key(e)}>
            <td><LinkName element={e} /></td>
            <td className="num" style={shade(e.share)}>{percent(e.share)}</td>
            <td className="num" style={shade(e.baseRate)}>{percent(e.baseRate)}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </details>
  );
}

// The selected element and its Signal links, already ranked. Capped so the labels stay readable.
const MOST = 12;

export function Network({ element, links, added = [] }) {
  const shared = useContext(Mode);
  if (!links.length) return null;
  const shown = links.slice(0, MOST);
  const spot = (i) => {
    const angle = (2 * Math.PI * i) / shown.length - Math.PI / 2;
    return { x: 320 + 190 * Math.cos(angle), y: 220 + 160 * Math.sin(angle) };
  };
  // A node can be picked by mouse or keyboard.
  const pickable = (e) => shared?.pick && {
    role: 'button', tabIndex: 0, style: { cursor: 'pointer' }, 'aria-pressed': shared.linked === key(e),
    onClick: () => shared.pick(e),
    onKeyDown: (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      shared.pick(e);
    },
  };
  // A line can be picked too: it opens the evidence for the two elements it joins (row P19.1). A wider unseen
  // line over it is easier to hit.
  const Line = ({ from, to, share, baseRate, ...at }) => (
    <>
      <line {...at} stroke="currentColor" strokeOpacity="0.5" strokeWidth={1 + share * 6}
        strokeDasharray={share < baseRate ? '6 4' : undefined} />
      {shared?.open && (
        <line {...at} stroke="transparent" strokeWidth="14" role="button" tabIndex={0} style={{ cursor: 'pointer' }}
          aria-label={`Evidence for ${name(from)} and ${name(to)}`} onClick={() => shared.open(from, to)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            shared.open(from, to);
          }} />
      )}
    </>
  );
  // Added neighbours fan out beyond the node they were added from.
  const places = new Map(shown.map((e, i) => [key(e), spot(i)]));
  const known = new Map(shown.map((e) => [key(e), e]));
  const extra = [];
  for (const { from, links: more } of added) {
    const parent = places.get(from);
    if (!parent) break;
    const out = Math.atan2(parent.y - 220, parent.x - 320);
    more.forEach((e, i) => {
      const angle = out + (i - (more.length - 1) / 2) * 0.55;
      const at = { x: parent.x + 170 * Math.cos(angle), y: parent.y + 130 * Math.sin(angle) };
      places.set(key(e), at);
      known.set(key(e), e);
      extra.push({ e, at, parent, from: known.get(from) });
    });
  }
  const xs = [0, 640, ...extra.flatMap(({ at }) => [at.x - 110, at.x + 110])];
  const ys = [0, 440, ...extra.flatMap(({ at }) => [at.y - 20, at.y + 35])];
  const box = [Math.min(...xs), Math.min(...ys)];
  return (
    <details>
      <summary>Neighbour network</summary>
      <p className="quiet">Showing {shown.length} of {links.length} Signal links. A thicker line is a larger share; a
        dashed line is a share below that of all patients. Position and length mean nothing. Not cause.
        {shared?.open && ' Pick a line to see its evidence.'}</p>
      <svg viewBox={`${box[0]} ${box[1]} ${Math.max(...xs) - box[0]} ${Math.max(...ys) - box[1]}`} width="100%" role={shared?.pick ? 'group' : 'img'}
        aria-label={`Links of ${name(element)}`} fill="currentColor">
        {shown.map((e, i) => (
          <Line key={key(e)} x1="320" y1="220" x2={spot(i).x} y2={spot(i).y} from={element} to={e}
            share={e.share} baseRate={e.baseRate} />
        ))}
        {shown.map((e, i) => (
          <g key={key(e)} transform={`translate(${spot(i).x} ${spot(i).y})`} {...pickable(e)}>
            <circle r={shared?.linked === key(e) ? 10 : 6} />
            <text y="20" textAnchor="middle" fontSize="12"
              textDecoration={shared?.linked === key(e) ? 'underline' : undefined}>{name(e).slice(0, 28)} {percent(e.share)}</text>
          </g>
        ))}
        {extra.map(({ e, at, parent, from }) => (
          <g key={`added ${key(e)}`}>
            <Line x1={parent.x} y1={parent.y} x2={at.x} y2={at.y} from={from} to={e}
              share={e.share} baseRate={e.baseRate} />
            <g transform={`translate(${at.x} ${at.y})`} {...pickable(e)}>
              <circle r={shared?.linked === key(e) ? 10 : 6} />
              <text y="20" textAnchor="middle" fontSize="12">{name(e).slice(0, 28)} {percent(e.share)}</text>
            </g>
          </g>
        ))}
        <circle cx="320" cy="220" r="10" />
        <text x="320" y="245" textAnchor="middle" fontSize="13" fontWeight="bold">{name(element).slice(0, 28)}</text>
      </svg>
    </details>
  );
}

export function Communities({ result: { element, groups, joins = [], pairs, available } }) {
  const count = groups.reduce((n, g) => n + g.length, 0);
  if (!count) return <p>No element has a shown, raised link with {name(element)}, so there is nothing to group.</p>;
  return (
    <>
      <p className="quiet">{count} of {available} raised links grouped; {pairs} pairs looked at. Among patients with
        {' '}{name(element)}, a join needs 5 or more with both and a raised share. Demo cut-offs.</p>
      <p className="warn">A group can be held together by a chain, so two members may not be directly joined. Many
        pairs give chance joins. Not cause.</p>
      <ul>{groups.map((g) => (
        <li key={key(g[0])}>
          {g.length === 1 ? 'No join shown: ' : `Group of ${g.length}: `}
          {g.map((m) => `${name(m)}${m.bridge ? ' (bridge)' : ''}`).join(', ')}
        </li>
      ))}</ul>
      <Chord groups={groups} joins={joins} />
    </>
  );
}

// Joins between linked elements as chords of a circle. Every chord is drawn alike: no counts are given out.
export function Chord({ groups, joins }) {
  const members = groups.flat();
  if (!joins.length) return null;
  const spot = new Map(members.map((m, i) => {
    const angle = (2 * Math.PI * i) / members.length - Math.PI / 2;
    return [key(m), { x: 320 + 150 * Math.cos(angle), y: 200 + 150 * Math.sin(angle) }];
  }));
  return (
    <details>
      <summary>Chord view</summary>
      <p className="quiet">A chord is a join between two linked elements. Its width and place mean nothing.</p>
      <svg viewBox="0 0 640 400" width="100%" role="img" aria-label="Joins between linked elements" fill="currentColor">
        {joins.map(([a, b]) => (
          <path key={`${a} ${b}`} d={`M ${spot.get(a).x} ${spot.get(a).y} Q 320 200 ${spot.get(b).x} ${spot.get(b).y}`}
            fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
        ))}
        {members.map((m) => {
          const { x, y } = spot.get(key(m));
          return (
            <g key={key(m)}>
              <circle cx={x} cy={y} r="6" />
              <text x={x} y={y < 200 ? y - 12 : y + 22} textAnchor="middle" fontSize="13">{name(m).slice(0, 24)}</text>
            </g>
          );
        })}
      </svg>
    </details>
  );
}
