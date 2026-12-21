// The one definition of an episode (ND-16): same patient and code, no further apart than the gap.
// DEMO VALUE, NOT APPROVED: the content owner has not reviewed the gap.
const GAP_DAYS = 30;
const DAY = 86400000;

// points are one patient's, one code, oldest first. A record with no duration is a tick, never a bar (R3).
function episodesOf(points, gapDays = GAP_DAYS) {
  const bars = [];
  const ticks = [];
  for (const { time_start: start, time_end: end } of points) {
    if (!start) continue;
    if (!end || end.slice(0, 10) === start.slice(0, 10)) {
      ticks.push(start);
      continue;
    }
    const last = bars.at(-1);
    if (last && Date.parse(start.slice(0, 10)) - Date.parse(last.end.slice(0, 10)) <= gapDays * DAY) {
      if (end > last.end) last.end = end;
    } else bars.push({ start, end });
  }
  return { bars, ticks };
}

module.exports = { episodesOf, GAP_DAYS };
