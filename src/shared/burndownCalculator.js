function unavailable(reason, actual = []) {
  return Object.freeze({
    available: false,
    reason,
    trackedDays: actual.length,
    actual: Object.freeze([...actual]),
    ideal: Object.freeze([]),
  });
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function utcDay(date) {
  return date.toISOString().slice(0, 10);
}

function build(snapshots, sprint = {}) {
  const lastSnapshotByDay = new Map();
  for (const snapshot of Array.isArray(snapshots) ? snapshots : []) {
    if (snapshot.remainingStoryPoints === null || snapshot.remainingStoryPoints === undefined) continue;
    const capturedAt = parseDate(snapshot.capturedAtUtc);
    if (!capturedAt) continue;
    const day = utcDay(capturedAt);
    const existing = lastSnapshotByDay.get(day);
    if (!existing || capturedAt.getTime() >= existing.capturedAt.getTime()) {
      lastSnapshotByDay.set(day, { snapshot, capturedAt });
    }
  }

  const actual = [...lastSnapshotByDay.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([date, entry]) => Object.freeze({
      date,
      capturedAtUtc: entry.capturedAt.toISOString(),
      planned: entry.snapshot.plannedStoryPoints ?? null,
      delivered: entry.snapshot.deliveredStoryPoints ?? null,
      remaining: Number(entry.snapshot.remainingStoryPoints),
    }));

  if (actual.length < 2) return unavailable(actual.length ? 'insufficient_history' : 'no_history', actual);

  const startDate = parseDate(sprint.startDate);
  const endDate = parseDate(sprint.endDate);
  const plannedPoint = actual.find((point) => point.planned !== null);
  const planned = plannedPoint ? Number(plannedPoint.planned) : null;
  const ideal = startDate && endDate && endDate > startDate && planned !== null
    ? Object.freeze([
      Object.freeze({ date: utcDay(startDate), remaining: planned }),
      Object.freeze({ date: utcDay(endDate), remaining: 0 }),
    ])
    : Object.freeze([]);

  return Object.freeze({
    available: true,
    reason: null,
    trackedDays: actual.length,
    actual: Object.freeze(actual),
    ideal,
  });
}

function forSelection(sprintIds, snapshots, sprint) {
  const uniqueSprintIds = [...new Set((Array.isArray(sprintIds) ? sprintIds : []).map(String))];
  if (uniqueSprintIds.length !== 1) return unavailable('multiple_sprints');
  return build(snapshots, sprint);
}

module.exports = Object.freeze({ build, forSelection, unavailable });
