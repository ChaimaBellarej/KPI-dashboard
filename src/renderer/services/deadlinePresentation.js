// Presentation only: never feeds the KPI/risk calculator or changes Jira state.
function getDeadlinePresentation(metrics, now = Date.now()) {
  if (metrics?.source !== 'jira') return null; // Keep the Mock's simulated timeline.
  const sprints = metrics.selectedSprints || [];
  if (sprints.length && sprints.every((sprint) => sprint.state === 'closed')) {
    return { state: 'closed', label: 'Sprint clôturé' };
  }
  const active = sprints.filter((sprint) => sprint.state === 'active');
  const sprint = active.length === 1 ? active[0] : sprints.length === 1 ? sprints[0] : null;
  const value = sprint?.endDate;
  const unavailable = { state: 'unavailable', label: 'Échéance indisponible' };
  if (typeof value !== 'string' || !value.trim()) return unavailable;
  const end = new Date(value).getTime();
  if (!Number.isFinite(end)) return unavailable;
  const day = value.trim().match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/)?.[1];
  if (day && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) return unavailable;
  if (end < now) return { state: 'overdue', label: 'Échéance dépassée' };
  // Same three-day window and rounding as the existing deadline factor.
  return Math.ceil((end - now) / 86400000) <= 3
    ? { state: 'near', label: 'Échéance proche' }
    : { state: 'future', label: 'Échéance à venir' };
}

function presentDeadlineAlerts(alerts, metrics) {
  const deadline = getDeadlinePresentation(metrics);
  if (!deadline) return alerts;
  const causes = {
    overdue: 'L’échéance est dépassée alors que des points restent à livrer.',
    near: 'L’échéance approche alors que des points restent à livrer.',
    future: 'Des points restent à livrer avant l’échéance.',
    unavailable: 'La date de fin est indisponible ; le délai ne peut pas être évalué.',
    closed: 'Le sprint est clôturé ; des points restent non livrés.',
  };
  return alerts.map((alert) => alert.id === 'risk'
    && alert.cause === 'L’échéance approche alors que des points restent à livrer.'
    ? { ...alert, cause: causes[deadline.state] }
    : alert);
}

export { getDeadlinePresentation, presentDeadlineAlerts };
