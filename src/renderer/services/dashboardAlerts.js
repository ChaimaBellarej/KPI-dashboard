function getPerformanceService() {
  const service = globalThis.PerformanceKpiService;
  if (!service?.classifyCompletion || !service?.calculateDeliveryForecast) {
    throw new Error('Le service KPI partagé est indisponible.');
  }
  return service;
}

function toAlertTone(status) {
  return status?.tone === 'danger' ? 'critical' : 'warning';
}

function createAlert(value) {
  return Object.freeze(value);
}

// Availability is independent of alert count: an empty list is not a positive assessment.
// Only the current context is required, not historical comparisons or individual team metrics.
function canEvaluateDashboardContext(metrics) {
  const kpis = metrics?.kpis;
  const available = (value) => value !== null && value !== undefined && value !== ''
    && Number.isFinite(Number(value));
  if (!kpis || !available(kpis.totalTickets) || Number(kpis.totalTickets) <= 0) return false;
  if (![
    kpis.velocity, kpis.plannedStoryPoints, kpis.deliveredStoryPoints,
    kpis.remainingStoryPoints, kpis.completionRate, kpis.ticketsBlocked,
    kpis.openBugs, kpis.criticalBugs,
  ].every(available)) return false;

  const service = getPerformanceService();
  const forecast = service.calculateDeliveryForecast(kpis, {
    isActive: metrics.isCurrentSprint,
    daysRemaining: metrics.daysRemaining,
  });
  return [
    service.calculateBlockage(kpis.ticketsBlocked, kpis.totalTickets, { requireTickets: true }),
    service.calculateQuality(kpis.openBugs, kpis.totalTickets, { requireTickets: true }),
    service.calculateDeliveryReliability(kpis),
  ].every(available) && forecast.available === true && available(forecast.riskScore);
}

function matchesDashboardContext(item, data, metrics, scope) {
  if (scope !== 'All' && item.platform !== scope) return false;
  const selectedEpic = metrics.selectedEpic;
  const itemEpic = item.epicId || item.epicKey || null;
  const epicMatches = itemEpic
    ? [selectedEpic?.id, selectedEpic?.key].map(String).includes(String(itemEpic))
    : data.source !== 'jira';
  const selectedSprintIds = new Set(metrics.selectedSprints.map((sprint) => String(sprint.id)));
  const linkedSprints = Array.isArray(item.sprintIds)
    ? item.sprintIds.map(String)
    : item.sprintId ? [String(item.sprintId)] : [];
  return epicMatches && (linkedSprints.length
    ? linkedSprints.some((id) => selectedSprintIds.has(id))
    : data.source !== 'jira');
}

function buildDashboardAlerts(data, metrics, context, options = {}) {
  const service = getPerformanceService();
  const { kpis, isCurrentSprint, daysRemaining } = metrics;
  const scope = context.scope || 'All';
  const scopeLabel = scope === 'All' ? 'Global' : scope;
  const blockageRate = service.calculateBlockage(kpis.ticketsBlocked, kpis.totalTickets, { requireTickets: data.source === 'jira' });
  const qualityRate = service.calculateQuality(kpis.openBugs, kpis.totalTickets, { requireTickets: data.source === 'jira' });
  const reliabilityRate = service.calculateDeliveryReliability(kpis);
  const completionStatus = service.classifyCompletion(kpis.completionRate);
  const blockageStatus = service.classifyBlockage(blockageRate);
  const qualityStatus = service.classifyQuality(qualityRate);
  const reliabilityStatus = service.classifyHealthScore(reliabilityRate);
  const forecast = service.calculateDeliveryForecast(kpis, { isActive: isCurrentSprint, daysRemaining });
  const contextualTickets = (data.tickets || []).filter((ticket) => matchesDashboardContext(ticket, data, metrics, scope));
  const contextualBugs = (data.bugs || []).filter((bug) => (
    matchesDashboardContext(bug, data, metrics, scope) && bug.status !== 'Closed'
  ));
  const blockedTicket = isCurrentSprint
    ? contextualTickets.find((ticket) => ticket.status === 'Blocked')
    : null;
  const criticalBug = isCurrentSprint
    ? contextualBugs.find((bug) => bug.severity === 'Critical')
    : null;
  const priorityBug = criticalBug || (isCurrentSprint ? contextualBugs[0] : null);
  const alerts = [];
  const remainingPointsText = kpis.remainingStoryPoints === null || kpis.remainingStoryPoints === undefined
    ? 'les Story Points restants sont indisponibles'
    : `${kpis.remainingStoryPoints} points restent à livrer`;

  if (forecast.available !== false && forecast.tone !== 'positive') {
    alerts.push(createAlert({
      id: 'risk',
      priority: 95,
      tone: toAlertTone(forecast),
      toneLabel: forecast.label || forecast.value,
      iconName: 'clock',
      reference: `Score ${forecast.riskScore} / 8`,
      title: `Trajectoire ${String(forecast.value).toLowerCase()}`,
      owner: 'Responsable projet',
      deadline: forecast.riskScore >= 4 ? 'Immédiatement' : 'Suivi quotidien',
      scope: scopeLabel,
      cause: kpis.criticalBugs
        ? 'La présence d’un bug critique augmente fortement le risque.'
        : kpis.ticketsBlocked
          ? 'Les tickets bloqués constituent le principal facteur de risque.'
          : completionStatus.key !== 'healthy'
            ? 'La complétion reste sous l’objectif configuré.'
            : 'L’échéance approche alors que des points restent à livrer.',
      impact: `${remainingPointsText} sur le périmètre actif.`,
      action: forecast.riskScore >= 4
        ? 'Arbitrer immédiatement les blocages et réduire le périmètre non essentiel.'
        : 'Contrôler quotidiennement la trajectoire et sécuriser les validations.',
    }));
  }

  if (kpis.ticketsBlocked > 0) {
    alerts.push(createAlert({
      id: `blocked-${blockedTicket?.id || metrics.selectedSprints[0]?.id || 'scope'}`,
      priority: 90,
      tone: toAlertTone(blockageStatus),
      toneLabel: blockageStatus.label,
      iconName: 'blocked',
      reference: blockedTicket?.id || `${kpis.ticketsBlocked} blocage${kpis.ticketsBlocked > 1 ? 's' : ''}`,
      title: blockedTicket?.title || `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's' : ''} à débloquer`,
      owner: blockedTicket?.assignee || 'Équipe projet',
      deadline: blockageStatus.key === 'critical' ? 'Aujourd’hui' : 'Avant clôture',
      scope: scopeLabel,
      cause: blockedTicket?.description || (data.source === 'jira'
        ? 'Cause du blocage indisponible dans les données chargées.'
        : 'Une dépendance ou une décision externe empêche la progression du périmètre.'),
      impact: `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's sont immobilisés' : ' est immobilisé'} ; ${remainingPointsText}.`,
      action: 'Nommer un responsable, confirmer la prochaine action et fixer une échéance de résolution.',
    }));
  }

  if (kpis.openBugs > 0 || (qualityStatus.key !== 'stable' && qualityStatus.key !== 'unavailable')) {
    alerts.push(createAlert({
      id: `quality-${priorityBug?.id || metrics.selectedSprints[0]?.id || 'scope'}`,
      priority: 80,
      tone: criticalBug ? 'critical' : toAlertTone(qualityStatus),
      toneLabel: data.source === 'jira' ? `Indice bugs ouverts : ${qualityStatus.label}` : criticalBug ? 'Critique' : qualityStatus.label,
      iconName: 'bug',
      reference: priorityBug?.id || `${kpis.openBugs} bug${kpis.openBugs > 1 ? 's' : ''}`,
      title: priorityBug?.title || `Qualité du sprint à ${qualityRate} %`,
      owner: priorityBug?.assignee || (data.source === 'jira' ? 'Non assigné' : 'Équipe QA'),
      deadline: data.source === 'jira' ? 'Échéance indisponible' : criticalBug || qualityStatus.key === 'critical' ? 'Aujourd’hui' : 'Avant clôture',
      scope: scopeLabel,
      cause: priorityBug?.description || `${kpis.openBugs} anomalie${kpis.openBugs > 1 ? 's restent ouvertes' : ' reste ouverte'} sur le périmètre.`,
      impact: criticalBug
        ? 'Une anomalie critique peut empêcher ou fragiliser la livraison.'
        : data.source === 'jira' ? `Indice fondé sur les bugs ouverts : ${qualityRate} %. Impact métier indisponible.` : `Le taux de qualité est actuellement de ${qualityRate} %.`,
      action: priorityBug?.recommendation || (kpis.criticalBugs
        ? 'Traiter les anomalies critiques avant toute nouvelle livraison.'
        : data.source === 'jira' ? 'Vérifier la sévérité et l’impact métier avant de prioriser les corrections.' : 'Planifier les corrections selon leur impact métier.'),
    }));
  }

  if (reliabilityStatus.key !== 'stable' && reliabilityStatus.key !== 'unavailable') {
    const drivers = [
      ['complétion', kpis.completionRate],
      ['fluidité', 100 - blockageRate],
      ['qualité', qualityRate],
    ].sort((left, right) => left[1] - right[1]);
    alerts.push(createAlert({
      id: 'reliability',
      priority: 70,
      tone: toAlertTone(reliabilityStatus),
      toneLabel: reliabilityStatus.label,
      iconName: 'target',
      reference: `${reliabilityRate} % de fiabilité`,
      title: 'Fiabilité de livraison insuffisante',
      owner: 'Responsable projet',
      deadline: reliabilityStatus.key === 'critical' ? 'Aujourd’hui' : 'Prochain point de suivi',
      scope: scopeLabel,
      cause: `Le facteur le plus faible est la ${drivers[0][0]} à ${drivers[0][1]} %.`,
      impact: 'La capacité à tenir les engagements du sprint devient moins prévisible.',
      action: `Améliorer prioritairement la ${drivers[0][0]} avant d’augmenter le périmètre.`,
    }));
  }

  if (completionStatus.key !== 'healthy' && completionStatus.key !== 'unavailable') {
    alerts.push(createAlert({
      id: 'completion',
      priority: 60,
      tone: toAlertTone(completionStatus),
      toneLabel: completionStatus.label,
      iconName: 'percentage',
      reference: `${kpis.completionRate} % de complétion`,
      title: 'Objectif de complétion non atteint',
      owner: 'Équipe projet',
      deadline: isCurrentSprint ? 'Avant clôture' : 'À analyser',
      scope: scopeLabel,
      cause: `${kpis.remainingStoryPoints} points restent à livrer sur le périmètre sélectionné.`,
      impact: 'Le périmètre planifié risque de ne pas être entièrement livré.',
      action: 'Prioriser les éléments les plus proches de Done et limiter l’ajout de nouveau périmètre.',
    }));
  }

  if (isCurrentSprint) {
    const team = [...(data.developers || []), ...(data.testers || [])];
    const live = data.source === 'jira';
    // Ticket links, not an author's team, determine the PR's analysis context.
    const contextualPullRequests = [...new Map(contextualTickets
      .flatMap((ticket) => ticket.github?.pullRequests || [])
      .map((pullRequest) => [String(pullRequest.number ?? pullRequest.id), pullRequest])).values()];
    const pendingReviews = live
      ? contextualPullRequests.filter((pullRequest) => pullRequest.status === 'Open')
      : (data.pullRequests || []).filter((pullRequest) => {
      if (pullRequest.status === 'Merged') return false;
      if (scope === 'All') return true;
      const member = team.find((item) => item.name === pullRequest.author || item.username === pullRequest.author);
      return member?.teamPlatforms?.includes(scope);
    });
    if (pendingReviews.length) {
      const pullRequest = pendingReviews[0];
      alerts.push(createAlert({
        id: `review-${pullRequest.id}`,
        priority: 50,
        tone: 'warning',
        toneLabel: 'À surveiller',
        iconName: 'pullRequest',
        reference: `Pull Request (PR) #${pullRequest.id}`,
        title: pullRequest.title,
        owner: pullRequest.author,
        deadline: live ? 'Échéance indisponible' : 'Sous 24 h',
        scope: scopeLabel,
        cause: live
          ? `${pendingReviews.length} Pull Request${pendingReviews.length > 1 ? 's restent ouvertes' : ' reste ouverte'} sur les tickets sélectionnés. Leur état de validation doit être vérifié.`
          : `${pendingReviews.length} Pull Request${pendingReviews.length > 1 ? 's attendent' : ' attend'} encore une validation.`,
        impact: 'Une revue tardive peut décaler la fusion, les tests et la livraison.',
        action: live
          ? 'Vérifier les revues et les contrôles avant de décider de la suite.'
          : `Prioriser la revue par ${pullRequest.reviewers?.[0] || 'un membre disponible'} et statuer sur les contrôles en attente.`,
      }));
    }
  }

  const sortedAlerts = alerts.sort((left, right) => {
      const toneWeight = (tone) => (tone === 'critical' ? 1000 : 0);
      return (toneWeight(right.tone) + right.priority) - (toneWeight(left.tone) + left.priority);
    });
  const visibleAlerts = options.limit === null
    ? sortedAlerts
    : sortedAlerts.slice(0, Number.isInteger(options.limit) ? options.limit : 3);
  return Object.freeze(visibleAlerts);
}

export { buildDashboardAlerts, canEvaluateDashboardContext };
