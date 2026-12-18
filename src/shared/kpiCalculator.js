(function initializeKpiCalculator(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KpiCalculator = api;
}(typeof window !== 'undefined' ? window : null, function createKpiCalculator() {
  const VALID_STATUSES = Object.freeze(['To Do', 'In Progress', 'Testing', 'Done', 'Blocked']);
  const VALID_PLATFORMS = Object.freeze(['All', 'Web', 'Mobile']);

  const number = (value) => Number(value || 0);
  const finiteNumberOrNull = (value) => (
    value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : null
  );

  function ticketStoryPoints(ticket) {
    return finiteNumberOrNull(ticket?.points ?? ticket?.storyPoints);
  }

  function storyPointCoverage(tickets) {
    const values = tickets.map(ticketStoryPoints);
    const knownTicketCount = values.filter((value) => value !== null).length;
    const missingTicketCount = values.length - knownTicketCount;
    const status = missingTicketCount === 0
      ? 'complete'
      : knownTicketCount === 0
        ? 'unavailable'
        : 'partial';
    return Object.freeze({
      status,
      complete: missingTicketCount === 0,
      knownTicketCount,
      missingTicketCount,
    });
  }

  function percentage(value, total) {
    const denominator = number(total);
    return denominator ? Math.round((number(value) / denominator) * 100) : 0;
  }

  function normalizePlatform(platform) {
    const value = String(platform || 'All').trim().toLowerCase();
    return VALID_PLATFORMS.find((item) => item.toLowerCase() === value) || null;
  }

  function belongsToSprint(item, sprintId, strict = false) {
    const linkedIds = Array.isArray(item.sprintIds)
      ? item.sprintIds.map(String)
      : item.sprintId !== undefined && item.sprintId !== null
        ? [String(item.sprintId)]
        : [];
    return linkedIds.length ? linkedIds.includes(String(sprintId)) : !strict;
  }

  function belongsToEpic(item, epicId, strict) {
    if (!epicId) return true;
    const linkedEpic = item.epicId || item.epic;
    return linkedEpic ? String(linkedEpic) === String(epicId) : !strict;
  }

  function selectScopedItems(items, sprintId, platform = 'All', options = {}) {
    const selectedPlatform = normalizePlatform(platform);
    if (!selectedPlatform) throw new Error(`Plateforme non reconnue : ${platform}`);
    return items.filter((item) => (
      belongsToSprint(item, sprintId, options.strictSprint)
      && belongsToEpic(item, options.epicId, options.strictEpic)
      && (selectedPlatform === 'All' || item.platform === selectedPlatform)
    ));
  }

  function calculateSprint(sprint, tickets, bugs, platform = 'All', options = {}) {
    if (!sprint || !Array.isArray(tickets) || !Array.isArray(bugs)) {
      throw new TypeError('Le calcul KPI attend un sprint, des tickets et des bugs valides.');
    }

    const selectedPlatform = normalizePlatform(platform);
    if (!selectedPlatform) throw new Error(`Plateforme non reconnue : ${platform}`);
    const scopedTickets = selectScopedItems(tickets, sprint.id, selectedPlatform, options);
    const scopedBugs = selectScopedItems(bugs, sprint.id, selectedPlatform, options);
    const unknownStatus = scopedTickets.find((ticket) => !VALID_STATUSES.includes(ticket.status));
    if (unknownStatus) throw new Error(`Statut de ticket non reconnu : ${unknownStatus.status}`);

    const coverage = storyPointCoverage(scopedTickets);
    const plannedStoryPoints = coverage.complete
      ? scopedTickets.reduce((total, ticket) => total + ticketStoryPoints(ticket), 0)
      : null;
    const deliveredStoryPoints = coverage.complete
      ? scopedTickets
        .filter((ticket) => ticket.status === 'Done')
        .reduce((total, ticket) => total + ticketStoryPoints(ticket), 0)
      : null;
    const remainingStoryPoints = coverage.complete
      ? Math.max(plannedStoryPoints - deliveredStoryPoints, 0)
      : null;
    const completionRate = coverage.complete && plannedStoryPoints === 0 && options.emptyCompletionAsZero === true
      ? 0
      : calculateCompletion(deliveredStoryPoints, plannedStoryPoints);
    const countStatus = (status) => scopedTickets.filter((ticket) => ticket.status === status).length;

    return Object.freeze({
      platform: selectedPlatform,
      velocity: deliveredStoryPoints,
      completionRate,
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints,
      storyPointsStatus: coverage.status,
      storyPointsComplete: coverage.complete,
      ticketsWithStoryPoints: coverage.knownTicketCount,
      ticketsMissingStoryPoints: coverage.missingTicketCount,
      emptyCompletionAsZero: options.emptyCompletionAsZero === true,
      ticketsToDo: countStatus('To Do'),
      ticketsInProgress: countStatus('In Progress'),
      ticketsTesting: countStatus('Testing'),
      ticketsDone: countStatus('Done'),
      ticketsBlocked: countStatus('Blocked'),
      openBugs: scopedBugs.filter((bug) => bug.status !== 'Closed').length,
      fixedBugs: scopedBugs.filter((bug) => bug.status === 'Closed').length,
      criticalBugs: scopedBugs.some((bug) => bug.status !== 'Closed' && bug.source === 'jira' && !bug.severity)
        ? null
        : scopedBugs.filter((bug) => bug.status !== 'Closed' && bug.severity === 'Critical').length,
      totalBugs: scopedBugs.length,
      totalTickets: scopedTickets.length,
    });
  }

  function calculateByPlatform(sprint, tickets, bugs, options = {}) {
    return Object.freeze({
      All: calculateSprint(sprint, tickets, bugs, 'All', options),
      Web: calculateSprint(sprint, tickets, bugs, 'Web', options),
      Mobile: calculateSprint(sprint, tickets, bugs, 'Mobile', options),
    });
  }

  function calculateCompletion(delivered, planned) {
    const deliveredValue = finiteNumberOrNull(delivered);
    const plannedValue = finiteNumberOrNull(planned);
    if (deliveredValue === null || plannedValue === null || plannedValue <= 0) return null;
    return percentage(deliveredValue, plannedValue);
  }

  function calculateBlockage(blocked, totalTickets, options = {}) {
    if (options.requireTickets && (finiteNumberOrNull(blocked) === null
      || finiteNumberOrNull(totalTickets) === null || Number(totalTickets) <= 0)) return null;
    return percentage(blocked, totalTickets);
  }

  function calculateQuality(openBugs, totalTickets, options = {}) {
    // A Live ratio needs a non-empty denominator; retain the legacy Mock convention.
    if (options.requireTickets && (finiteNumberOrNull(openBugs) === null
      || finiteNumberOrNull(totalTickets) === null || Number(totalTickets) <= 0)) return null;
    return Math.max(0, 100 - percentage(openBugs, totalTickets));
  }

  function calculateDeliveryReliability(metric) {
    const completionRate = finiteNumberOrNull(metric?.completionRate);
    if (completionRate === null) return null;
    const blockageRate = calculateBlockage(metric?.ticketsBlocked, metric?.totalTickets);
    const qualityRate = calculateQuality(metric?.openBugs, metric?.totalTickets);
    return Math.round((completionRate * 0.5) + ((100 - blockageRate) * 0.3) + (qualityRate * 0.2));
  }

  return Object.freeze({
    calculateSprint,
    calculateByPlatform,
    selectScopedItems,
    calculateCompletion,
    calculateBlockage,
    calculateQuality,
    calculateDeliveryReliability,
  });
}));
