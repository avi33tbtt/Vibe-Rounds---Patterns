import { useContext } from 'react';
import { OpenElement } from './element-links.jsx';
import { codeText } from './words.js';

const name = (e) => e.meaning ?? codeText(e);
const sum = (items) => items.reduce((n, e) => n + e.patients, 0);
const MOST = 30;

// Halves the list by patient count and splits the longer side, so each area follows its count.
function layout(items, x, y, w, h) {
  if (items.length === 1) return [{ ...items[0], x, y, w, h }];
  let cut = 1;
  while (cut < items.length - 1 && sum(items.slice(0, cut)) < sum(items) / 2) cut += 1;
  const [a, b] = [items.slice(0, cut), items.slice(cut)];
  const part = sum(a) / sum(items);
  return w >= h
    ? [...layout(a, x, y, w * part, h), ...layout(b, x + w * part, y, w * (1 - part), h)]
    : [...layout(a, x, y, w, h * part), ...layout(b, x, y + h * part, w, h * (1 - part))];
}

// Elements by number of patients. Those with fewer than 5 are only counted.
export function Treemap({ elements }) {
  const open = useContext(OpenElement);
  const enough = elements.filter((e) => e.patients >= 5).sort((a, b) => b.patients - a.patients);
  if (!enough.length) return null;
  const tiles = layout(enough.slice(0, MOST), 0, 0, 640, 360);
  return (
    <details>
      <summary>Element treemap</summary>
      <p className="quiet">The {tiles.length} elements with the most patients. A larger box is more patients. One
        patient can be in many boxes, so the boxes are not parts of a whole. {elements.length - enough.length} elements
        with fewer than 5 patients are not drawn.</p>
      <svg viewBox="0 0 640 360" width="100%" role="img" aria-label="Elements by patients">
        {tiles.map((t) => (
          <g key={`${t.system}|${t.code}`} onClick={() => open?.(t)} style={open && { cursor: 'pointer' }}>
            <title>{name(t)}: {t.patients} patients</title>
            <rect x={t.x} y={t.y} width={t.w} height={t.h} fill="currentColor" fillOpacity="0.12" stroke="currentColor" />
            {t.w > 60 && t.h > 30 && (
              <text x={t.x + 4} y={t.y + 14} fontSize="11" fill="currentColor">
                {name(t).slice(0, Math.floor(t.w / 7))}
                <tspan x={t.x + 4} dy="13">{t.patients}</tspan>
              </text>
            )}
          </g>
        ))}
      </svg>
    </details>
  );
}
