(function createPerformanceKpiService() {
  // Point d'entrée unique pour les règles de calcul partagées par le Dashboard,
  // l'Équipe et l'Analyse. Ces valeurs pourront être alimentées par Paramètres.
  const DEFAULT_THRESHOLDS = Object.freeze({
    completion: Object.freeze({ riskBelow: 75, targetAt: 85 }),
    blockage: Object.freeze({ criticalAbove: 8 }),
    load: Object.freeze({ overloadedAbove: 100, highAt: 90, balancedAt: 60 }),
    health: Object.freeze({ stableAt: 85, moderateAt: 70 }),
    reliability: Object.freeze({ stableAt: 85, criticalBelow: 70 }),
    quality: Object.freeze({ targetAt: 95, riskBelow: 85 }),
  });

  const number = (value) => Number(value || 0);
  const percentage = (value, total) => {
    const denominator = number(total);
    return denominator ? Math.round((number(value) / denominator) * 100) : 0;
  };
  const sum = (items, key) => items.reduce((total, item) => total + number(item?.[key]), 0);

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

  function calculateUtilization(assigned, capacity) {
    return percentage(assigned, capacity);
  }

  function classifyCompletion(rate) {
    const thresholds = activeThresholds();
    if (rate < thresholds.completion.riskBelow) return { key: 'risk', label: 'Critique', tone: 'danger' };
    if (rate < thresholds.completion.targetAt) return { key: 'watch', label: 'À surveiller', tone: 'warning' };
    return { key: 'healthy', label: 'Stable', tone: 'positive' };
  }

  function classifyBlockage(rate) {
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
    const thresholds = activeThresholds();
    if (rate < thresholds.reliability.criticalBelow) return { key: 'critical', label: 'Critique', tone: 'danger' };
    if (rate < thresholds.reliability.stableAt) return { key: 'watch', label: 'À surveiller', tone: 'warning' };
    return { key: 'stable', label: 'Stable', tone: 'positive' };
  }

  function classifyQuality(rate) {
    const thresholds = activeThresholds();
    if (rate < thresholds.quality.riskBelow) return { key: 'critical', label: 'Critique', tone: 'danger' };
    if (rate < thresholds.quality.targetAt) return { key: 'watch', label: 'À surveiller', tone: 'warning' };
    return { key: 'stable', label: 'Stable', tone: 'positive' };
  }

  function createHistoricalMetric(summary, platform = 'All', fallback = {}) {
    const source = summary || fallback || {};
    const tickets = source.tickets || fallback.tickets || {};
    const plannedStoryPoints = number(source.plannedPoints ?? fallback.plannedPoints);
    const deliveredStoryPoints = number(source.deliveredPoints ?? fallback.deliveredPoints);
    const ticketValues = ['toDo', 'inProgress', 'testing', 'done', 'blocked'].map((key) => number(tickets[key]));
    const criticalBugs = source.criticalBugs ?? fallback.criticalBugs
      ?? (number(fallback.platforms?.Web?.criticalBugs) + number(fallback.platforms?.Mobile?.criticalBugs));
    return Object.freeze({
      platform,
      velocity: deliveredStoryPoints,
      completionRate: calculateCompletion(deliveredStoryPoints, plannedStoryPoints),
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints: Math.max(plannedStoryPoints - deliveredStoryPoints, 0),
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

  function getSprintPlatformMetrics(data, sprint) {
    if (sprint.id === data.currentSprint.id) {
      return window.SprintKpiService.calculateByPlatform(data.currentSprint, data.tickets, data.bugs);
    }
    return Object.freeze({
      All: createHistoricalMetric(null, 'All', sprint),
      Web: createHistoricalMetric(sprint.platforms?.Web, 'Web'),
      Mobile: createHistoricalMetric(sprint.platforms?.Mobile, 'Mobile'),
    });
  }

  function aggregateMetrics(metrics, platform = 'All') {
    const plannedStoryPoints = sum(metrics, 'plannedStoryPoints');
    const deliveredStoryPoints = sum(metrics, 'deliveredStoryPoints');
    return Object.freeze({
      platform,
      velocity: metrics.length ? Math.round(deliveredStoryPoints / metrics.length) : 0,
      completionRate: calculateCompletion(deliveredStoryPoints, plannedStoryPoints),
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints: Math.max(plannedStoryPoints - deliveredStoryPoints, 0),
      ticketsToDo: sum(metrics, 'ticketsToDo'),
      ticketsInProgress: sum(metrics, 'ticketsInProgress'),
      ticketsTesting: sum(metrics, 'ticketsTesting'),
      ticketsDone: sum(metrics, 'ticketsDone'),
      ticketsBlocked: sum(metrics, 'ticketsBlocked'),
      openBugs: sum(metrics, 'openBugs'),
      fixedBugs: sum(metrics, 'fixedBugs'),
      criticalBugs: sum(metrics, 'criticalBugs'),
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
    const completionPenalty = Math.max(0, thresholds.completion.targetAt - number(metric.completionRate));
    const penalties = [
      { key: 'criticalBugs', label: 'Bugs critiques', count: number(metric.criticalBugs), weight: 8 },
      { key: 'blockedTickets', label: 'Tickets bloqués', count: number(metric.ticketsBlocked), weight: 7 },
      { key: 'overloadedMembers', label: 'Membres surchargés', count: number(signals.overloadedMembers), weight: 4 },
      { key: 'failedChecks', label: 'Contrôles en échec', count: number(signals.failedChecks), weight: 4 },
      { key: 'completion', label: `Complétion sous ${thresholds.completion.targetAt}%`, count: completionPenalty, weight: 1 },
    ].map((item) => ({ ...item, value: item.count * item.weight }));
    const totalPenalty = penalties.reduce((total, item) => total + item.value, 0);
    const score = Math.max(0, Math.min(100, 100 - totalPenalty));
    const status = score >= thresholds.health.stableAt
      ? { key: 'stable', label: 'Stable', healthLabel: 'Stable', tone: 'positive' }
      : score >= thresholds.health.moderateAt
        ? { key: 'moderate', label: 'À surveiller', healthLabel: 'À surveiller', tone: 'warning' }
        : { key: 'high', label: 'Critique', healthLabel: 'Critique', tone: 'danger' };
    return Object.freeze({ score, totalPenalty, penalties, status });
  }

  function calculateDeliveryForecast(metric, options = {}) {
    const thresholds = activeThresholds();
    const blockageRate = calculateBlockage(metric.ticketsBlocked, metric.totalTickets);
    const completionStatus = classifyCompletion(metric.completionRate);
    const blockageStatus = classifyBlockage(blockageRate);
    const factors = Object.freeze([
      Object.freeze({ key: 'completion', label: 'Complétion', score: completionStatus.key === 'risk' ? 2 : metric.completionRate < thresholds.completion.targetAt ? 1 : 0 }),
      Object.freeze({ key: 'blockage', label: 'Blocages', score: blockageStatus.key === 'critical' ? 2 : blockageRate > 0 ? 1 : 0 }),
      Object.freeze({ key: 'quality', label: 'Bugs critiques', score: metric.criticalBugs > 0 ? 2 : 0 }),
      Object.freeze({ key: 'deadline', label: 'Échéance proche', score: options.isActive && number(options.daysRemaining) <= 3 && metric.remainingStoryPoints > 0 ? 2 : 0 }),
    ]);
    const riskScore = factors.reduce((total, factor) => total + factor.score, 0);
    if (!options.isActive) {
      return Object.freeze({ riskScore, factors, value: metric.completionRate >= thresholds.completion.targetAt ? 'Stable' : 'À surveiller', tone: metric.completionRate >= thresholds.completion.targetAt ? 'positive' : 'warning', caption: metric.completionRate >= thresholds.completion.targetAt ? 'Objectif global atteint' : 'Objectif non totalement livré', cardTone: metric.completionRate >= thresholds.completion.targetAt ? 'featured' : 'warning-card' });
    }
    if (riskScore >= 4) return Object.freeze({ riskScore, factors, value: 'Critique', tone: 'danger', caption: 'Arbitrage nécessaire', cardTone: 'danger-card' });
    if (riskScore >= 2) return Object.freeze({ riskScore, factors, value: 'À surveiller', tone: 'warning', caption: 'Contrôle renforcé', cardTone: 'warning-card' });
    return Object.freeze({ riskScore, factors, value: 'Stable', tone: 'positive', caption: 'Rythme conforme', cardTone: 'featured' });
  }

  function createDecisionSnapshot(data, currentMetric, previousMetric, options = {}) {
    const blockageRate = calculateBlockage(currentMetric.ticketsBlocked, currentMetric.totalTickets);
    const previousBlockageRate = calculateBlockage(previousMetric.ticketsBlocked, previousMetric.totalTickets);
    const teamLoad = getTeamLoadSummary(data, options.sprintIds || [], options.platform || 'All');
    const previousTeamLoad = getTeamLoadSummary(data, options.previousSprintIds || [], options.platform || 'All');
    const hasPreviousPeriod = Boolean(options.previousSprintIds?.length);
    const qualityRate = calculateQuality(currentMetric.openBugs, currentMetric.totalTickets);
    const previousQualityRate = calculateQuality(previousMetric.openBugs, previousMetric.totalTickets);
    const reliabilityRate = calculateDeliveryReliability(currentMetric);
    const previousReliabilityRate = calculateDeliveryReliability(previousMetric);
    return Object.freeze({
      completionDelta: currentMetric.completionRate - previousMetric.completionRate,
      velocityDelta: currentMetric.velocity - previousMetric.velocity,
      blockageRate,
      previousBlockageRate,
      blockageDelta: blockageRate - previousBlockageRate,
      bugDelta: currentMetric.openBugs - previousMetric.openBugs,
      qualityRate,
      previousQualityRate,
      qualityDelta: qualityRate - previousQualityRate,
      reliabilityRate,
      previousReliabilityRate,
      reliabilityDelta: reliabilityRate - previousReliabilityRate,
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
