(function createSprintKpiService() {
  const VALID_STATUSES = ['To Do', 'In Progress', 'Testing', 'Done', 'Blocked'];
  const VALID_PLATFORMS = ['All', 'Web', 'Mobile'];

  function countByStatus(tickets, status) {
    return tickets.filter((ticket) => ticket.status === status).length;
  }

  function sumPoints(tickets, predicate) {
    return tickets.filter(predicate).reduce((total, ticket) => total + Number(ticket.points || 0), 0);
  }

  function normalizePlatform(platform) {
    const value = String(platform || 'All').trim().toLowerCase();
    return VALID_PLATFORMS.find((item) => item.toLowerCase() === value) || null;
  }

  function calculate(sprint, tickets, bugs, platform = 'All') {
    if (!sprint || !Array.isArray(tickets) || !Array.isArray(bugs)) {
      throw new TypeError('SprintKpiService attend un sprint, des tickets et des bugs valides.');
    }

    const selectedPlatform = normalizePlatform(platform);
    if (!selectedPlatform) {
      throw new Error(`Plateforme non reconnue : ${platform}`);
    }

    const scopedTickets = selectedPlatform === 'All'
      ? tickets
      : tickets.filter((ticket) => ticket.platform === selectedPlatform);
    const scopedBugs = selectedPlatform === 'All'
      ? bugs
      : bugs.filter((bug) => bug.platform === selectedPlatform);

    const unknownStatus = scopedTickets.find((ticket) => !VALID_STATUSES.includes(ticket.status));
    if (unknownStatus) {
      throw new Error(`Statut de ticket non reconnu : ${unknownStatus.status}`);
    }

    const plannedStoryPoints = sumPoints(scopedTickets, () => true);
    const deliveredStoryPoints = sumPoints(scopedTickets, (ticket) => ticket.status === 'Done');
    const remainingStoryPoints = Math.max(plannedStoryPoints - deliveredStoryPoints, 0);
    const completionRate = plannedStoryPoints > 0 ? Math.round((deliveredStoryPoints / plannedStoryPoints) * 100) : 0;

    return Object.freeze({
      platform: selectedPlatform,
      velocity: deliveredStoryPoints,
      completionRate,
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints,
      ticketsToDo: countByStatus(scopedTickets, 'To Do'),
      ticketsInProgress: countByStatus(scopedTickets, 'In Progress'),
      ticketsTesting: countByStatus(scopedTickets, 'Testing'),
      ticketsDone: countByStatus(scopedTickets, 'Done'),
      ticketsBlocked: countByStatus(scopedTickets, 'Blocked'),
      openBugs: scopedBugs.filter((bug) => bug.status !== 'Closed').length,
      fixedBugs: scopedBugs.filter((bug) => bug.status === 'Closed').length,
      criticalBugs: scopedBugs.filter((bug) => bug.status !== 'Closed' && bug.severity === 'Critical').length,
      totalBugs: scopedBugs.length,
      totalTickets: scopedTickets.length,
    });
  }

  function calculateByPlatform(sprint, tickets, bugs) {
    return Object.freeze({
      All: calculate(sprint, tickets, bugs, 'All'),
      Web: calculate(sprint, tickets, bugs, 'Web'),
      Mobile: calculate(sprint, tickets, bugs, 'Mobile'),
    });
  }

  window.SprintKpiService = Object.freeze({ calculate, calculateByPlatform });
}());
