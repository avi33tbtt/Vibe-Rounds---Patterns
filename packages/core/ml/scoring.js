// How good held-out predictions are (row P31.3b): area under the ROC curve with an interval, and bins for the
// calibration and ROC plots. Each bin has at least 5 with and 5 without the outcome, so no plot shows 1 to 4 (ND-2).
const SMALL = 5;
const BINS = 5;

// The chance that one with the outcome is scored above one without, ties counting half.
function auc(rows) {
  const sorted = [...rows].sort((a, b) => a.p - b.p);
  let below = 0;
  let wins = 0;
  let yes = 0;
  for (let i = 0; i < sorted.length;) {
    let j = i;
    let here = 0;
    for (; j < sorted.length && sorted[j].p === sorted[i].p; j += 1) if (sorted[j].y) here += 1;
    const none = j - i - here;
    wins += here * (below + none / 2);
    below += none;
    yes += here;
    i = j;
  }
  return yes && below ? wins / (yes * below) : null;
}

// Hanley and McNeil's standard error, as a 95% interval.
function interval(area, yes, no) {
  const q1 = area / (2 - area);
  const q2 = (2 * area * area) / (1 + area);
  const error = Math.sqrt((area * (1 - area) + (yes - 1) * (q1 - area ** 2) + (no - 1) * (q2 - area ** 2)) / (yes * no));
  return { low: Math.max(0, area - 1.959964 * error), high: Math.min(1, area + 1.959964 * error) };
}

// From the lowest scores up. Equal scores stay in one bin.
function bins(rows) {
  const sorted = [...rows].sort((a, b) => a.p - b.p);
  const each = sorted.length / BINS;
  const found = [];
  let bin = [];
  const enough = () => {
    const yes = bin.filter((r) => r.y).length;
    return yes >= SMALL && bin.length - yes >= SMALL;
  };
  sorted.forEach((row, i) => {
    bin.push(row);
    if (bin.length >= each && row.p !== sorted[i + 1]?.p && enough()) {
      found.push(bin);
      bin = [];
    }
  });
  if (bin.length) {
    if (enough() || !found.length) found.push(bin);
    else found.at(-1).push(...bin);
  }
  return found.map((list) => ({
    patients: list.length, outcomes: list.filter((r) => r.y).length,
    predicted: list.reduce((sum, r) => sum + r.p, 0) / list.length,
  }));
}

// rows: [{ p: predicted chance, y: boolean }].
function score(rows) {
  const yes = rows.filter((r) => r.y).length;
  const no = rows.length - yes;
  if (yes < SMALL || no < SMALL) return null;
  const area = auc(rows);
  const made = bins(rows);
  // ROC points, highest scores first, at the bin edges only.
  let hit = 0;
  let false_ = 0;
  const roc = [{ x: 0, y: 0 }, ...[...made].reverse().map((b) => {
    hit += b.outcomes;
    false_ += b.patients - b.outcomes;
    return { x: false_ / no, y: hit / yes };
  })];
  return {
    patients: rows.length, outcomes: yes, auc: area, ...interval(area, yes, no), roc,
    calibration: made.map((b) => ({ patients: b.patients, predicted: b.predicted, observed: b.outcomes / b.patients })),
  };
}

module.exports = { auc, score };
