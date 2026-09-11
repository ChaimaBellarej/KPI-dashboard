(function initializeKpiCalculator(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KpiCalculator = api;
}(typeof window !== 'undefined' ? window : null, function createKpiCalculator() {
  const VALID_STATUSES = Object.freeze(['To Do', 'In Progress', 'Testing', 'Done', 'Blocked']);
  const VALID_PLATFORMS = Object.freeze(['All', 'Web', 'Mobile']);

  const number = (value) => Number(value || 0);

  function percentage(value, total) {
    const denominator = number(total);
    return denominator ? Math.round((number(value) / denominator) * 100) : 0;
  }

  function normalizePlatform(platform) {
    const value = String(platform || 'All').trim().toLowerCase();
    return VALID_PLATFORMS.find((item) => item.toLowerCase() === value) || null;
  }

  function belongsToSprint(item, sprintId) {
    const linkedIds = Array.isArray(item.sprintIds)
      ? item.sprintIds.map(String)
      : item.sprintId !== undefined && item.sprintId !== null
        ? [String(item.sprintId)]
        : [];
    return linkedIds.length ? linkedIds.includes(String(sprintId)) : true;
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
      belongsToSprint(item, sprintId)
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

    const plannedStoryPoints = scopedTickets.reduce((total, ticket) => total + number(ticket.points), 0);
    const deliveredStoryPoints = scopedTickets
      .filter((ticket) => ticket.status === 'Done')
      .reduce((total, ticket) => total + number(ticket.points), 0);
    const remainingStoryPoints = Math.max(plannedStoryPoints - deliveredStoryPoints, 0);
    const completionRate = percentage(deliveredStoryPoints, plannedStoryPoints);
    const countStatus = (status) => scopedTickets.filter((ticket) => ticket.status === status).length;

    return Object.freeze({
      platform: selectedPlatform,
      velocity: deliveredStoryPoints,
      completionRate,
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints,
      ticketsToDo: countStatus('To Do'),
      ticketsInProgress: countStatus('In Progress'),
      ticketsTesting: countStatus('Testing'),
      ticketsDone: countStatus('Done'),
      ticketsBlocked: countStatus('Blocked'),
      openBugs: scopedBugs.filter((bug) => bug.status !== 'Closed').length,
      fixedBugs: scopedBugs.filter((bug) => bug.status === 'Closed').length,
      criticalBugs: scopedBugs.filter((bug) => bug.status !== 'Closed' && bug.severity === 'Critical').length,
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
    return percentage(delivered, planned);
  }

  function calculateBlockage(blocked, totalTickets) {
    return percentage(blocked, totalTickets);
  }

  function calculateQuality(openBugs, totalTickets) {
    return Math.max(0, 100 - percentage(openBugs, totalTickets));
  }

  function calculateDeliveryReliability(metric) {
    const completionRate = number(metric?.completionRate);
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
