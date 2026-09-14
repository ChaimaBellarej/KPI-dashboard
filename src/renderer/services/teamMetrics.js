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

function addTicketDisplayData(data, tickets) {
  const sprintNames = new Map(data.sprints.map((sprint) => [String(sprint.id), sprint.name || sprint.id]));
  return tickets.map((ticket) => {
    const names = (ticket.sprintIds || []).map((id) => sprintNames.get(String(id))).filter(Boolean);
    return Object.freeze({ ...ticket, sprintLabel: names.length ? names.join(' · ') : ticket.sprint || 'Indisponible' });
  });
}

function buildRealSprintBreakdown(data, context, linkedTickets, scopedTickets, username) {
  const sprintNames = new Map(data.sprints.map((sprint) => [String(sprint.id), sprint.name || sprint.id]));
  return context.sprintIds.map((sprintId) => {
    const tickets = linkedTickets.filter((ticket) => (ticket.sprintIds || []).map(String).includes(String(sprintId)));
    const activityTickets = scopedTickets.filter((ticket) => (ticket.sprintIds || []).map(String).includes(String(sprintId)));
    const done = tickets.filter((ticket) => ticket.status === 'Done');
    const assignedPoints = sum(tickets, 'points');
    const deliveredPoints = sum(done, 'points');
    const authoredCommits = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.authoredCommits || [])
      .filter((commit) => sameUser(commit.author, username)), (commit) => commit.sha);
    const mergeCommits = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.mergeCommits || [])
      .filter((commit) => sameUser(commit.author, username)), (commit) => commit.sha);
    const pullRequests = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.pullRequests || [])
      .filter((pullRequest) => sameUser(pullRequest.author, username)), (pullRequest) => pullRequest.number);
    const reviews = uniqueBy(activityTickets.flatMap((ticket) => ticket.github?.reviews || [])
      .filter((review) => sameUser(review.author, username)), (review) => review.id);
    if (!tickets.length && !authoredCommits.length && !mergeCommits.length && !pullRequests.length && !reviews.length) {
      return null;
    }
    const assigned = assignedPoints || tickets.length;
    const delivered = assignedPoints ? deliveredPoints : done.length;
    return Object.freeze({
      sprintId: String(sprintId),
      sprintName: sprintNames.get(String(sprintId)) || sprintId,
      assigned,
      delivered,
      unit: assignedPoints ? 'points' : 'tickets',
      deliveryRate: assigned ? Math.round((delivered / assigned) * 100) : 0,
      activeTickets: tickets.filter((ticket) => ticket.status !== 'Done').length,
      blockedTickets: tickets.filter((ticket) => ticket.status === 'Blocked').length,
      commits: authoredCommits.length,
      mergeCommits: mergeCommits.length,
      pullRequests: pullRequests.length,
      mergedPullRequests: pullRequests.filter((pullRequest) => pullRequest.merged).length,
      reviews: reviews.length,
      approvals: reviews.filter((review) => review.state === 'APPROVED').length,
      quality: null,
    });
  }).filter(Boolean);
}

function createRealMembers(data, context) {
  const sprintIds = new Set(context.sprintIds.map(String));
  const scopedTickets = data.tickets.filter((ticket) => {
    const ticketSprintIds = Array.isArray(ticket.sprintIds) ? ticket.sprintIds.map(String) : [];
    const sprintMatches = ticketSprintIds.some((sprintId) => sprintIds.has(sprintId));
    const epicMatches = !context.epicId || String(ticket.epicId) === String(context.epicId);
    const scopeMatches = context.scope === 'All' || ticket.platform === context.scope;
    return sprintMatches && epicMatches && scopeMatches;
  });

  return data.developers.map((developer) => {
    const username = developer.username || developer.name;
    const linkedTickets = scopedTickets.filter((ticket) => sameUser(ticket.assignee, username));
    const completedTickets = linkedTickets.filter((ticket) => ticket.status === 'Done');
    const authoredCommits = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.authoredCommits || [])
        .filter((commit) => sameUser(commit.author, username)),
      (commit) => commit.sha,
    );
    const mergeCommits = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.mergeCommits || [])
        .filter((commit) => sameUser(commit.author, username)),
      (commit) => commit.sha,
    );
    const pullRequests = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.pullRequests || [])
        .filter((pullRequest) => sameUser(pullRequest.author, username)),
      (pullRequest) => pullRequest.number,
    );
    const reviews = uniqueBy(
      scopedTickets.flatMap((ticket) => ticket.github?.reviews || [])
        .filter((review) => sameUser(review.author, username)),
      (review) => review.id,
    );
    const assignedStoryPoints = sum(linkedTickets, 'points');
    const completedStoryPoints = sum(completedTickets, 'points');
    const delivered = assignedStoryPoints ? completedStoryPoints : completedTickets.length;
    const assigned = assignedStoryPoints || linkedTickets.length;
    const blockedTickets = linkedTickets.filter((ticket) => ticket.status === 'Blocked').length;
    const platforms = developer.teamPlatforms?.length
      ? developer.teamPlatforms
      : [...new Set(linkedTickets.map((ticket) => ticket.platform).filter(Boolean))];
    const linkedBugs = data.bugs.filter((bug) => linkedTickets.some((ticket) => (
      ticket.id === bug.id || ticket.id === bug.linkedTicket
    )));

    return {
      memberId: `dev-${developer.id}`,
      category: 'development',
      categoryLabel: 'Développement',
      name: developer.name || username,
      username,
      initials: developer.initials || String(username || '?').slice(0, 2).toUpperCase(),
      role: developer.role || 'Rôle indisponible',
      teamPlatforms: platforms,
      isRealData: true,
      capacity: null,
      utilization: null,
      loadStatus: unavailableLoad(),
      qualityRate: null,
      deliveryRate: assigned ? Math.round((delivered / assigned) * 100) : 0,
      assigned,
      delivered,
      unit: assignedStoryPoints ? 'points' : 'tickets',
      jiraAssignedTickets: linkedTickets.length,
      jiraCompletedTickets: completedTickets.length,
      assignedStoryPoints,
      completedStoryPoints,
      activeTickets: linkedTickets.filter((ticket) => ticket.status !== 'Done').length,
      blockedTickets,
      authoredCommits: authoredCommits.length,
      mergeCommits: mergeCommits.length,
      pullRequests: pullRequests.length,
      mergedPullRequests: pullRequests.filter((pullRequest) => pullRequest.merged).length,
      reviews: reviews.length,
      approvals: reviews.filter((review) => review.state === 'APPROVED').length,
      bugsLinked: linkedTickets.filter((ticket) => /bug|anomalie/i.test(String(ticket.type || ''))).length,
      testsExecuted: null,
      testsSuccessRate: null,
      bugsFound: null,
      validatedBugs: null,
      linkedTickets: addTicketDisplayData(data, linkedTickets),
      linkedBugs,
      githubActivity: Object.freeze({ authoredCommits, mergeCommits, pullRequests, reviews }),
      sprintBreakdown: buildRealSprintBreakdown(data, context, linkedTickets, scopedTickets, username),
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
  if (member.isRealData) {
    if (member.blockedTickets > 0) {
      return { tone: 'warning', label: 'À surveiller', detail: `${member.blockedTickets} ticket${member.blockedTickets > 1 ? 's bloqués' : ' bloqué'}.` };
    }
    if (member.jiraAssignedTickets > 0 && member.deliveryRate < thresholds.completion.targetAt) {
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
  if (member.isRealData) {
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
  const realData = data.sources?.github === 'real';
  const allMembers = realData
    ? createRealMembers(data, context)
    : [...createMockDevelopers(data, context), ...createMockTesters(data, context)];
  return Object.freeze(allMembers
    .filter((member) => context.scope === 'All' || member.teamPlatforms.includes(context.scope))
    .map((member) => Object.freeze({
      ...member,
      attention: Object.freeze(getAttention(member)),
      recommendation: getRecommendation(member),
    })));
}

function filterTeamMembers(members, filters) {
  const query = String(filters.query || '').trim().toLowerCase();
  const metric = (value) => (value === null || value === undefined ? -1 : number(value));
  const attentionWeight = { critical: 2, warning: 1, stable: 0 };
  return members.filter((member) => {
    const text = `${member.name} ${member.username} ${member.role} ${member.categoryLabel} ${member.teamPlatforms.join(' ')}`.toLowerCase();
    return (!query || text.includes(query))
      && (filters.category === 'all' || member.category === filters.category)
      && (filters.load === 'all' || member.loadStatus.key === filters.load);
  }).sort((first, second) => {
    const values = {
      attention: [attentionWeight[first.attention.tone], attentionWeight[second.attention.tone]],
      delivery: [metric(first.deliveryRate), metric(second.deliveryRate)],
      load: [metric(first.utilization), metric(second.utilization)],
      quality: [metric(first.qualityRate), metric(second.qualityRate)],
    };
    const [firstValue, secondValue] = values[filters.sort] || values.attention;
    return secondValue - firstValue || first.name.localeCompare(second.name, 'fr');
  });
}

function buildTeamSummary(members, data, scopedTickets) {
  const capacityAvailable = data.capabilities?.teamCapacity !== false;
  const attentionCount = members.filter((member) => member.attention.tone !== 'stable').length;
  const overloadedCount = members.filter((member) => member.loadStatus.key === 'overloaded').length;
  const averageLoad = capacityAvailable && members.length
    ? Math.round(sum(members, 'utilization') / members.length)
    : null;
  return Object.freeze({
    members: members.length,
    developers: members.filter((member) => member.category === 'development').length,
    testers: members.filter((member) => member.category === 'qa').length,
    averageLoad,
    attentionCount,
    overloadedCount,
    unassignedTickets: scopedTickets.filter((ticket) => !ticket.assignee || ticket.assignee === 'Non assigné').length,
  });
}

function getScopedTickets(data, context) {
  if (data.source !== 'jira') return data.tickets;
  const sprintIds = new Set(context.sprintIds.map(String));
  return data.tickets.filter((ticket) => (
    (ticket.sprintIds || []).map(String).some((id) => sprintIds.has(id))
    && (!context.epicId || String(ticket.epicId) === String(context.epicId))
    && (context.scope === 'All' || ticket.platform === context.scope)
  ));
}

export { buildTeamMembers, buildTeamSummary, filterTeamMembers, getScopedTickets };
