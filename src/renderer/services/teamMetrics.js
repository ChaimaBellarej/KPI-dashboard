import '../../shared/kpiCalculator.js';
import '../../shared/kpiThresholdRules.js';
import '../../services/kpiThresholdService.js';
import '../../services/performanceKpiService.js';

function getPerformanceService() {
  const service = globalThis.PerformanceKpiService;
  if (!service?.calculateUtilization || !service?.classifyLoad) {
    throw new Error('Le service KPI partagé est indisponible.');
  }
  return service;
}

function number(value) {
  return Number(value || 0);
}

function sum(items, key) {
  return items.reduce((total, item) => total + number(item?.[key]), 0);
}

function ticketPoints(ticket) {
  const value = ticket?.points ?? ticket?.storyPoints;
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
    ? Number(value)
    : null;
}

function storyPointSummary(tickets) {
  const values = tickets.map(ticketPoints);
  const complete = values.every((value) => value !== null);
  return Object.freeze({
    complete,
    total: complete ? values.reduce((total, value) => total + value, 0) : null,
  });
}

function sameUser(left, right) {
  return Boolean(left && right) && String(left).toLowerCase() === String(right).toLowerCase();
}

function uniqueBy(items, getKey) {
  const values = new Map();
  items.forEach((item) => {
    const key = getKey(item);
    if (key !== null && key !== undefined && !values.has(String(key))) values.set(String(key), item);
  });
  return [...values.values()];
}

function unavailableLoad() {
  return Object.freeze({ key: 'unavailable', label: 'Indisponible' });
}

function getTeamViewCapabilities(data) {
  const live = data?.source === 'jira' || data?.sources?.jira === 'real';
  return Object.freeze({
    live,
    capacity: live ? data?.capabilities?.teamCapacity === true : true,
    quality: live ? data?.capabilities?.teamQuality === true : true,
    qa: live ? data?.capabilities?.qaMetrics === true : true,
    roles: live ? data?.capabilities?.teamRoles === true : true,
    githubCollective: data?.capabilities?.github === true || data?.sources?.github === 'real',
  });
}

function addTicketDisplayData(data, tickets) {
  const sprintNames = new Map(data.sprints.map((sprint) => [String(sprint.id), sprint.name || sprint.id]));
  return tickets.map((ticket) => {
    const names = (ticket.sprintIds || []).map((id) => sprintNames.get(String(id))).filter(Boolean);
    return Object.freeze({ ...ticket, sprintLabel: names.length ? names.join(' · ') : ticket.sprint || 'Indisponible' });
  });
}

function buildRealSprintBreakdown(data, context, linkedTickets, scopedTickets, username) {
  const githubMetricsAvailable = Boolean(username);
  const sprintNames = new Map(data.sprints.map((sprint) => [String(sprint.id), sprint.name || sprint.id]));
  return context.sprintIds.map((sprintId) => {
    const tickets = linkedTickets.filter((ticket) => (ticket.sprintIds || []).map(String).includes(String(sprintId)));
    const activityTickets = scopedTickets.filter((ticket) => (ticket.sprintIds || []).map(String).includes(String(sprintId)));
    const done = tickets.filter((ticket) => ticket.status === 'Done');
    const pointSummary = storyPointSummary(tickets);
    const assignedPoints = pointSummary.total;
    const deliveredPoints = pointSummary.complete ? done.reduce((total, ticket) => total + ticketPoints(ticket), 0) : null;
    const authoredCommits = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.authoredCommits || [])
      .filter((commit) => sameUser(commit.authorLogin, username)), (commit) => commit.sha);
    const mergeCommits = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.mergeCommits || [])
      .filter((commit) => sameUser(commit.authorLogin, username)), (commit) => commit.sha);
    const pullRequests = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.pullRequests || [])
      .filter((pullRequest) => sameUser(pullRequest.authorLogin, username)), (pullRequest) => pullRequest.number);
    const reviews = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.reviews || [])
      .filter((review) => sameUser(review.authorLogin, username)), (review) => review.id);
    if (!tickets.length && !authoredCommits.length && !mergeCommits.length && !pullRequests.length && !reviews.length) {
      return null;
    }
    const assigned = pointSummary.complete ? assignedPoints : tickets.length;
    const delivered = pointSummary.complete ? deliveredPoints : done.length;
    return Object.freeze({
      sprintId: String(sprintId),
      sprintName: sprintNames.get(String(sprintId)) || sprintId,
      assigned,
      delivered,
      unit: pointSummary.complete ? 'points' : 'tickets',
      deliveryRate: assigned > 0 ? Math.round((delivered / assigned) * 100) : null,
      storyPointsComplete: pointSummary.complete,
      activeTickets: tickets.filter((ticket) => ticket.status !== 'Done').length,
      blockedTickets: tickets.filter((ticket) => ticket.status === 'Blocked').length,
      commits: githubMetricsAvailable ? authoredCommits.length : null,
      mergeCommits: githubMetricsAvailable ? mergeCommits.length : null,
      pullRequests: githubMetricsAvailable ? pullRequests.length : null,
      mergedPullRequests: githubMetricsAvailable
        ? pullRequests.filter((pullRequest) => pullRequest.merged).length
        : null,
      reviews: githubMetricsAvailable ? reviews.length : null,
      approvals: githubMetricsAvailable
        ? reviews.filter((review) => review.state === 'APPROVED').length
        : null,
      quality: null,
    });
  }).filter(Boolean);
}

function ticketsInTeamContext(data, context) {
  const sprintIds = new Set(context.sprintIds.map(String));
  return data.tickets.filter((ticket) => {
    const ticketSprintIds = Array.isArray(ticket.sprintIds) ? ticket.sprintIds.map(String) : [];
    const sprintMatches = ticketSprintIds.some((sprintId) => sprintIds.has(sprintId));
    const epicMatches = !context.epicId || String(ticket.epicId) === String(context.epicId);
    const scopeMatches = context.scope === 'All' || ticket.platform === context.scope;
    return sprintMatches && epicMatches && scopeMatches;
  });
}

function createTicketMembers(data, context, scopedTickets = ticketsInTeamContext(data, context)) {
  return data.developers.map((developer) => {
    const githubLogin = developer.githubLogin || developer.username || null;
    const githubMetricsAvailable = Boolean(githubLogin);
    const linkedTickets = developer.jiraAccountId
      ? scopedTickets.filter((ticket) => ticket.assigneeId === developer.jiraAccountId)
      : [];
    const completedTickets = linkedTickets.filter((ticket) => ticket.status === 'Done');
    const authoredCommits = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.authoredCommits || [])
        .filter((commit) => sameUser(commit.authorLogin, githubLogin)),
      (commit) => commit.sha,
    );
    const mergeCommits = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.mergeCommits || [])
        .filter((commit) => sameUser(commit.authorLogin, githubLogin)),
      (commit) => commit.sha,
    );
    const pullRequests = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.pullRequests || [])
        .filter((pullRequest) => sameUser(pullRequest.authorLogin, githubLogin)),
      (pullRequest) => pullRequest.number,
    );
    const reviews = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.reviews || [])
        .filter((review) => sameUser(review.authorLogin, githubLogin)),
      (review) => review.id,
    );
    const pointSummary = storyPointSummary(linkedTickets);
    const assignedStoryPoints = pointSummary.total;
    const completedStoryPoints = pointSummary.complete
      ? completedTickets.reduce((total, ticket) => total + ticketPoints(ticket), 0)
      : null;
    const delivered = pointSummary.complete ? completedStoryPoints : completedTickets.length;
    const assigned = pointSummary.complete ? assignedStoryPoints : linkedTickets.length;
    const blockedTickets = linkedTickets.filter((ticket) => ticket.status === 'Blocked').length;
    const platforms = developer.teamPlatforms?.length
      ? developer.teamPlatforms
      : [...new Set(linkedTickets.map((ticket) => ticket.platform).filter(Boolean))];
    const linkedBugs = data.bugs.filter((bug) => linkedTickets.some((ticket) => (
      ticket.id === bug.id || ticket.id === bug.linkedTicket
    )));

    return {
      memberId: `dev-${developer.id}`,
      category: 'member',
      categoryLabel: 'Membre Jira',
      name: developer.name || githubLogin || 'Membre Jira',
      username: githubLogin || '',
      initials: developer.initials || String(developer.name || githubLogin || '?').slice(0, 2).toUpperCase(),
      role: null,
      teamPlatforms: platforms,
      isRealData: data.source === 'jira' || data.sources?.jira === 'real',
      githubMetricsAvailable,
      capacity: null,
      utilization: null,
      loadStatus: unavailableLoad(),
      qualityRate: null,
      deliveryRate: assigned > 0 ? Math.round((delivered / assigned) * 100) : null,
      assigned,
      delivered,
      unit: pointSummary.complete ? 'points' : 'tickets',
      jiraAssignedTickets: linkedTickets.length,
      jiraCompletedTickets: completedTickets.length,
      assignedStoryPoints,
      completedStoryPoints,
      activeTickets: linkedTickets.filter((ticket) => ticket.status !== 'Done').length,
      blockedTickets,
      authoredCommits: githubMetricsAvailable ? authoredCommits.length : null,
      mergeCommits: githubMetricsAvailable ? mergeCommits.length : null,
      pullRequests: githubMetricsAvailable ? pullRequests.length : null,
      mergedPullRequests: githubMetricsAvailable
        ? pullRequests.filter((pullRequest) => pullRequest.merged).length
        : null,
      reviews: githubMetricsAvailable ? reviews.length : null,
      approvals: githubMetricsAvailable
        ? reviews.filter((review) => review.state === 'APPROVED').length
        : null,
      bugsLinked: linkedTickets.filter((ticket) => /bug|anomalie/i.test(String(ticket.type || ''))).length,
      testsExecuted: null,
      testsSuccessRate: null,
      bugsFound: null,
      validatedBugs: null,
      linkedTickets: addTicketDisplayData(data, linkedTickets),
      linkedBugs,
      githubActivity: Object.freeze({ authoredCommits, mergeCommits, pullRequests, reviews }),
      sprintBreakdown: buildRealSprintBreakdown(data, context, linkedTickets, scopedTickets, githubLogin),
    };
  }).filter((member) => (
    member.jiraAssignedTickets > 0
    || member.authoredCommits > 0
    || member.pullRequests > 0
    || member.reviews > 0
  ));
}

function createMockDevelopers(data, context) {
  const service = getPerformanceService();
  const sprintNames = new Map(data.sprints.map((sprint) => [String(sprint.id), sprint.name]));
  const includesCurrent = context.sprintIds.includes(String(data.currentSprint?.id));

  return data.developers.map((developer) => {
    const breakdown = context.sprintIds.map((sprintId) => {
      const historical = data.teamSprintStats?.[sprintId]?.developers?.[developer.id];
      const fallback = String(sprintId) === String(data.currentSprint?.id) ? {
        capacity: developer.capacityPoints,
        assigned: developer.assignedPoints,
        delivered: developer.deliveredPoints,
        activeTickets: developer.activeTickets,
        blockedTickets: data.tickets.filter((ticket) => ticket.assignee === developer.name && ticket.status === 'Blocked').length,
        commits: developer.commits,
        pullRequests: developer.pullRequests,
        bugsLinked: data.bugs.filter((bug) => (bug.assignee === developer.name || bug.reporter === developer.name) && bug.status !== 'Closed').length,
        quality: developer.codeQuality,
      } : null;
      const stats = historical || fallback;
      return stats ? {
        sprintId: String(sprintId),
        sprintName: sprintNames.get(String(sprintId)) || sprintId,
        unit: 'points',
        deliveryRate: number(stats.assigned) ? Math.round((number(stats.delivered) / number(stats.assigned)) * 100) : 0,
        mergeCommits: null,
        mergedPullRequests: null,
        reviews: null,
        approvals: null,
        ...stats,
      } : null;
    }).filter(Boolean);
    const capacity = sum(breakdown, 'capacity');
    const assigned = sum(breakdown, 'assigned');
    const delivered = sum(breakdown, 'delivered');
    const utilization = service.calculateUtilization(assigned, capacity);
    const linkedTickets = includesCurrent
      ? data.tickets.filter((ticket) => ticket.assignee === developer.name && (context.scope === 'All' || ticket.platform === context.scope))
      : [];
    const completedTickets = linkedTickets.filter((ticket) => ticket.status === 'Done');
    const qualityRate = breakdown.length ? Math.round(sum(breakdown, 'quality') / breakdown.length) : number(developer.codeQuality);
    const linkedBugs = includesCurrent
      ? data.bugs.filter((bug) => (bug.assignee === developer.name || bug.reporter === developer.name) && (context.scope === 'All' || bug.platform === context.scope))
      : [];

    return {
      memberId: `dev-${developer.id}`,
      category: 'development',
      categoryLabel: 'Développement',
      name: developer.name,
      username: developer.username || developer.name,
      initials: developer.initials,
      role: developer.role,
      teamPlatforms: developer.teamPlatforms || [],
      isRealData: false,
      capacity,
      utilization,
      loadStatus: service.classifyLoad(utilization),
      qualityRate,
      deliveryRate: assigned ? Math.round((delivered / assigned) * 100) : 0,
      assigned,
      delivered,
      unit: 'points',
      jiraAssignedTickets: includesCurrent ? linkedTickets.length : null,
      jiraCompletedTickets: includesCurrent ? completedTickets.length : null,
      assignedStoryPoints: assigned,
      completedStoryPoints: delivered,
      activeTickets: sum(breakdown, 'activeTickets'),
      blockedTickets: sum(breakdown, 'blockedTickets'),
      authoredCommits: sum(breakdown, 'commits'),
      mergeCommits: null,
      pullRequests: sum(breakdown, 'pullRequests'),
      mergedPullRequests: null,
      reviews: includesCurrent ? number(developer.reviews) : null,
      approvals: null,
      bugsLinked: sum(breakdown, 'bugsLinked'),
      testsExecuted: null,
      testsSuccessRate: null,
      bugsFound: null,
      validatedBugs: null,
      linkedTickets: addTicketDisplayData(data, linkedTickets),
      linkedBugs,
      githubActivity: Object.freeze({ authoredCommits: [], mergeCommits: [], pullRequests: [], reviews: [] }),
      sprintBreakdown: breakdown,
    };
  });
}

function createMockTesters(data, context) {
  const service = getPerformanceService();
  const includesCurrent = context.sprintIds.includes(String(data.currentSprint?.id));

  return data.testers.map((tester) => {
    const breakdown = context.sprintIds.map((sprintId) => {
      const historical = data.teamSprintStats?.[sprintId]?.testers?.[tester.id];
      const fallback = String(sprintId) === String(data.currentSprint?.id) ? {
        capacity: tester.capacityTests,
        assigned: tester.plannedTests,
        delivered: tester.testsExecuted,
        activeTickets: tester.activeTickets,
        blockedTickets: 0,
        validatedBugs: tester.validatedBugs,
        bugsFound: tester.bugsFound,
        successRate: tester.successRate,
      } : null;
      const stats = historical || fallback;
      return stats ? {
        sprintId: String(sprintId),
        sprintName: data.sprints.find((sprint) => String(sprint.id) === String(sprintId))?.name || sprintId,
        unit: 'tests',
        deliveryRate: number(stats.assigned) ? Math.round((number(stats.delivered) / number(stats.assigned)) * 100) : 0,
        ...stats,
      } : null;
    }).filter(Boolean);
    const capacity = sum(breakdown, 'capacity');
    const assigned = sum(breakdown, 'assigned');
    const delivered = sum(breakdown, 'delivered');
    const utilization = service.calculateUtilization(assigned, capacity);
    const successWeight = breakdown.reduce((total, sprint) => (
      total + (number(sprint.successRate) * Math.max(number(sprint.delivered), 1))
    ), 0);
    const linkedTickets = includesCurrent
      ? data.tickets.filter((ticket) => (ticket.assignee === tester.name || ticket.reporter === tester.name) && (context.scope === 'All' || ticket.platform === context.scope))
      : [];
    const completedTickets = linkedTickets.filter((ticket) => ticket.status === 'Done');
    const linkedBugs = includesCurrent
      ? data.bugs.filter((bug) => (bug.assignee === tester.name || bug.reporter === tester.name) && (context.scope === 'All' || bug.platform === context.scope))
      : [];

    return {
      memberId: `qa-${tester.id}`,
      category: 'qa',
      categoryLabel: 'Testeurs / QA',
      name: tester.name,
      username: tester.username || tester.name,
      initials: tester.initials,
      role: tester.role,
      teamPlatforms: tester.teamPlatforms || [],
      isRealData: false,
      capacity,
      utilization,
      loadStatus: service.classifyLoad(utilization),
      qualityRate: delivered ? Math.round(successWeight / delivered) : number(tester.successRate),
      deliveryRate: assigned ? Math.round((delivered / assigned) * 100) : 0,
      assigned,
      delivered,
      unit: 'tests',
      jiraAssignedTickets: includesCurrent ? linkedTickets.length : null,
      jiraCompletedTickets: includesCurrent ? completedTickets.length : null,
      assignedStoryPoints: null,
      completedStoryPoints: null,
      activeTickets: sum(breakdown, 'activeTickets'),
      blockedTickets: sum(breakdown, 'blockedTickets'),
      authoredCommits: null,
      mergeCommits: null,
      pullRequests: null,
      mergedPullRequests: null,
      reviews: null,
      approvals: null,
      bugsLinked: null,
      testsExecuted: delivered,
      testsSuccessRate: delivered ? Math.round(successWeight / delivered) : number(tester.successRate),
      bugsFound: sum(breakdown, 'bugsFound'),
      validatedBugs: sum(breakdown, 'validatedBugs'),
      linkedTickets: addTicketDisplayData(data, linkedTickets),
      linkedBugs,
      githubActivity: Object.freeze({ authoredCommits: [], mergeCommits: [], pullRequests: [], reviews: [] }),
      sprintBreakdown: breakdown,
    };
  });
}

function getAttention(member) {
  const service = getPerformanceService();
  const thresholds = service.getThresholds();
  if (member.category === 'member') {
    if (member.blockedTickets > 0) {
      return { tone: 'warning', label: 'À surveiller', detail: `${member.blockedTickets} ticket${member.blockedTickets > 1 ? 's bloqués' : ' bloqué'}.` };
    }
    if (member.jiraAssignedTickets > 0 && member.deliveryRate === null) {
      return { tone: 'unavailable', label: 'Indisponible', detail: 'Le taux de livraison ne peut pas être calculé avec un total planifié nul.' };
    }
    if (member.jiraAssignedTickets > 0 && member.deliveryRate !== null && member.deliveryRate < thresholds.completion.targetAt) {
      return { tone: 'warning', label: 'À surveiller', detail: `${member.jiraCompletedTickets} / ${member.jiraAssignedTickets} tickets terminés.` };
    }
    return { tone: 'stable', label: 'Stable', detail: 'Aucun blocage détecté dans les tickets sélectionnés.' };
  }
  if (member.loadStatus.key === 'overloaded') {
    return { tone: 'critical', label: 'Critique', detail: `Charge à ${member.utilization} % de la capacité.` };
  }
  if (member.blockedTickets > 0) {
    return { tone: 'warning', label: 'À surveiller', detail: `${member.blockedTickets} ticket${member.blockedTickets > 1 ? 's bloqués' : ' bloqué'}.` };
  }
  if (member.loadStatus.key === 'high') {
    return { tone: 'warning', label: 'À surveiller', detail: 'La charge laisse peu de marge.' };
  }
  const qualityStatus = service.classifyQuality(member.qualityRate);
  if (qualityStatus.key === 'critical') {
    return { tone: 'critical', label: 'Critique', detail: `Qualité à ${member.qualityRate} %.` };
  }
  if (qualityStatus.key === 'watch' || member.deliveryRate < thresholds.completion.targetAt) {
    return { tone: 'warning', label: 'À surveiller', detail: `Livraison à ${member.deliveryRate} %.` };
  }
  return { tone: 'stable', label: 'Stable', detail: 'Livraison, charge et qualité maîtrisées.' };
}

function getRecommendation(member) {
  if (member.category === 'member') {
    if (member.blockedTickets > 0) return 'Traiter le ticket bloqué avant de poursuivre le périmètre.';
    if (member.activeTickets > 0) return 'Suivre les tickets Jira encore en cours sur le périmètre sélectionné.';
    return 'Aucune action prioritaire détectée dans les sources disponibles.';
  }
  if (member.loadStatus.key === 'overloaded') {
    return member.category === 'qa'
      ? 'Décaler une campagne non critique ou répartir les validations.'
      : 'Rééquilibrer une partie du périmètre vers un membre disponible.';
  }
  if (member.blockedTickets > 0) return 'Lever le blocage avant d’ajouter un nouveau ticket.';
  if (member.loadStatus.key === 'high') return 'Préserver une marge pour les imprévus de fin de sprint.';
  return member.category === 'qa'
    ? 'Capacité QA adaptée au volume de tests planifié.'
    : 'Charge compatible avec la capacité déclarée.';
}

function buildTeamMembers(data, context) {
  const realData = data.source === 'jira' || data.sources?.jira === 'real';
  const allMembers = realData
    ? createTicketMembers(data, context)
    : [...createMockDevelopers(data, context), ...createMockTesters(data, context)];
  return Object.freeze(allMembers
    .filter((member) => context.scope === 'All' || member.teamPlatforms.includes(context.scope))
    .map((member) => Object.freeze({
      ...member,
      attention: Object.freeze(getAttention(member)),
      recommendation: getRecommendation(member),
    })));
}

function filterTeamMembers(members, filters, capabilities = { roles: true, capacity: true, quality: true }) {
  const query = String(filters.query || '').trim().toLowerCase();
  const metric = (value) => (value === null || value === undefined ? -1 : number(value));
  const attentionWeight = { critical: 2, warning: 1, stable: 0, unavailable: -1 };
  return members.filter((member) => {
    const text = `${member.name} ${member.username} ${member.role} ${member.categoryLabel} ${member.teamPlatforms.join(' ')}`.toLowerCase();
    return (!query || text.includes(query))
      && (!capabilities.roles || filters.category === 'all' || member.category === filters.category)
      && (!capabilities.capacity || filters.load === 'all' || member.loadStatus.key === filters.load);
  }).sort((first, second) => {
    const values = {
      attention: [attentionWeight[first.attention.tone], attentionWeight[second.attention.tone]],
      delivery: [metric(first.deliveryRate), metric(second.deliveryRate)],
      load: [metric(first.utilization), metric(second.utilization)],
      quality: [metric(first.qualityRate), metric(second.qualityRate)],
    };
    const requestedSort = (filters.sort === 'load' && !capabilities.capacity)
      || (filters.sort === 'quality' && !capabilities.quality)
      ? 'attention'
      : filters.sort;
    const [firstValue, secondValue] = values[requestedSort] || values.attention;
    return secondValue - firstValue || first.name.localeCompare(second.name, 'fr');
  });
}

function buildTeamSummary(members, data, scopedTickets, capabilities = getTeamViewCapabilities(data)) {
  const capacityAvailable = capabilities.capacity;
  const attentionCount = members.filter((member) => ['warning', 'critical'].includes(member.attention.tone)).length;
  const overloadedCount = members.filter((member) => member.loadStatus.key === 'overloaded').length;
  const averageLoad = capacityAvailable && members.length
    ? Math.round(sum(members, 'utilization') / members.length)
    : null;
  return Object.freeze({
    members: members.length,
    developers: members.filter((member) => member.category === 'development').length,
    testers: members.filter((member) => member.category === 'qa').length,
    jiraMembers: members.filter((member) => member.category === 'member').length,
    averageLoad,
    attentionCount,
    overloadedCount,
    unassignedTickets: scopedTickets.filter((ticket) => !ticket.assignee || ticket.assignee === 'Non assigné').length,
  });
}

function getScopedTickets(data, context) {
  if (data.source !== 'jira') return data.tickets;
  return ticketsInTeamContext(data, context);
}

// Only the Team screen previews the Live contract. Shared Mock reports keep their original fixtures.
function getTeamPageData(data, context) {
  const capabilities = getTeamViewCapabilities(data);
  if (data.source !== 'mock') {
    return { capabilities, members: buildTeamMembers(data, context), tickets: getScopedTickets(data, context) };
  }
  // The demo tickets identify assignees by fixture name, not by Jira account or GitHub login.
  const tickets = ticketsInTeamContext(data, context).map((ticket) => ({
    ...ticket,
    assigneeId: ticket.assignee && ticket.assignee !== 'Non assigné' ? `mock:${ticket.assignee}` : null,
  }));
  const assignees = new Map(tickets.filter((ticket) => ticket.assigneeId)
    .map((ticket) => [ticket.assigneeId, ticket.assignee]));
  const developers = [...assignees].map(([id, name]) => ({ id, jiraAccountId: id, name }));
  const bugs = tickets.filter((ticket) => /bug|anomalie/i.test(ticket.type || ''))
    .map((ticket) => ({ id: ticket.id, title: ticket.title, status: ticket.status === 'Done' ? 'Closed' : 'Open' }));
  const members = createTicketMembers({ ...data, developers, bugs }, context, tickets)
    .map((member) => ({ ...member, attention: getAttention(member), recommendation: getRecommendation(member) }));
  return {
    capabilities: { ...capabilities, simulated: true, capacity: false, quality: false, qa: false, roles: false },
    tickets, members,
  };
}

// Collective linked activity does not depend on identifying individual Jira users.
function buildScopedGithubSummary(data, context) {
  const keys = ['authoredCommits', 'mergeCommits', 'pullRequests', 'mergedPullRequests', 'reviews', 'approvals'];
  if (data.capabilities?.github !== true) return Object.freeze(Object.fromEntries(keys.map((key) => [key, null])));
  const tickets = getScopedTickets(data, context);
  const commits = uniqueBy(tickets.flatMap((ticket) => ticket.github?.authoredCommits || []), (item) => item.sha);
  const merges = uniqueBy(tickets.flatMap((ticket) => ticket.github?.mergeCommits || []), (item) => item.sha);
  const prs = uniqueBy(tickets.flatMap((ticket) => ticket.github?.pullRequests || []), (item) => item.number ?? item.id);
  const reviews = uniqueBy(tickets.flatMap((ticket) => ticket.github?.reviews || []), (item) => item.id);
  return Object.freeze({
    authoredCommits: commits.length,
    mergeCommits: merges.length,
    pullRequests: prs.length,
    mergedPullRequests: prs.filter((item) => item.merged).length,
    reviews: reviews.length,
    approvals: reviews.filter((item) => item.state === 'APPROVED').length,
  });
}

export {
  getTeamPageData,
  buildTeamMembers,
  buildTeamSummary,
  filterTeamMembers,
  getScopedTickets,
  getTeamViewCapabilities,
  buildScopedGithubSummary,
};
