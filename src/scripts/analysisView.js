(function createAnalysisView() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  const state = {
    period: 5,
    team: 'all',
    selectedAlert: null,
    riskExplanationOpen: false,
  };

  function sum(items, getter) {
    return items.reduce((total, item) => total + Number(getter(item) || 0), 0);
  }

  function average(items, getter) {
    return items.length ? sum(items, getter) / items.length : 0;
  }

  function getChronologicalSprints(data) {
    return data.sprints.slice(0, state.period).reverse();
  }

  function getForecast(values) {
    if (values.length < 2) return Math.round(values[0] || 0);
    const xMean = (values.length - 1) / 2;
    const yMean = average(values, (value) => value);
    const numerator = values.reduce((total, value, index) => total + ((index - xMean) * (value - yMean)), 0);
    const denominator = values.reduce((total, value, index) => total + ((index - xMean) ** 2), 0);
    const slope = denominator ? numerator / denominator : 0;
    return Math.round(yMean + (slope * (values.length - xMean)));
  }

  function getAnalysis(data) {
    const context = window.AppStateService.getContext();
    const selectedSprintIds = new Set(context.sprintIds.map(String));
    const matchesContext = (item) => {
      const epicMatches = item.epicId ? item.epicId === context.epicId : data.source !== 'jira';
      const linkedSprints = Array.isArray(item.sprintIds) ? item.sprintIds.map(String) : item.sprintId ? [String(item.sprintId)] : [];
      const sprintMatches = !linkedSprints.length || linkedSprints.some((id) => selectedSprintIds.has(id));
      return epicMatches && sprintMatches;
    };
    const sprints = getChronologicalSprints(data);
    const bugTrend = data.bugTrend.slice(-state.period);
    const velocities = sprints.map((sprint) => sprint.deliveredPoints);
    const averageVelocity = Math.round(average(sprints, (sprint) => sprint.deliveredPoints));
    const averageCompletion = Math.round(average(sprints, (sprint) => (sprint.deliveredPoints / sprint.plannedPoints) * 100));
    const forecast = getForecast(velocities);
    const createdBugs = sum(bugTrend, (item) => item.created);
    const resolvedBugs = sum(bugTrend, (item) => item.resolved);
    const resolutionRate = createdBugs ? Math.round((resolvedBugs / createdBugs) * 100) : 100;
    const reviewedPullRequests = data.pullRequests.filter((pullRequest) => pullRequest.firstReviewHours !== null);
    const averageReview = Math.round(average(reviewedPullRequests, (pullRequest) => pullRequest.firstReviewHours));
    const developerCapacity = sum(data.developers, (member) => member.capacityPoints);
    const developerAssigned = sum(data.developers, (member) => member.assignedPoints);
    const capacityRate = developerCapacity ? Math.round((developerAssigned / developerCapacity) * 100) : 0;
    const criticalBugs = data.bugs.filter((bug) => matchesContext(bug) && bug.severity === 'Critical' && bug.status !== 'Closed');
    const blockedTickets = data.tickets.filter((ticket) => matchesContext(ticket) && ticket.status === 'Blocked');
    const overloadedMembers = data.developers.filter((member) => window.PerformanceKpiService.classifyLoad(
      window.PerformanceKpiService.calculateUtilization(member.assignedPoints, member.capacityPoints),
    ).key === 'overloaded');
    const failedChecks = data.pullRequests.filter((pullRequest) => pullRequest.checks === 'Failed');
    const reviewerlessPullRequests = data.pullRequests.filter((pullRequest) => pullRequest.status !== 'Merged' && !pullRequest.reviewers.length);
    const platformKpis = window.SprintKpiService.calculateByPlatform(
      data.currentSprint,
      data.tickets,
      data.bugs,
      { epicId: context.epicId, strictEpic: data.source === 'jira' },
    );
    const health = window.PerformanceKpiService.calculateHealth(platformKpis.All, {
      overloadedMembers: overloadedMembers.length,
      failedChecks: failedChecks.length,
    });

    return {
      sprints,
      bugTrend,
      averageVelocity,
      averageCompletion,
      forecast,
      resolutionRate,
      averageReview,
      capacityRate,
      criticalBugs,
      blockedTickets,
      overloadedMembers,
      failedChecks,
      reviewerlessPullRequests,
      platformKpis,
      health,
      healthScore: health.score,
    };
  }

  function createKpiCards(metrics) {
    const thresholds = window.PerformanceKpiService.getThresholds();
    const firstVelocity = metrics.sprints[0]?.deliveredPoints || 0;
    const lastVelocity = metrics.sprints.at(-1)?.deliveredPoints || 0;
    const velocityDelta = lastVelocity - firstVelocity;
    const cards = [
      ['velocity', 'green', 'Vélocité moyenne', `${metrics.averageVelocity} points`, `${velocityDelta >= 0 ? '+' : ''}${velocityDelta} points`, velocityDelta >= 0 ? 'positive' : 'negative', `sur ${metrics.sprints.length} sprints`],
      ['sparkles', 'blue', 'Prévision prochain sprint', `${metrics.forecast} points`, 'Projection', 'info', 'selon la tendance récente'],
      ['percentage', 'green', 'Complétion moyenne', `${metrics.averageCompletion} %`, metrics.averageCompletion >= thresholds.completion.targetAt ? 'Stable' : 'À surveiller', metrics.averageCompletion >= thresholds.completion.targetAt ? 'positive' : 'warning', 'points livrés / planifiés'],
      ['done', 'purple', 'Résolution des bugs', `${metrics.resolutionRate} %`, metrics.resolutionRate >= 90 ? 'Bon niveau' : 'En retrait', metrics.resolutionRate >= 90 ? 'positive' : 'warning', 'bugs résolus / bugs créés'],
      ['pullRequest', 'blue', 'Première revue d’une pull request (PR)', `${metrics.averageReview} h`, metrics.averageReview <= 8 ? 'Objectif atteint' : 'À réduire', metrics.averageReview <= 8 ? 'positive' : 'warning', 'délai moyen de revue'],
      ['users', 'orange', 'Charge développement', `${metrics.capacityRate} %`, metrics.overloadedMembers.length ? 'Critique' : 'Stable', metrics.overloadedMembers.length ? 'danger' : 'positive', 'capacité actuellement assignée'],
    ];

    return cards.map(([iconName, iconTone, label, value, delta, deltaTone, caption]) => `
      <article class="analysis-kpi-card">
        <div class="analysis-kpi-head"><span class="analysis-kpi-icon ${iconTone}">${icon(iconName)}</span><span class="analysis-kpi-delta ${deltaTone}">${delta}</span></div>
        <span class="analysis-kpi-label">${label}</span><strong>${value}</strong><p>${caption}</p>
      </article>`).join('');
  }

  function createDeliveryChart(sprints) {
    const width = 610;
    const height = 220;
    const left = 42;
    const bottom = 182;
    const plotHeight = 138;
    const max = Math.max(...sprints.map((sprint) => sprint.plannedPoints), 1) + 8;
    const groupWidth = (width - left - 18) / Math.max(sprints.length, 1);
    const grid = [0, .25, .5, .75, 1].map((ratio) => {
      const y = bottom - (plotHeight * ratio);
      const value = Math.round(max * ratio);
      return `<line x1="${left}" y1="${y}" x2="${width - 8}" y2="${y}"></line><text x="${left - 8}" y="${y + 3}" class="analysis-axis-label">${value}</text>`;
    }).join('');
    const groups = sprints.map((sprint, index) => {
      const center = left + (groupWidth * index) + (groupWidth / 2);
      const plannedHeight = (sprint.plannedPoints / max) * plotHeight;
      const deliveredHeight = (sprint.deliveredPoints / max) * plotHeight;
      return `<rect class="analysis-bar planned" x="${center - 19}" y="${bottom - plannedHeight}" width="15" height="${plannedHeight}" rx="5"><title>${sprint.plannedPoints} points planifiés</title></rect><rect class="analysis-bar delivered" x="${center + 3}" y="${bottom - deliveredHeight}" width="15" height="${deliveredHeight}" rx="5"><title>${sprint.deliveredPoints} points livrés</title></rect><text x="${center}" y="${bottom + 22}" class="analysis-chart-label">${sprint.id.replace('SPR-', 'S')}</text>`;
    }).join('');
    return `<div class="analysis-chart-wrap"><svg class="analysis-delivery-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Comparaison des points planifiés et livrés"><g class="analysis-grid">${grid}</g>${groups}</svg><div class="analysis-legend"><span><i class="planned"></i>Planifiés</span><span><i class="delivered"></i>Livrés</span></div></div>`;
  }

  function createCompletionChart(sprints) {
    const points = sprints.map((sprint, index) => {
      const rate = Math.round((sprint.deliveredPoints / sprint.plannedPoints) * 100);
      return { label: sprint.id.replace('SPR-', 'S'), rate, x: 38 + (index * (390 / Math.max(sprints.length - 1, 1))), y: 155 - ((rate - 60) / 40) * 110 };
    });
    const coordinates = points.map((point) => `${point.x},${Math.max(28, Math.min(155, point.y))}`).join(' ');
    const grid = [70, 80, 90, 100].map((rate) => {
      const y = 155 - ((rate - 60) / 40) * 110;
      return `<line x1="38" y1="${y}" x2="428" y2="${y}"></line><text x="30" y="${y + 3}" class="analysis-axis-label">${rate}%</text>`;
    }).join('');
    const dots = points.map((point) => {
      const y = Math.max(28, Math.min(155, point.y));
      return `<circle class="analysis-line-dot" cx="${point.x}" cy="${y}" r="5"><title>${point.rate}%</title></circle><text x="${point.x}" y="178" class="analysis-chart-label">${point.label}</text>`;
    }).join('');
    return `<div class="analysis-small-chart"><svg viewBox="0 0 470 195" role="img" aria-label="Taux de complétion par sprint"><g class="analysis-grid">${grid}</g><polyline class="analysis-line" points="${coordinates}"></polyline>${dots}</svg></div>`;
  }

  function createBugChart(trend) {
    const max = Math.max(...trend.flatMap((item) => [item.created, item.resolved]), 1) + 2;
    const groups = trend.map((item, index) => {
      const center = 48 + (index * (360 / Math.max(trend.length - 1, 1)));
      const createdHeight = (item.created / max) * 110;
      const resolvedHeight = (item.resolved / max) * 110;
      return `<rect class="analysis-bug-bar created" x="${center - 17}" y="${153 - createdHeight}" width="13" height="${createdHeight}" rx="4"><title>${item.created} bugs créés</title></rect><rect class="analysis-bug-bar resolved" x="${center + 4}" y="${153 - resolvedHeight}" width="13" height="${resolvedHeight}" rx="4"><title>${item.resolved} bugs résolus</title></rect><text x="${center}" y="177" class="analysis-chart-label">${item.sprint}</text>`;
    }).join('');
    return `<div class="analysis-small-chart"><svg viewBox="0 0 470 195" role="img" aria-label="Bugs créés et résolus"><line class="analysis-baseline" x1="35" y1="153" x2="430" y2="153"></line>${groups}</svg><div class="analysis-legend"><span><i class="created"></i>Créés</span><span><i class="resolved"></i>Résolus</span></div></div>`;
  }

  function createHealthScore(metrics) {
    const circumference = 302;
    const filled = Math.round((metrics.healthScore / 100) * circumference);
    const riskCount = metrics.criticalBugs.length + metrics.blockedTickets.length + metrics.failedChecks.length;
    return `<div class="analysis-health"><div class="analysis-score-ring"><svg viewBox="0 0 120 120" aria-label="Score de santé ${metrics.healthScore} sur 100"><circle class="analysis-score-track" cx="60" cy="60" r="48"></circle><circle class="analysis-score-value" cx="60" cy="60" r="48" stroke-dasharray="${filled} ${circumference - filled}"></circle></svg><div><strong>${metrics.healthScore}</strong><span>/ 100</span></div></div><h4>${metrics.health.status.healthLabel}</h4><p>Score calculé à partir de la livraison, de la qualité et de la charge.</p><div class="analysis-health-facts"><span><i class="danger"></i>${riskCount} signaux prioritaires</span><span><i class="success"></i>${metrics.averageCompletion}% de complétion moyenne</span></div></div>`;
  }

  function getTeamMembers(data) {
    const developers = data.developers.map((member) => ({
      name: member.name,
      initials: member.initials,
      role: member.role,
      team: 'development',
      utilization: window.PerformanceKpiService.calculateUtilization(member.assignedPoints, member.capacityPoints),
      detail: `${member.assignedPoints} / ${member.capacityPoints} points`,
    }));
    const testers = data.testers.map((member) => ({
      name: member.name,
      initials: member.initials,
      role: member.role,
      team: 'qa',
      utilization: window.PerformanceKpiService.calculateUtilization(member.plannedTests, member.capacityTests),
      detail: `${member.plannedTests} / ${member.capacityTests} tests`,
    }));
    return [...developers, ...testers]
      .filter((member) => state.team === 'all' || member.team === state.team)
      .sort((first, second) => second.utilization - first.utilization);
  }

  function createCapacityList(data) {
    return getTeamMembers(data).map((member) => {
      const loadStatus = window.PerformanceKpiService.classifyLoad(member.utilization);
      const tone = loadStatus.key;
      const label = loadStatus.label;
      return `<div class="analysis-capacity-row"><span class="analysis-person-avatar ${member.team === 'qa' ? 'qa' : ''}">${member.initials}</span><div class="analysis-person-copy"><strong>${member.name}</strong><span>${member.role}</span></div><div class="analysis-capacity-bar"><div><span>${member.detail}</span><strong>${member.utilization}%</strong></div><progress class="${tone}" max="120" value="${Math.min(member.utilization, 120)}">${member.utilization}%</progress></div><span class="analysis-load-status ${tone}">${label}</span></div>`;
    }).join('');
  }

  function createRecommendations(data, metrics) {
    const recommendations = [];
    const criticalBug = metrics.criticalBugs[0];
    const blockedTicket = metrics.blockedTickets[0];
    const overloadedMember = metrics.overloadedMembers[0];
    const reviewerlessPullRequest = metrics.reviewerlessPullRequests[0];

    if (blockedTicket) recommendations.push(['critical', '1', 'Sécuriser le périmètre du sprint', `${blockedTicket.id} bloque une dépendance critique. Reprioriser jusqu’à 8 points si elle n’est pas levée sous 24 h.`, 'blocked', null, null]);
    if (criticalBug) recommendations.push(['critical', '2', `Prioriser ${criticalBug.id}`, `${criticalBug.title} présente un impact ${criticalBug.impact.toLowerCase()} en ${criticalBug.environment.toLowerCase()}.`, 'bugs', null, null]);
    if (overloadedMember) recommendations.push(['warning', '3', `Rééquilibrer la charge de ${overloadedMember.name}`, `${overloadedMember.assignedPoints} points assignés pour une capacité de ${overloadedMember.capacityPoints}. Transférer 2 à 3 points.`, 'overload', null, null]);
    if (reviewerlessPullRequest) recommendations.push(['info', '4', `Assigner un reviewer à la pull request (PR) #${reviewerlessPullRequest.id}`, 'La pull request active ne possède aucun reviewer et peut ralentir le flux de livraison.', 'reviews', null, null]);
    if (!recommendations.length) recommendations.push(['success', 'done', 'Aucune action urgente', 'Les indicateurs restent dans les seuils attendus pour la période sélectionnée.', null, 'dashboard', 'Retour au dashboard']);

    return recommendations.slice(0, 4).map(([tone, index, title, detail, alertType, page, action]) => `<article class="analysis-recommendation ${tone} ${alertType ? 'clickable' : ''}" ${alertType ? `data-analysis-alert="${alertType}" role="button" tabindex="0" aria-label="Afficher les éléments concernés par ${title}"` : ''}><span>${index === 'done' ? icon('done') : index}</span><div><strong>${title}</strong><p>${detail}</p></div>${alertType ? `<em>Voir les éléments ${icon('arrowRight')}</em>` : page ? `<button type="button" data-analysis-go="${page}">${action} ${icon('arrowRight')}</button>` : ''}</article>`).join('');
  }

  function createHistoricalPlatformMetric(summary = {}, platform = 'All') {
    return window.PerformanceKpiService.createHistoricalMetric(summary, platform);
  }

  function aggregateSelectedSprintMetric(sprints, platform = 'All') {
    const data = window.FakeDataService.getDashboardData();
    const context = window.AppStateService.getContext();
    const metrics = sprints.map((sprint) => window.PerformanceKpiService.getSprintPlatformMetrics(
      data,
      sprint,
      { epicId: context.epicId, strictEpic: data.source === 'jira' },
    )[platform]);
    return window.PerformanceKpiService.aggregateMetrics(metrics, platform);
  }

  function renderMultiSprintAnalysis(data, context) {
    state.selectedAlert = null;
    const selectedSprints = data.sprints.filter((sprint) => context.sprintIds.includes(sprint.id));
    const epic = data.epics.find((item) => item.id === context.epicId) || data.epics[0];
    const platformKpis = {
      All: aggregateSelectedSprintMetric(selectedSprints, 'All'),
      Web: aggregateSelectedSprintMetric(selectedSprints, 'Web'),
      Mobile: aggregateSelectedSprintMetric(selectedSprints, 'Mobile'),
    };
    const scopedMetric = platformKpis[context.platform] || platformKpis.All;
    const health = window.PerformanceKpiService.calculateHealth(scopedMetric);
    const healthScore = health.score;
    const forecast = window.PerformanceKpiService.calculateDeliveryForecast(scopedMetric, {
      isActive: selectedSprints.some((sprint) => sprint.id === data.currentSprint.id),
      daysRemaining: data.currentSprint.daysRemaining,
    });
    const reliabilityRate = window.PerformanceKpiService.calculateDeliveryReliability(scopedMetric);
    const qualityRate = window.PerformanceKpiService.calculateQuality(scopedMetric.openBugs, scopedMetric.totalTickets);
    const riskLabel = forecast.value;
    const riskTone = forecast.tone === 'danger' ? 'critical' : forecast.tone === 'warning' ? 'warning' : 'stable';
    const metrics = { platformKpis, health, healthScore, forecast, reliabilityRate, qualityRate };

    document.getElementById('page-content').innerHTML = `
      <section class="module-page analysis-page page-enter">
        <header class="analysis-page-header"><div><span class="module-kicker">${epic.key} · ${context.platform === 'All' ? 'Global' : context.platform}</span><h2>Analyse consolidée</h2><p>${selectedSprints.length} sprints sélectionnés pour l’Epic ${epic.name}.</p></div></header>
        <div class="analysis-risk-summary">
          <article class="analysis-risk-lead"><span>Risque consolidé de l’Epic</span><strong class="${riskTone}">${riskLabel}</strong><p>Score de risque : ${forecast.riskScore}/8, calculé avec les mêmes règles que le Dashboard.</p></article>
          <div class="analysis-risk-facts aggregate">
            <button type="button" disabled><span>${icon('percentage')}</span><small>Complétion</small><strong>${scopedMetric.completionRate}%</strong><em>livré / planifié</em></button>
            <button type="button" disabled><span>${icon('target')}</span><small>Fiabilité</small><strong>${reliabilityRate}%</strong><em>score consolidé</em></button>
            <button type="button" disabled><span>${icon('quality')}</span><small>Qualité</small><strong>${qualityRate}%</strong><em>sans bug ouvert</em></button>
            <button type="button" disabled><span>${icon('blocked')}</span><small>Blocage</small><strong>${window.PerformanceKpiService.calculateBlockage(scopedMetric.ticketsBlocked, scopedMetric.totalTickets)}%</strong><em>${scopedMetric.ticketsBlocked} ticket${scopedMetric.ticketsBlocked > 1 ? 's' : ''}</em></button>
          </div>
        </div>
        ${createPlatformInsights(metrics, context.platform)}
        ${createImpactUrgencyMatrix(data, context, true)}
        <div class="analysis-action-grid analysis-action-grid-simple"><article class="analysis-panel analysis-recommendations-panel"><div class="analysis-panel-heading"><div><span>Lecture consolidée</span><h3>Interprétation</h3><p>Les données individuelles restent disponibles pour un sprint unique.</p></div></div><div class="analysis-recommendations"><article class="analysis-recommendation info"><span>${icon('info')}</span><div><strong>${selectedSprints.length} sprints inclus dans le calcul</strong><p>Décochez des sprints dans les filtres de pilotage pour mesurer immédiatement leur influence sur les résultats.</p></div></article></div></article></div>
      </section>`;
  }

  function getSprintMetric(sprint, platform, data) {
    const metrics = window.PerformanceKpiService.getSprintPlatformMetrics(
      data,
      sprint,
      { epicId: window.AppStateService.getContext().epicId, strictEpic: data.source === 'jira' },
    );
    return metrics[platform] || metrics.All;
  }

  function createVariationValue(currentValue, previousValue, suffix = '', inverse = false) {
    if (previousValue === null || previousValue === undefined) {
      return '<span class="analysis-variation neutral">Historique indisponible</span>';
    }
    const delta = currentValue - previousValue;
    const isPositive = inverse ? delta < 0 : delta > 0;
    const tone = delta === 0 ? 'neutral' : isPositive ? 'positive' : 'negative';
    const sign = delta > 0 ? '+' : '';
    return `<span class="analysis-variation ${tone}">${delta === 0 ? 'Stable' : `${sign}${delta}${suffix}`}</span>`;
  }

  function createStoredVariation(delta, suffix = '', inverse = false) {
    if (delta === null || delta === undefined) {
      return '<span class="analysis-variation neutral">Historique indisponible</span>';
    }
    const isPositive = inverse ? delta < 0 : delta > 0;
    const tone = delta === 0 ? 'neutral' : isPositive ? 'positive' : 'negative';
    const sign = delta > 0 ? '+' : '';
    return `<span class="analysis-variation ${tone}">${delta === 0 ? 'Stable' : `${sign}${delta}${suffix}`}</span>`;
  }

  function createSprintVariations(selectedSprint, previousSprint, scopedMetric, previousMetric, data) {
    const usesSqlHistory = data.source === 'jira';
    const history = usesSqlHistory ? window.KpiHistoryService?.getHistory() : null;
    const previousLabel = usesSqlHistory
      ? history?.previous?.capturedAtUtc
        ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(history.previous.capturedAtUtc))
        : 'aucune mesure antérieure'
      : previousSprint?.id || 'aucun sprint antérieur';
    const reliability = window.PerformanceKpiService.calculateDeliveryReliability(scopedMetric);
    const previousReliability = previousMetric ? window.PerformanceKpiService.calculateDeliveryReliability(previousMetric) : null;
    const quality = window.PerformanceKpiService.calculateQuality(scopedMetric.openBugs, scopedMetric.totalTickets);
    const previousQuality = previousMetric ? window.PerformanceKpiService.calculateQuality(previousMetric.openBugs, previousMetric.totalTickets) : null;
    const blockageRate = window.PerformanceKpiService.calculateBlockage(scopedMetric.ticketsBlocked, scopedMetric.totalTickets);
    const previousBlockageRate = previousMetric ? window.PerformanceKpiService.calculateBlockage(previousMetric.ticketsBlocked, previousMetric.totalTickets) : null;
    const variation = (metric, currentValue, previousValue, inverse = false) => usesSqlHistory
      ? createStoredVariation(history?.deltas?.[metric] ?? null, ' points de %', inverse)
      : createVariationValue(currentValue, previousValue, ' points de %', inverse);
    const variations = [
      ['percentage', 'Complétion', `${scopedMetric.completionRate} %`, variation('completionRate', scopedMetric.completionRate, previousMetric?.completionRate)],
      ['target', 'Fiabilité', `${reliability} %`, variation('reliabilityRate', reliability, previousReliability)],
      ['quality', 'Qualité', `${quality} %`, variation('qualityRate', quality, previousQuality)],
      ['blocked', 'Blocage', `${blockageRate} %`, variation('blockageRate', blockageRate, previousBlockageRate, true)],
    ];

    const title = usesSqlHistory ? 'Par rapport à la mesure précédente' : 'Par rapport au sprint précédent';
    return `<section class="analysis-variations-section"><div class="analysis-section-title"><div><span>Évolution</span><h3>${title}</h3></div><p>${selectedSprint.id} comparé à ${previousLabel}, sur le même périmètre.</p></div><div class="analysis-variations-grid">${variations.map(([iconName, label, value, variationMarkup]) => `<article><span class="analysis-variation-icon">${icon(iconName)}</span><div><small>${label}</small><strong>${value}</strong></div>${variationMarkup}</article>`).join('')}</div></section>`;
  }

  function createRiskExplanation(metrics, scopedMetric) {
    if (!state.riskExplanationOpen) return '';
    const forecast = metrics.forecast || window.PerformanceKpiService.calculateDeliveryForecast(scopedMetric, { isActive: false });
    return `<div class="analysis-risk-explanation" id="analysis-risk-explanation"><div class="analysis-risk-formula"><span>Facteurs cumulés</span><strong>${forecast.factors.reduce((total, factor) => total + factor.score, 0)}</strong><i>=</i><span>Score de risque</span><strong>${forecast.riskScore} / 8</strong></div><div class="analysis-risk-breakdown">${forecast.factors.map((factor) => `<span><small>${factor.label}</small><strong>${factor.score} point${factor.score > 1 ? 's' : ''}</strong><em>+${factor.score}</em></span>`).join('')}</div><p>Le risque est <b>Stable</b> sous 2 points, <b>À surveiller</b> entre 2 et 3 points, et <b>Critique</b> à partir de 4 points. Cette règle est identique à celle du Dashboard.</p></div>`;
  }

  function getAlertItems(alertType, data, metrics, isHistorical) {
    if (isHistorical) return [];
    const asTicket = (ticket) => ({ kind: 'Ticket', id: ticket.id, title: ticket.title, meta: `${ticket.platform} · ${ticket.status} · ${ticket.points} points`, description: ticket.description, tone: ticket.status === 'Blocked' ? 'critical' : 'info' });
    const asBug = (bug) => ({ kind: 'Bug', id: bug.id, title: bug.title, meta: `${bug.platform} · ${bug.severity} · ${bug.status}`, description: bug.description, tone: bug.severity === 'Critical' ? 'critical' : 'warning', linkedTicket: bug.linkedTicket });
    const asPullRequest = (pullRequest) => ({ kind: 'Pull request', id: `#${pullRequest.id}`, title: pullRequest.title, meta: `${pullRequest.repository} · ${pullRequest.author} · ${pullRequest.checks}`, description: pullRequest.description, tone: pullRequest.checks === 'Failed' ? 'critical' : 'warning' });

    if (alertType === 'blocked') return metrics.blockedTickets.filter(Boolean).map(asTicket);
    if (alertType === 'bugs') {
      const bugs = metrics.criticalBugs.filter(Boolean);
      const linkedTicketIds = new Set(bugs.map((bug) => bug.linkedTicket).filter(Boolean));
      return [...bugs.map(asBug), ...data.tickets.filter((ticket) => linkedTicketIds.has(ticket.id)).map(asTicket)];
    }
    if (alertType === 'overload') {
      const names = new Set(metrics.overloadedMembers.map((member) => member.name));
      return data.tickets.filter((ticket) => names.has(ticket.assignee) && ticket.status !== 'Done').map(asTicket);
    }
    if (alertType === 'checks') return metrics.failedChecks.map(asPullRequest);
    if (alertType === 'reviews') return metrics.reviewerlessPullRequests.map(asPullRequest);
    if (alertType.startsWith('item:')) {
      const [, kind, id] = alertType.split(':');
      if (kind === 'bug') {
        const bug = data.bugs.find((item) => item.id === id);
        const linkedTicket = bug?.linkedTicket ? data.tickets.find((ticket) => ticket.id === bug.linkedTicket) : null;
        return [bug ? asBug(bug) : null, linkedTicket ? asTicket(linkedTicket) : null].filter(Boolean);
      }
      return data.tickets.filter((ticket) => ticket.id === id).map(asTicket);
    }
    return [];
  }

  function getAlertTitle(alertType) {
    if (alertType === 'blocked') return 'Tickets bloqués';
    if (alertType === 'bugs') return 'Bugs critiques';
    if (alertType === 'overload') return 'Tickets liés aux surcharges';
    if (alertType === 'checks') return 'Contrôles en échec';
    if (alertType === 'reviews') return 'Pull requests sans reviewer';
    return 'Élément analysé';
  }

  function createAlertDrawer(data, metrics, isHistorical) {
    if (!state.selectedAlert) return '';
    const items = getAlertItems(state.selectedAlert, data, metrics, isHistorical);
    return `<div class="analysis-drawer-backdrop" id="analysis-drawer-backdrop"><aside class="analysis-alert-drawer" role="dialog" aria-modal="true" aria-labelledby="analysis-drawer-title"><header><div><span>Éléments concernés</span><h3 id="analysis-drawer-title">${getAlertTitle(state.selectedAlert)}</h3></div><button type="button" id="close-analysis-drawer" aria-label="Fermer le détail">${icon('close')}</button></header><div class="analysis-alert-drawer-context"><span>${window.AppStateService.getContext().sprintId}</span><span>${window.AppStateService.getContext().platform === 'All' ? 'Global' : window.AppStateService.getContext().platform}</span><strong>${items.length} résultat${items.length > 1 ? 's' : ''}</strong></div><div class="analysis-alert-items">${items.length ? items.map((item) => `<article class="${item.tone}"><div><span>${item.kind}</span><strong>${item.id}</strong></div><h4>${item.title}</h4><p>${item.description}</p><footer><span>${item.meta}</span>${item.linkedTicket ? `<strong>Ticket lié : ${item.linkedTicket}</strong>` : ''}</footer></article>`).join('') : `<div class="analysis-alert-empty">${icon('info')}<strong>Détail indisponible</strong><p>${isHistorical ? 'Les données historiques actuelles contiennent uniquement des totaux agrégés.' : 'Aucun élément ne correspond à cette alerte sur le périmètre sélectionné.'}</p></div>`}</div></aside></div>`;
  }

  function getMatrixLevel(item, dimension) {
    if (dimension === 'impact') {
      const value = item.kind === 'bug' ? item.data.impact : item.data.priority;
      if (['Critique', 'Élevé', 'Critical', 'High'].includes(value)) return 'high';
      if (['Modéré', 'Medium'].includes(value)) return 'medium';
      return 'low';
    }
    if (item.kind === 'ticket') return item.data.status === 'Blocked' ? 'high' : item.data.priority === 'High' ? 'medium' : 'low';
    if (item.data.severity === 'Critical' || item.data.ageDays >= item.data.targetDays) return 'high';
    if (item.data.severity === 'Major' || item.data.ageDays >= Math.ceil(item.data.targetDays * .6)) return 'medium';
    return 'low';
  }

  function createImpactUrgencyMatrix(data, context, isHistorical) {
    const matchesPlatform = (item) => context.platform === 'All' || item.platform === context.platform;
    const items = isHistorical ? [] : [
      ...data.bugs.filter((bug) => bug.status !== 'Closed' && matchesPlatform(bug)).map((bug) => ({ kind: 'bug', data: bug })),
      ...data.tickets.filter((ticket) => ticket.status === 'Blocked' && matchesPlatform(ticket)).map((ticket) => ({ kind: 'ticket', data: ticket })),
    ].map((item) => ({ ...item, impact: getMatrixLevel(item, 'impact'), urgency: getMatrixLevel(item, 'urgency') }));
    const levels = ['high', 'medium', 'low'];
    const labels = { high: 'Forte', medium: 'Moyenne', low: 'Faible' };
    const selectionLabel = context.sprintIds?.length > 1 ? `${context.sprintIds.length} sprints sélectionnés` : context.sprintId;

    const cells = levels.map((impact) => `<div class="analysis-matrix-row-label">${labels[impact]}</div>${['low', 'medium', 'high'].map((urgency) => {
      const cellItems = items.filter((item) => item.impact === impact && item.urgency === urgency);
      return `<div class="analysis-matrix-cell impact-${impact} urgency-${urgency}">${cellItems.map((item) => `<button type="button" data-analysis-item="item:${item.kind}:${item.data.id}" title="${item.data.title}"><span>${item.kind === 'bug' ? icon('bug') : icon('ticket')}</span>${item.data.id}</button>`).join('') || '<small>Aucun</small>'}</div>`;
    }).join('')}`).join('');

    return `<section class="analysis-matrix-section"><div class="analysis-section-title"><div><span>Priorisation</span><h3>Matrice Impact × Urgence</h3></div><p>Les éléments en haut à droite nécessitent une action immédiate.</p></div>${isHistorical ? `<div class="analysis-matrix-unavailable">${icon('info')}<div><strong>Matrice détaillée indisponible pour ${selectionLabel}</strong><p>Les tickets et bugs historiques ne sont pas encore présents dans les données fictives.</p></div></div>` : `<div class="analysis-matrix-layout"><div class="analysis-matrix-axis impact">Impact</div><div class="analysis-matrix-corner"></div><div class="analysis-matrix-column-label">Faible</div><div class="analysis-matrix-column-label">Moyenne</div><div class="analysis-matrix-column-label">Forte</div>${cells}<div class="analysis-matrix-axis urgency">Urgence →</div></div><div class="analysis-matrix-legend"><span><i class="bug"></i>Bug ouvert</span><span><i class="ticket"></i>Ticket bloqué</span><small>Cliquez sur un élément pour afficher son détail.</small></div>`}</section>`;
  }

  function createPlatformInsights(metrics, activePlatform) {
    const { Web: web, Mobile: mobile } = metrics.platformKpis;
    const laggingPlatform = web.completionRate < mobile.completionRate ? 'Web' : 'Mobile';
    const bugPlatform = web.openBugs > mobile.openBugs ? 'Web' : web.openBugs < mobile.openBugs ? 'Mobile' : 'les deux plateformes';
    const cards = [
      {
        key: 'web', label: 'Web', icon: 'web', metrics: web,
        alerts: [
          `Le Web atteint ${web.completionRate}% avec ${web.deliveredStoryPoints} points livrés.`,
          `${web.openBugs} bugs restent ouverts sur ce périmètre.`,
          bugPlatform === 'Web' ? 'Le Web concentre actuellement le plus de bugs ouverts.' : 'La pression qualité Web reste contenue.',
        ],
      },
      {
        key: 'mobile', label: 'Mobile', icon: 'mobile', metrics: mobile,
        alerts: [
          `${mobile.remainingStoryPoints} points restent à livrer sur Mobile.`,
          laggingPlatform === 'Mobile' ? 'Le Mobile est en retard par rapport au Web.' : 'La trajectoire Mobile reste supérieure à celle du Web.',
          mobile.ticketsBlocked ? `${mobile.ticketsBlocked} ticket Mobile est bloqué et nécessite une décision.` : 'Aucun blocage Mobile déclaré.',
        ],
      },
    ].filter((card) => activePlatform === 'All' || card.label === activePlatform);

    return `<section class="analysis-platform-section"><div class="analysis-section-title"><div><span>${activePlatform === 'All' ? 'Comparaison' : 'Périmètre actif'}</span><h3>${activePlatform === 'All' ? 'Web / Mobile' : activePlatform}</h3></div><p>Les écarts utiles pour décider où agir en priorité.</p></div><div class="analysis-platform-grid">${cards.map((card) => {
      const reliability = window.PerformanceKpiService.calculateDeliveryReliability(card.metrics);
      const quality = window.PerformanceKpiService.calculateQuality(card.metrics.openBugs, card.metrics.totalTickets);
      const reliabilityStatus = window.PerformanceKpiService.classifyHealthScore(reliability);
      const status = reliabilityStatus.tone === 'danger' ? 'critical' : reliabilityStatus.tone === 'warning' ? 'warning' : 'stable';
      return `<article class="analysis-platform-card ${card.key}"><div class="analysis-platform-head"><span>${icon(card.icon)}</span><div><small>Périmètre</small><h4>${card.label}</h4></div><strong class="${status}">${reliabilityStatus.label}</strong></div><div class="analysis-platform-score"><strong>${card.metrics.completionRate}%</strong><progress max="100" value="${card.metrics.completionRate}">${card.metrics.completionRate}%</progress><span>Fiabilité ${reliability}% · Qualité ${quality}%</span></div><ul>${card.alerts.map((alert) => `<li>${alert}</li>`).join('')}</ul></article>`;
    }).join('')}</div></section>`;
  }

  function bindEvents() {
    document.querySelectorAll('[data-analysis-filter]').forEach((control) => {
      control.addEventListener('change', () => {
        const key = control.dataset.analysisFilter;
        state[key] = key === 'period' ? Number(control.value) : control.value;
        render();
      });
    });

    document.querySelectorAll('[data-analysis-go]').forEach((button) => {
      button.addEventListener('click', () => {
        window.AppNavigation.navigate(button.dataset.analysisGo);
      });
    });

    const openAlert = (alertType) => {
      state.selectedAlert = alertType;
      render();
      document.getElementById('close-analysis-drawer')?.focus();
    };

    document.querySelectorAll('[data-analysis-alert]').forEach((element) => {
      element.addEventListener('click', () => openAlert(element.dataset.analysisAlert));
      element.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openAlert(element.dataset.analysisAlert);
        }
      });
    });

    document.querySelectorAll('[data-analysis-item]').forEach((button) => {
      button.addEventListener('click', () => openAlert(button.dataset.analysisItem));
    });

    document.getElementById('toggle-risk-explanation')?.addEventListener('click', () => {
      state.riskExplanationOpen = !state.riskExplanationOpen;
      render();
      document.getElementById('toggle-risk-explanation')?.focus();
    });

    const closeDrawer = () => {
      state.selectedAlert = null;
      render();
    };
    document.getElementById('close-analysis-drawer')?.addEventListener('click', closeDrawer);
    document.getElementById('analysis-drawer-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) closeDrawer();
    });
    document.getElementById('page-content').onkeydown = (event) => {
      if (event.key === 'Escape' && state.selectedAlert) closeDrawer();
    };
  }

  function render() {
    const container = document.getElementById('page-content');
    try {
    const data = window.FakeDataService.getDashboardData();
    if (!data?.sprints?.length) {
      window.ViewStateService.render(container, 'empty', {
        title: 'Aucune analyse disponible',
        message: 'Sélectionnez un sprint contenant des données pour calculer les risques et variations.',
      });
      return;
    }
    const context = window.AppStateService.getContext();
    const availableSprintIds = context.sprintIds.filter((sprintId) => data.sprints.some((sprint) => sprint.id === sprintId));
    if (!availableSprintIds.length) {
      window.ViewStateService.render(container, 'noResults', {
        title: 'Aucun sprint ne correspond au filtre',
        message: 'Réinitialisez les filtres de pilotage pour retrouver les analyses disponibles.',
      });
      return;
    }
    if (context.sprintIds.length > 1) {
      renderMultiSprintAnalysis(data, context);
      return;
    }
    const selectedSprint = data.sprints.find((sprint) => sprint.id === context.sprintId) || data.sprints[0];
    const selectedSprintIndex = data.sprints.findIndex((sprint) => sprint.id === selectedSprint.id);
    const previousSprint = data.sprints[selectedSprintIndex + 1] || null;
    const metrics = getAnalysis(data);
    const isHistorical = selectedSprint.id !== data.currentSprint.id;
    if (isHistorical) {
      const allCriticalBugs = (selectedSprint.platforms?.Web?.criticalBugs || 0) + (selectedSprint.platforms?.Mobile?.criticalBugs || 0);
      metrics.platformKpis = {
        All: createHistoricalPlatformMetric({ ...selectedSprint, criticalBugs: allCriticalBugs }, 'All'),
        Web: createHistoricalPlatformMetric(selectedSprint.platforms?.Web, 'Web'),
        Mobile: createHistoricalPlatformMetric(selectedSprint.platforms?.Mobile, 'Mobile'),
      };
      metrics.blockedTickets = Array.from({ length: selectedSprint.tickets.blocked || 0 });
      metrics.criticalBugs = Array.from({ length: allCriticalBugs });
      metrics.overloadedMembers = [];
      metrics.failedChecks = [];
      metrics.reviewerlessPullRequests = [];
    }
    const scopedMetric = metrics.platformKpis[context.platform] || metrics.platformKpis.All;
    if (context.platform !== 'All') {
      metrics.blockedTickets = Array.from({ length: scopedMetric.ticketsBlocked || 0 });
      metrics.criticalBugs = Array.from({ length: scopedMetric.criticalBugs || 0 });
      if (!isHistorical) {
        const scopedTeam = [...data.developers, ...data.testers]
          .filter((member) => member.teamPlatforms.includes(context.platform));
        const scopedNames = new Set(scopedTeam.map((member) => member.name));
        metrics.overloadedMembers = metrics.overloadedMembers.filter((member) => scopedNames.has(member.name));
        metrics.failedChecks = metrics.failedChecks.filter((pullRequest) => scopedNames.has(pullRequest.author));
        metrics.reviewerlessPullRequests = metrics.reviewerlessPullRequests.filter((pullRequest) => scopedNames.has(pullRequest.author));
      }
    }
    metrics.health = window.PerformanceKpiService.calculateHealth(scopedMetric, {
      overloadedMembers: metrics.overloadedMembers.length,
      failedChecks: metrics.failedChecks.length,
    });
    metrics.healthScore = metrics.health.score;
    metrics.forecast = window.PerformanceKpiService.calculateDeliveryForecast(scopedMetric, {
      isActive: !isHistorical,
      daysRemaining: !isHistorical ? data.currentSprint.daysRemaining : 0,
    });
    const previousMetric = previousSprint ? getSprintMetric(previousSprint, context.platform, data) : null;
    const riskCount = metrics.criticalBugs.length + metrics.blockedTickets.length + metrics.overloadedMembers.length + metrics.failedChecks.length;
    const riskLabel = metrics.forecast.value;
    const riskTone = metrics.forecast.tone === 'danger' ? 'critical' : metrics.forecast.tone === 'warning' ? 'warning' : 'stable';
    const teamCapacityAvailable = data.capabilities?.teamCapacity !== false;
    const githubAvailable = data.capabilities?.github !== false;
    const githubChecksAvailable = githubAvailable && data.capabilities?.githubChecks !== false;

    document.getElementById('page-content').innerHTML = `
      <section class="module-page analysis-page page-enter">
        <header class="analysis-page-header">
          <div><span class="module-kicker">${selectedSprint.id} · ${context.platform === 'All' ? 'Global' : context.platform}</span><h2>Analyse</h2><p>Concentrez-vous sur les risques, les écarts Web/Mobile et les actions prioritaires.</p></div>
        </header>

        <div class="analysis-risk-summary">
          <article class="analysis-risk-lead"><span>${context.platform === 'All' ? 'Risque global du sprint' : `Risque du périmètre ${context.platform}`}</span><strong class="${riskTone}">${riskLabel}</strong><p>${riskCount} signal${riskCount === 1 ? '' : 'aux'} requiert${riskCount === 1 ? '' : 'ent'} une action.</p><button type="button" id="toggle-risk-explanation" aria-expanded="${state.riskExplanationOpen}">${icon('info')} ${state.riskExplanationOpen ? 'Masquer le calcul' : 'Comprendre le calcul'}</button></article>
          <div class="analysis-risk-facts"><button type="button" data-analysis-alert="blocked" title="Tickets immobilisés par une dépendance ou une décision non résolue."><span>${icon('blocked')}</span><small>Tickets bloqués</small><strong>${metrics.blockedTickets.length}</strong><em>Voir les tickets</em></button><button type="button" data-analysis-alert="bugs" title="Anomalies critiques encore ouvertes sur le périmètre sélectionné."><span>${icon('bug')}</span><small>Bugs critiques</small><strong>${metrics.criticalBugs.length}</strong><em>Voir les tickets liés</em></button><button type="button" data-analysis-alert="overload" title="Membres dont la charge planifiée dépasse leur capacité disponible." ${teamCapacityAvailable ? '' : 'disabled'}><span>${icon('users')}</span><small>Surcharges</small><strong>${isHistorical || !teamCapacityAvailable ? '—' : metrics.overloadedMembers.length}</strong><em>${teamCapacityAvailable ? 'Voir les tickets liés' : 'Capacité indisponible dans Jira'}</em></button><button type="button" data-analysis-alert="checks" title="Pull requests dont les contrôles automatiques ne sont pas validés." ${githubChecksAvailable ? '' : 'disabled'}><span>${icon('pullRequest')}</span><small>Contrôles en échec</small><strong>${isHistorical || !githubChecksAvailable ? '—' : metrics.failedChecks.length}</strong><em>${githubChecksAvailable ? 'Voir les éléments' : 'Contrôles GitHub indisponibles'}</em></button></div>
        </div>

        ${createRiskExplanation(metrics, scopedMetric)}

        ${createSprintVariations(selectedSprint, previousSprint, scopedMetric, previousMetric, data)}

        ${createPlatformInsights(metrics, context.platform)}

        ${createImpactUrgencyMatrix(data, context, isHistorical)}

        <div class="analysis-action-grid analysis-action-grid-simple">
          <article class="analysis-panel analysis-recommendations-panel"><div class="analysis-panel-heading"><div><span>Actions prioritaires</span><h3>Alertes & recommandations</h3><p>Priorisées selon leur impact sur le sprint</p></div><span class="analysis-recommendation-count">${Math.min(4, metrics.criticalBugs.length + metrics.blockedTickets.length + metrics.overloadedMembers.length + metrics.reviewerlessPullRequests.length)}</span></div><div class="analysis-recommendations">${isHistorical ? '<article class="analysis-recommendation info"><span>i</span><div><strong>Analyse historique agrégée</strong><p>Les recommandations individuelles ne sont disponibles que pour le sprint actif.</p></div></article>' : createRecommendations(data, metrics)}</div></article>
        </div>

      </section>${createAlertDrawer(data, metrics, isHistorical)}`;

    bindEvents();
    } catch (error) {
      console.error('Impossible de calculer la vue Analyse.', error);
      window.ViewStateService.render(container, 'error', {
        title: 'Analyse indisponible',
        message: 'Le score de risque et les variations n’ont pas pu être calculés.',
      });
    }
  }

  window.AnalysisView = Object.freeze({ render });
}());
