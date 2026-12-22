// One similar group split in sides set beside each other (plan section 15, row P13.16). Pure.
// Sides are by one element, age band, sex or the latest flag of one lab. Figures are masked here (ND-2).
const { LAB_LENSES } = require('./labs.js');
const { keyOf } = require('./match.js');

const SMALL = 5;
const MOST = 30; // rows listed, a demo value (ND-6)
const NAMES = {
  element: ['has a record', 'no record'],
  age: ['under 40', '40 to 64', '65 and over', 'unknown'],
  sex: ['female', 'male', 'other', 'unknown'],
  flag: ['latest high', 'latest low', 'latest normal', 'not judged or no result'],
};
const isElement = (e) => typeof e?.system === 'string' && e.system !== '' && typeof e.code === 'string' && e.code !== '';

// The split with only what it reads, or nothing when none is asked. Throws with what is wrong.
function cleanSplit(split) {
  if (split === undefined || split === null) return undefined;
  const { by, system, code } = split;
  if (!Object.hasOwn(NAMES, by ?? '')) throw new Error('split is by element, age, sex or flag');
  if (by === 'age' || by === 'sex') return { by };
  if (!isElement({ system, code })) throw new Error('This split needs a system and a code');
  return { by, system, code };
}

// The side one group member is on. member: { found, treatments, person, labs }.
function sideOf(member, { by, system, code }) {
  if (by === 'age') return member.person?.ageBand ?? 'unknown';
  if (by === 'sex') return member.person?.sex ?? 'unknown';
  if (by === 'element') {
    const has = [...member.found, ...member.treatments ?? []].some((r) => r.system === system && r.code === code);
    return NAMES.element[has ? 0 : 1];
  }
  const i = ['high', 'low', 'normal']
    .findIndex((is) => LAB_LENSES.labFlag.test(null, { system, code, pick: 'latest', is }, member));
  return NAMES.flag[i < 0 ? 3 : i];
}

const safe = (n) => n === 0 || n >= SMALL;
const sum = (list) => list.reduce((a, b) => a + b, 0);

// Sides of 1 to 4 are hidden, and more with them until the hidden are at least two and add up to 5 or more.
function hiddenSides(sizes) {
  const hidden = new Set(sizes.keys().filter((i) => !safe(sizes[i])));
  const rest = [...sizes.keys()].filter((i) => sizes[i]).sort((a, b) => sizes[a] - sizes[b]);
  for (const i of rest) {
    if (!hidden.size || (hidden.size > 1 && sum([...hidden].map((h) => sizes[h])) >= SMALL)) break;
    hidden.add(i);
  }
  return hidden;
}

// members: the group, each { found, treatments, side }. A row is left out if any of its parts, shown or hidden
// together, has 1 to 4 with or without the element.
function splitViewOf(members, split) {
  if (members.length < SMALL) return null;
  const names = NAMES[split.by];
  const sizes = names.map((name) => members.filter((m) => m.side === name).length);
  const hidden = hiddenSides(sizes);
  const used = names.map((_, i) => i).filter((i) => sizes[i]);
  const rows = new Map(); // key -> { system, code, group, counts }
  for (const member of members) {
    const mine = new Map([...member.found, ...member.treatments].filter((r) => r.group).map((r) => [keyOf(r), r]));
    for (const [key, { system, code, group }] of mine) {
      const row = rows.get(key) ?? { system, code, group, counts: names.map(() => 0) };
      row.counts[names.indexOf(member.side)] += 1;
      rows.set(key, row);
    }
  }
  if (split.by === 'element') rows.delete(keyOf(split));
  const fits = ({ counts }) => {
    const apart = used.filter((i) => !hidden.has(i)).every((i) => safe(counts[i]) && safe(sizes[i] - counts[i]));
    const together = sum([...hidden].map((i) => counts[i]));
    return sum(counts) >= SMALL && apart && safe(together) && safe(sum([...hidden].map((i) => sizes[i])) - together);
  };
  const gap = ({ counts }) => {
    const shares = used.filter((i) => !hidden.has(i)).map((i) => counts[i] / sizes[i]);
    return shares.length ? Math.max(...shares) - Math.min(...shares) : 0;
  };
  return {
    by: split.by,
    sides: used.map((i) => ({ name: names[i], patients: hidden.has(i) ? null : sizes[i] })),
    rows: [...rows].filter(([, row]) => fits(row)).sort(([a, x], [b, y]) => gap(y) - gap(x) || a.localeCompare(b))
      .slice(0, MOST).map(([, { system, code, group, counts }]) => ({
        system, code, group,
        cells: used.map((i) => (hidden.has(i)
          ? { patients: null, share: null } : { patients: counts[i], share: counts[i] / sizes[i] })),
      })),
  };
}

module.exports = { cleanSplit, sideOf, splitViewOf };
