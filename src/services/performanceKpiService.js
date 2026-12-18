(function createPerformanceKpiService() {
  const DEFAULT_THRESHOLDS = Object.freeze({
    completion: Object.freeze({ riskBelow: 75, targetAt: 85 }),
    blockage: Object.freeze({ criticalAbove: 8 }),
    load: Object.freeze({ overloadedAbove: 100, highAt: 90, balancedAt: 60 }),
    health: Object.freeze({ stableAt: 85, moderateAt: 70 }),
    reliability: Object.freeze({ stableAt: 85, criticalBelow: 70 }),
    quality: Object.freeze({ targetAt: 95, riskBelow: 85 }),
  });

  const number = (value) => Number(value || 0);
  const finiteNumberOrNull = (value) => (
    value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : null
  );
  const percentage = (value, total) => {
    const denominator = number(total);
    return denominator ? Math.round((number(value) / denominator) * 100) : 0;
  };
  const sum = (items, key) => items.reduce((total, item) => total + number(item?.[key]), 0);
  const sumIfComplete = (items, key) => {
    const values = items.map((item) => finiteNumberOrNull(item?.[key]));
    return values.every((value) => value !== null)
      ? values.reduce((total, value) => total + value, 0)
      : null;
  };

  const unavailableStatus = () => ({ key: 'unavailable', label: 'Indisponible', tone: 'neutral' });

  function activeThresholds() {
    return window.KpiThresholdService?.getThresholds?.() || DEFAULT_THRESHOLDS;
  }

  function getThresholds() {
    const thresholds = activeThresholds();
    return {
      completion: { ...thresholds.completion },
      blockage: { ...thresholds.blockage },
      load: { ...thresholds.load },
      health: { ...thresholds.health },
      reliability: { ...thresholds.reliability },
      quality: { ...thresholds.quality },
    };
  }

  function calculateCompletion(delivered, planned) {
    return window.KpiCalculator.calculateCompletion(delivered, planned);
  }

  function calculateBlockage(blocked, totalTickets, options = {}) {
    return window.KpiCalculator.calculateBlockage(blocked, totalTickets, options);
  }

  function calculateQuality(openBugs, totalTickets, options = {}) {
    return window.KpiCalculator.calculateQuality(openBugs, totalTickets, options);
  }

  function calculateDeliveryReliability(metric) {
    return window.KpiCalculator.calculateDeliveryReliability(metric);
  }

  function calculateUtilization(assigned, capacity) {
    return percentage(assigned, capacity);
  }

  function classifyCompletion(rate) {
    if (finiteNumberOrNull(rate) === null) return unavailableStatus();
    const thresholds = activeThresholds();
    if (rate < thresholds.completion.riskBelow) return { key: 'risk', label: 'Critique', tone: 'danger' };
    if (rate < thresholds.completion.targetAt) return { key: 'watch', label: 'À surveiller', tone: 'warning' };
    return { key: 'healthy', label: 'Stable', tone: 'positive' };
  }

  function classifyBlockage(rate) {
    if (finiteNumberOrNull(rate) === null) return unavailableStatus();
    const thresholds = activeThresholds();
    if (rate > thresholds.blockage.criticalAbove) return { key: 'critical', label: 'Critique', tone: 'danger' };
    if (rate > 0) return { key: 'contained', label: 'À surveiller', tone: 'warning' };
    return { key: 'clear', label: 'Stable', tone: 'positive' };
  }

  function classifyLoad(rate) {
    const thresholds = activeThresholds();
    if (rate > thresholds.load.overloadedAbove) return { key: 'overloaded', label: 'Critique', tone: 'danger' };
    if (rate >= thresholds.load.highAt) return { key: 'high', label: 'À surveiller', tone: 'warning' };
    if (rate >= thresholds.load.balancedAt) return { key: 'balanced', label: 'Stable', tone: 'positive' };
    return { key: 'available', label: 'Stable', tone: 'positive' };
  }

  function classifyHealthScore(rate) {
    if (finiteNumberOrNull(rate) === null) return unavailableStatus();
    const thresholds = activeThresholds();
    if (rate < thresholds.reliability.criticalBelow) return { key: 'critical', label: 'Critique', tone: 'danger' };
    if (rate < thresholds.reliability.stableAt) return { key: 'watch', label: 'À surveiller', tone: 'warning' };
    return { key: 'stable', label: 'Stable', tone: 'positive' };
  }

  function classifyQuality(rate) {
    if (finiteNumberOrNull(rate) === null) return unavailableStatus();
    const thresholds = activeThresholds();
    if (rate < thresholds.quality.riskBelow) return { key: 'critical', label: 'Critique', tone: 'danger' };
    if (rate < thresholds.quality.targetAt) return { key: 'watch', label: 'À surveiller', tone: 'warning' };
    return { key: 'stable', label: 'Stable', tone: 'positive' };
  }

  function createHistoricalMetric(summary, platform = 'All', fallback = {}) {
    const source = summary || fallback || {};
    const tickets = source.tickets || fallback.tickets || {};
    const plannedStoryPoints = finiteNumberOrNull(source.plannedPoints ?? fallback.plannedPoints);
    const deliveredStoryPoints = finiteNumberOrNull(source.deliveredPoints ?? fallback.deliveredPoints);
    const storyPointsComplete = plannedStoryPoints !== null && deliveredStoryPoints !== null;
    const ticketValues = ['toDo', 'inProgress', 'testing', 'done', 'blocked'].map((key) => number(tickets[key]));
    const criticalBugs = source.criticalBugs ?? fallback.criticalBugs
      ?? (number(fallback.platforms?.Web?.criticalBugs) + number(fallback.platforms?.Mobile?.criticalBugs));
    return Object.freeze({
      platform,
      velocity: storyPointsComplete ? deliveredStoryPoints : null,
      completionRate: storyPointsComplete && plannedStoryPoints === 0
        ? 0
        : calculateCompletion(deliveredStoryPoints, plannedStoryPoints),
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints: storyPointsComplete ? Math.max(plannedStoryPoints - deliveredStoryPoints, 0) : null,
      storyPointsStatus: storyPointsComplete ? 'complete' : 'unavailable',
      storyPointsComplete,
      emptyCompletionAsZero: true,
      ticketsToDo: ticketValues[0],
      ticketsInProgress: ticketValues[1],
      ticketsTesting: ticketValues[2],
      ticketsDone: ticketValues[3],
      ticketsBlocked: ticketValues[4],
      openBugs: number(source.openBugs ?? fallback.openBugs),
      fixedBugs: number(source.fixedBugs ?? fallback.fixedBugs),
      criticalBugs: number(criticalBugs),
      totalTickets: ticketValues.reduce((total, value) => total + value, 0),
    });
  }

  function getSprintPlatformMetrics(data, sprint, options = {}) {
    const ticketsHaveSprintLinks = data.tickets.some((ticket) => Array.isArray(ticket.sprintIds) || ticket.sprintId);
    if (data.source === 'jira' || sprint.id === data.currentSprint.id || ticketsHaveSprintLinks) {
      return window.SprintKpiService.calculateByPlatform(sprint, data.tickets, data.bugs, options);
    }
    return Object.freeze({
      All: createHistoricalMetric(null, 'All', sprint),
      Web: createHistoricalMetric(sprint.platforms?.Web, 'Web'),
      Mobile: createHistoricalMetric(sprint.platforms?.Mobile, 'Mobile'),
    });
  }

  function aggregateMetrics(metrics, platform = 'All') {
    const storyPointsComplete = metrics.every((metric) => (
      metric?.storyPointsComplete !== false
      && finiteNumberOrNull(metric?.plannedStoryPoints) !== null
      && finiteNumberOrNull(metric?.deliveredStoryPoints) !== null
    ));
    const plannedStoryPoints = storyPointsComplete ? sumIfComplete(metrics, 'plannedStoryPoints') : null;
    const deliveredStoryPoints = storyPointsComplete ? sumIfComplete(metrics, 'deliveredStoryPoints') : null;
    const missingTicketCount = sum(metrics, 'ticketsMissingStoryPoints');
    const knownTicketCount = sum(metrics, 'ticketsWithStoryPoints');
    return Object.freeze({
      platform,
      velocity: storyPointsComplete && metrics.length ? Math.round(deliveredStoryPoints / metrics.length) : null,
      completionRate: storyPointsComplete && plannedStoryPoints === 0 && metrics.every((metric) => metric?.emptyCompletionAsZero === true)
        ? 0
        : calculateCompletion(deliveredStoryPoints, plannedStoryPoints),
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints: storyPointsComplete ? Math.max(plannedStoryPoints - deliveredStoryPoints, 0) : null,
      storyPointsStatus: storyPointsComplete ? 'complete' : knownTicketCount ? 'partial' : 'unavailable',
      storyPointsComplete,
      ticketsWithStoryPoints: knownTicketCount,
      ticketsMissingStoryPoints: missingTicketCount,
      ticketsToDo: sum(metrics, 'ticketsToDo'),
      ticketsInProgress: sum(metrics, 'ticketsInProgress'),
      ticketsTesting: sum(metrics, 'ticketsTesting'),
      ticketsDone: sum(metrics, 'ticketsDone'),
      ticketsBlocked: sum(metrics, 'ticketsBlocked'),
      openBugs: sum(metrics, 'openBugs'),
      fixedBugs: sum(metrics, 'fixedBugs'),
      criticalBugs: sumIfComplete(metrics, 'criticalBugs'),
      totalTickets: sum(metrics, 'totalTickets'),
    });
  }

  function getTeamLoadSummary(data, sprintIds, platform = 'All') {
    const members = [
      ...data.developers.map((member) => ({ ...member, category: 'developers' })),
      ...data.testers.map((member) => ({ ...member, category: 'testers' })),
    ].filter((member) => platform === 'All' || member.teamPlatforms.includes(platform)).map((member) => {
      const stats = sprintIds.map((sprintId) => data.teamSprintStats?.[sprintId]?.[member.category]?.[member.id]).filter(Boolean);
      const capacity = sum(stats, 'capacity');
      const assigned = sum(stats, 'assigned');
      const utilization = calculateUtilization(assigned, capacity);
      return { id: member.id, name: member.name, capacity, assigned, utilization, status: classifyLoad(utilization) };
    });
    const average = members.length ? Math.round(sum(members, 'utilization') / members.length) : 0;
    const sorted = [...members].sort((first, second) => second.utilization - first.utilization);
    return Object.freeze({
      average,
      status: classifyLoad(average),
      memberCount: members.length,
      overloaded: members.filter((member) => member.status.key === 'overloaded').length,
      highLoad: members.filter((member) => ['overloaded', 'high'].includes(member.status.key)).length,
      mostLoaded: sorted[0] || { name: 'Aucun membre', utilization: 0 },
      members,
    });
  }

  function calculatePerformanceScore(category, deliveryRate, qualityRate) {
    const deliveryWeight = category === 'qa' ? 0.6 : 0.7;
    return Math.round((number(deliveryRate) * deliveryWeight) + (number(qualityRate) * (1 - deliveryWeight)));
  }

  function calculateHealth(metric, signals = {}) {
    const thresholds = activeThresholds();
    const completion = finiteNumberOrNull(metric.completionRate);
    const completionPenalty = completion === null ? null : Math.max(0, thresholds.completion.targetAt - completion);
    const penalties = [
      { key: 'criticalBugs', label: 'Bugs critiques', count: finiteNumberOrNull(metric.criticalBugs), weight: 8 },
      { key: 'blockedTickets', label: 'Tickets bloqués', count: number(metric.ticketsBlocked), weight: 7 },
      { key: 'overloadedMembers', label: 'Membres surchargés', count: number(signals.overloadedMembers), weight: 4 },
      { key: 'failedChecks', label: 'Contrôles en échec', count: number(signals.failedChecks), weight: 4 },
      { key: 'completion', label: `Complétion sous ${thresholds.completion.targetAt}%`, count: completionPenalty, weight: 1 },
    ].map((item) => ({ ...item, value: item.count === null ? null : item.count * item.weight }));
    const available = completion !== null && finiteNumberOrNull(metric.criticalBugs) !== null;
    const totalPenalty = available ? penalties.reduce((total, item) => total + item.value, 0) : null;
    const score = available ? Math.max(0, Math.min(100, 100 - totalPenalty)) : null;
    if (!available) return Object.freeze({ score, totalPenalty, penalties, status: unavailableStatus(), available: false });
    const status = score >= thresholds.health.stableAt
      ? { key: 'stable', label: 'Stable', healthLabel: 'Stable', tone: 'positive' }
      : score >= thresholds.health.moderateAt
        ? { key: 'moderate', label: 'À surveiller', healthLabel: 'À surveiller', tone: 'warning' }
        : { key: 'high', label: 'Critique', healthLabel: 'Critique', tone: 'danger' };
    return Object.freeze({ score, totalPenalty, penalties, status, available: true });
  }

  function calculateDeliveryForecast(metric, options = {}) {
    const thresholds = activeThresholds();
    const blockageRate = calculateBlockage(metric.ticketsBlocked, metric.totalTickets, {
      requireTickets: metric.completionRate === null && metric.totalTickets === 0,
    });
    const completionStatus = classifyCompletion(metric.completionRate);
    const blockageStatus = classifyBlockage(blockageRate);
    const completionAvailable = finiteNumberOrNull(metric.completionRate) !== null;
    const remainingAvailable = finiteNumberOrNull(metric.remainingStoryPoints) !== null;
    const deadlineAvailable = !options.isActive || finiteNumberOrNull(options.daysRemaining) !== null;
    const criticalBugsAvailable = finiteNumberOrNull(metric.criticalBugs) !== null;
    const factors = Object.freeze([
      Object.freeze({ key: 'completion', label: 'Complétion', score: completionAvailable ? (completionStatus.key === 'risk' ? 2 : metric.completionRate < thresholds.completion.targetAt ? 1 : 0) : null }),
      Object.freeze({ key: 'blockage', label: 'Blocages', score: blockageRate === null ? null : blockageStatus.key === 'critical' ? 2 : blockageRate > 0 ? 1 : 0 }),
      Object.freeze({ key: 'quality', label: 'Bugs critiques', score: criticalBugsAvailable ? (metric.criticalBugs > 0 ? 2 : 0) : null }),
      Object.freeze({ key: 'deadline', label: 'Échéance proche', score: deadlineAvailable && remainingAvailable ? (options.isActive && Number(options.daysRemaining) <= 3 && metric.remainingStoryPoints > 0 ? 2 : 0) : null }),
    ]);
    const available = completionAvailable && remainingAvailable && deadlineAvailable && criticalBugsAvailable;
    if (!available) {
      return Object.freeze({
        available: false,
        riskScore: null,
        factors,
        value: 'Indisponible',
        tone: 'neutral',
        caption: criticalBugsAvailable ? 'Données de planification incomplètes' : 'Sévérité des bugs indisponible',
        cardTone: 'neutral',
      });
    }
    const riskScore = factors.reduce((total, factor) => total + factor.score, 0);
    if (!options.isActive) {
      return Object.freeze({ available: true, riskScore, factors, value: metric.completionRate >= thresholds.completion.targetAt ? 'Stable' : 'À surveiller', tone: metric.completionRate >= thresholds.completion.targetAt ? 'positive' : 'warning', caption: metric.completionRate >= thresholds.completion.targetAt ? 'Objectif global atteint' : 'Objectif non totalement livré', cardTone: metric.completionRate >= thresholds.completion.targetAt ? 'featured' : 'warning-card' });
    }
    if (riskScore >= 4) return Object.freeze({ available: true, riskScore, factors, value: 'Critique', tone: 'danger', caption: 'Arbitrage nécessaire', cardTone: 'danger-card' });
    if (riskScore >= 2) return Object.freeze({ available: true, riskScore, factors, value: 'À surveiller', tone: 'warning', caption: 'Contrôle renforcé', cardTone: 'warning-card' });
    return Object.freeze({ available: true, riskScore, factors, value: 'Stable', tone: 'positive', caption: 'Rythme conforme', cardTone: 'featured' });
  }

  function createDecisionSnapshot(data, currentMetric, previousMetric, options = {}) {
    const blockageRate = calculateBlockage(currentMetric.ticketsBlocked, currentMetric.totalTickets);
    const previousBlockageRate = calculateBlockage(previousMetric.ticketsBlocked, previousMetric.totalTickets);
    const teamLoad = getTeamLoadSummary(data, options.sprintIds || [], options.platform || 'All');
    const previousTeamLoad = getTeamLoadSummary(data, options.previousSprintIds || [], options.platform || 'All');
    const hasPreviousPeriod = Boolean(options.previousSprintIds?.length);
    const qualityRate = calculateQuality(currentMetric.openBugs, currentMetric.totalTickets, { requireTickets: data.source === 'jira' });
    const previousQualityRate = calculateQuality(previousMetric.openBugs, previousMetric.totalTickets, { requireTickets: data.source === 'jira' });
    const reliabilityRate = calculateDeliveryReliability(currentMetric);
    const previousReliabilityRate = calculateDeliveryReliability(previousMetric);
    return Object.freeze({
      completionDelta: finiteNumberOrNull(currentMetric.completionRate) === null || finiteNumberOrNull(previousMetric.completionRate) === null ? null : currentMetric.completionRate - previousMetric.completionRate,
      velocityDelta: finiteNumberOrNull(currentMetric.velocity) === null || finiteNumberOrNull(previousMetric.velocity) === null ? null : currentMetric.velocity - previousMetric.velocity,
      blockageRate,
      previousBlockageRate,
      blockageDelta: blockageRate - previousBlockageRate,
      bugDelta: currentMetric.openBugs - previousMetric.openBugs,
      qualityRate,
      previousQualityRate,
      qualityDelta: qualityRate === null || previousQualityRate === null ? null : qualityRate - previousQualityRate,
      reliabilityRate,
      previousReliabilityRate,
      reliabilityDelta: reliabilityRate === null || previousReliabilityRate === null ? null : reliabilityRate - previousReliabilityRate,
      teamLoad,
      previousTeamLoad,
      teamLoadDelta: teamLoad.average - (hasPreviousPeriod ? previousTeamLoad.average : teamLoad.average),
      completionStatus: classifyCompletion(currentMetric.completionRate),
      blockageStatus: classifyBlockage(blockageRate),
      qualityStatus: classifyQuality(qualityRate),
      reliabilityStatus: classifyHealthScore(reliabilityRate),
      teamLoadStatus: classifyLoad(teamLoad.average),
      forecast: calculateDeliveryForecast(currentMetric, { isActive: options.isActive, daysRemaining: options.daysRemaining }),
    });
  }

  window.PerformanceKpiService = Object.freeze({
    getThresholds,
    calculateCompletion,
    calculateBlockage,
    calculateQuality,
    calculateDeliveryReliability,
    calculateUtilization,
    calculatePerformanceScore,
    classifyCompletion,
    classifyBlockage,
    classifyLoad,
    classifyHealthScore,
    classifyQuality,
    createHistoricalMetric,
    getSprintPlatformMetrics,
    aggregateMetrics,
    getTeamLoadSummary,
    calculateHealth,
    calculateDeliveryForecast,
    createDecisionSnapshot,
  });
}());
