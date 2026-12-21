// Events, not noise (R8). A record that starts and ends on the same day is one event; events with the same
// timestamp fold into one node with a count. A time written differently is a different node.
function nodesOf(points) {
  const nodes = new Map();
  const add = (time, event) => nodes.set(time, [...(nodes.get(time) ?? []), event]);
  for (const { system, code, resource_type: resourceType, time_kind: timeKind, time_start: start, time_end: end } of points) {
    if (!start) continue;
    const event = { system, code, resourceType, timeKind };
    if (!end || end.slice(0, 10) === start.slice(0, 10)) add(start, { ...event, what: 'recorded' });
    else {
      add(start, { ...event, what: 'started' });
      add(end, { ...event, what: 'ended' });
    }
  }
  return [...nodes].sort(([a], [b]) => a.localeCompare(b))
    .map(([time, events]) => ({ time, count: events.length, events }));
}

module.exports = { nodesOf };
