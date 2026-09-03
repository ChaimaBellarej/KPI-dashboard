(function createRenderer() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let synchronizedAt = new Date();
  let activeDashboardKpiId = null;
  let activeDashboardAlertId = null;
  let activeDashboardChart = 'burndown';

  function formatTime(date) {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date);
  }

  function formatShortDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(new Date(`${value}T12:00:00`));
  }

  function formatSigned(value, suffix = '') {
    return `${value > 0 ? '+' : ''}${value}${suffix}`;
  }

  function aggregateBurndown(sprints) {
    const length = Math.max(...sprints.map((sprint) => sprint.burndown?.length || 0), 0);
    return Array.from({ length }, (_, index) => sprints.reduce((total, sprint) => {
      const values = sprint.burndown || [];
      return total + Number(values[index] ?? values.at(-1) ?? 0);
    }, 0));
  }

  function getDashboardContext(data) {
    const globalContext = window.AppStateService.getContext();
    const epic = data.epics.find((item) => item.id === globalContext.epicId) || data.epics[0];
    const selectedSprints = data.sprints.filter((sprint) => globalContext.sprintIds.includes(sprint.id));
    const safeSprints = selectedSprints.length ? selectedSprints : [data.sprints[0]];
    const metricSets = safeSprints.map((sprint) => window.PerformanceKpiService.getSprintPlatformMetrics(data, sprint));
    const platformKpis = Object.freeze({
      All: window.PerformanceKpiService.aggregateMetrics(metricSets.map((metrics) => metrics.All), 'All'),
      Web: window.PerformanceKpiService.aggregateMetrics(metricSets.map((metrics) => metrics.Web), 'Web'),
      Mobile: window.PerformanceKpiService.aggregateMetrics(metricSets.map((metrics) => metrics.Mobile), 'Mobile'),
    });
    const kpis = platformKpis[globalContext.platform] || platformKpis.All;
    const newestSprint = safeSprints[0];
    const oldestSprint = safeSprints.at(-1);
    const oldestIndex = data.sprints.findIndex((sprint) => sprint.id === oldestSprint.id);
    const previousSprints = data.sprints.slice(oldestIndex + 1, oldestIndex + 1 + safeSprints.length);
    const previousMetricSets = previousSprints.map((item) => window.PerformanceKpiService.getSprintPlatformMetrics(data, item));
    const previousPlatformKpis = previousMetricSets.length ? Object.freeze({
      All: window.PerformanceKpiService.aggregateMetrics(previousMetricSets.map((metrics) => metrics.All), 'All'),
      Web: window.PerformanceKpiService.aggregateMetrics(previousMetricSets.map((metrics) => metrics.Web), 'Web'),
      Mobile: window.PerformanceKpiService.aggregateMetrics(previousMetricSets.map((metrics) => metrics.Mobile), 'Mobile'),
    }) : platformKpis;
    const previousVelocity = (previousPlatformKpis[globalContext.platform] || previousPlatformKpis.All).velocity;
    const includesCurrentSprint = safeSprints.some((sprint) => sprint.id === data.currentSprint.id);
    const isMultiSprint = safeSprints.length > 1;
    const sprint = isMultiSprint ? {
      ...newestSprint,
      id: `${safeSprints.length} sprints`,
      name: `${epic.key} — ${epic.name}`,
      goal: epic.objective,
      startDate: oldestSprint.startDate,
      endDate: newestSprint.endDate,
      plannedPoints: platformKpis.All.plannedStoryPoints,
      deliveredPoints: platformKpis.All.deliveredStoryPoints,
      burndown: aggregateBurndown(safeSprints),
      previousVelocity,
      daysRemaining: includesCurrentSprint ? data.currentSprint.daysRemaining : 0,
    } : {
      ...newestSprint,
      previousVelocity,
      daysRemaining: includesCurrentSprint ? data.currentSprint.daysRemaining : 0,
    };

    return {
      sprint,
      selectedSprints: safeSprints,
      previousSprints,
      selectedEpic: epic,
      kpis,
      platformKpis,
      previousPlatformKpis,
      previousKpis: previousPlatformKpis[globalContext.platform] || previousPlatformKpis.All,
      activePlatform: globalContext.platform,
      isCurrentSprint: includesCurrentSprint,
      isMultiSprint,
    };
  }

  function createDecisionKpis(data, dashboardContext) {
    const { sprint, selectedSprints, previousSprints, kpis, previousKpis, activePlatform, isCurrentSprint } = dashboardContext;
    const snapshot = window.PerformanceKpiService.createDecisionSnapshot(data, kpis, previousKpis, {
      sprintIds: selectedSprints.map((item) => item.id),
      previousSprintIds: previousSprints.map((item) => item.id),
      platform: activePlatform,
      isActive: isCurrentSprint,
      daysRemaining: sprint.daysRemaining,
    });
    const {
      completionDelta, velocityDelta, blockageRate, previousBlockageRate, blockageDelta,
      qualityRate, previousQualityRate, qualityDelta, reliabilityRate, previousReliabilityRate,
      reliabilityDelta, completionStatus, blockageStatus, qualityStatus, reliabilityStatus, forecast,
    } = snapshot;
    const thresholds = window.PerformanceKpiService.getThresholds();
    const riskScore = forecast.riskScore;
    const previousForecast = window.PerformanceKpiService.calculateDeliveryForecast(previousKpis, { isActive: false });
    const riskDelta = riskScore - previousForecast.riskScore;
    const velocityTarget = previousKpis.velocity || Math.round(kpis.plannedStoryPoints / Math.max(selectedSprints.length, 1));
    const velocityGap = kpis.velocity - velocityTarget;
    const completionGap = kpis.completionRate - thresholds.completion.targetAt;
    const reliabilityGap = reliabilityRate - thresholds.reliability.stableAt;
    const blockageGap = blockageRate - thresholds.blockage.criticalAbove;
    const qualityTarget = thresholds.quality.targetAt;
    const qualityGap = qualityRate - qualityTarget;
    const deltaLabel = (value, suffix = '') => value === 0 ? 'Stable' : formatSigned(value, suffix);
    const objectiveGap = (value, suffix = ' pts') => `${value > 0 ? '+' : ''}${value}${suffix}`;
    const reliabilityDriver = [
      ['complétion', kpis.completionRate],
      ['fluidité', 100 - blockageRate],
      ['qualité', qualityRate],
    ].sort((first, second) => first[1] - second[1])[0];

    return [
      {
        id: 'velocity', iconName: 'velocity', tone: 'green', label: selectedSprints.length > 1 ? 'Vélocité moyenne' : 'Vélocité', value: kpis.velocity, unit: 'points',
        delta: `${deltaLabel(velocityDelta, ' pts')} vs période`, deltaTone: velocityDelta < 0 ? 'bad' : '', caption: `Objectif ${velocityTarget} pts · Écart ${objectiveGap(velocityGap, ' pts')}`, cardTone: '',
        status: velocityDelta >= 0 ? 'Stable' : 'À surveiller', statusTone: velocityDelta >= 0 ? 'positive' : 'warning', explanation: 'Indique le volume moyen de story points réellement livré par sprint sur le périmètre actif.',
        formula: 'Total des points livrés ÷ nombre de sprints sélectionnés',
        facts: [['Sprints analysés', selectedSprints.length], ['Points livrés', `${kpis.deliveredStoryPoints} points`], ['Objectif', `${velocityTarget} points`], ['Période précédente', `${previousKpis.velocity} points`]],
        cause: kpis.ticketsBlocked ? `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's sont bloqués' : ' est bloqué'} et limite la capacité de livraison.` : velocityDelta < 0 ? 'La capacité livrée est inférieure à la période précédente.' : 'Le rythme de livraison progresse par rapport à la période précédente.',
        action: velocityDelta < 0 ? 'Identifier si la baisse vient d’un blocage, d’une surcharge ou d’un périmètre plus complexe.' : 'Utiliser cette tendance pour fiabiliser la prochaine planification.',
      },
      {
        id: 'completion', iconName: 'percentage', tone: 'blue', label: 'Taux de complétion', value: kpis.completionRate, unit: '%',
        delta: `${deltaLabel(completionDelta, ' pts')} vs période`, deltaTone: completionDelta < 0 ? 'bad' : '', caption: `Objectif ≥ ${thresholds.completion.targetAt}% · Écart ${objectiveGap(completionGap)}`, cardTone: completionStatus.key === 'healthy' ? 'featured' : '',
        status: completionStatus.label, statusTone: completionStatus.tone,
        explanation: 'Mesure la part du périmètre planifié réellement livrée sur les sprints et la plateforme sélectionnés.', formula: 'Story points livrés ÷ story points planifiés × 100',
        facts: [['Planifiés', `${kpis.plannedStoryPoints} points`], ['Livrés', `${kpis.deliveredStoryPoints} points`], ['Restants', `${kpis.remainingStoryPoints} points`], ['Objectif', `${thresholds.completion.targetAt} %`]],
        cause: `${kpis.remainingStoryPoints} points restent à livrer sur le périmètre sélectionné.`,
        action: completionStatus.key !== 'healthy' ? 'Prioriser les éléments les plus proches de Done et limiter l’ajout de nouveau périmètre.' : 'Maintenir le périmètre actuel et préparer la clôture.',
      },
      {
        id: 'reliability', iconName: 'target', tone: 'purple', label: 'Fiabilité de livraison', value: reliabilityRate, unit: '%',
        delta: `${deltaLabel(reliabilityDelta, ' pts')} vs période`, deltaTone: reliabilityDelta < 0 ? 'bad' : '', caption: `Objectif ≥ ${thresholds.reliability.stableAt}% · Écart ${objectiveGap(reliabilityGap)}`, cardTone: reliabilityStatus.key === 'stable' ? 'featured' : reliabilityStatus.key === 'critical' ? 'danger-card' : 'warning-card',
        status: reliabilityStatus.label, statusTone: reliabilityStatus.tone,
        explanation: 'Évalue la capacité à livrer de façon prévisible en combinant engagement tenu, fluidité du flux et qualité.',
        formula: '50 % complétion + 30 % fluidité sans blocage + 20 % qualité',
        facts: [['Fiabilité', `${reliabilityRate} %`], ['Complétion', `${kpis.completionRate} %`], ['Fluidité', `${100 - blockageRate} %`], ['Qualité', `${qualityRate} %`], ['Période précédente', `${previousReliabilityRate} %`]],
        cause: `Le facteur le plus faible est la ${reliabilityDriver[0]} à ${reliabilityDriver[1]} %.`,
        action: reliabilityStatus.key !== 'stable' ? `Améliorer prioritairement la ${reliabilityDriver[0]} avant d’augmenter le périmètre.` : 'Conserver ce niveau de stabilité et sécuriser les engagements du prochain sprint.',
      },
      {
        id: 'blockage', iconName: 'blocked', tone: 'orange', label: 'Taux de blocage', value: blockageRate, unit: '%',
        delta: `${deltaLabel(blockageDelta, ' pts')} vs période`, deltaTone: blockageDelta > 0 ? 'bad' : '', caption: `Objectif ≤ ${thresholds.blockage.criticalAbove}% · Écart ${objectiveGap(blockageGap)}`, cardTone: blockageStatus.key === 'critical' ? 'danger-card' : blockageRate ? 'warning-card' : '',
        status: blockageStatus.label, statusTone: blockageStatus.tone,
        explanation: 'Représente la proportion du flux actuellement immobilisée par une dépendance ou une décision non résolue.', formula: 'Tickets bloqués ÷ tickets totaux × 100',
        facts: [['Tickets bloqués', kpis.ticketsBlocked], ['Tickets totaux', kpis.totalTickets], ['Objectif maximal', `${thresholds.blockage.criticalAbove} %`], ['Période précédente', `${previousBlockageRate} %`]],
        cause: kpis.ticketsBlocked ? `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's immobilisent' : ' immobilise'} actuellement le flux.` : 'Aucun ticket n’est bloqué sur le périmètre actif.',
        action: kpis.ticketsBlocked ? 'Attribuer un responsable et une date de résolution à chaque blocage.' : 'Aucune action immédiate ; continuer à surveiller les dépendances.',
      },
      {
        id: 'quality', iconName: 'quality', tone: 'red', label: 'Qualité du sprint', value: qualityRate, unit: '%',
        delta: `${deltaLabel(qualityDelta, ' pts')} vs période`, deltaTone: qualityDelta < 0 ? 'bad' : '', caption: `Objectif ≥ ${qualityTarget}% · Écart ${objectiveGap(qualityGap)}`, cardTone: qualityStatus.key === 'critical' ? 'danger-card' : qualityStatus.key === 'watch' ? 'warning-card' : '',
        status: qualityStatus.label, statusTone: qualityStatus.tone,
        explanation: 'Mesure la part du périmètre sans anomalie encore ouverte afin de comparer la qualité entre périodes.', formula: '100 − (bugs ouverts ÷ tickets totaux × 100)',
        facts: [['Taux de qualité', `${qualityRate} %`], ['Bugs ouverts', kpis.openBugs], ['Bugs critiques', kpis.criticalBugs], ['Bugs corrigés', kpis.fixedBugs], ['Période précédente', `${previousQualityRate} %`]],
        cause: kpis.criticalBugs ? `${kpis.criticalBugs} anomalie critique dégrade directement la qualité du sprint.` : kpis.openBugs ? `${kpis.openBugs} bug${kpis.openBugs > 1 ? 's restent ouverts' : ' reste ouvert'}.` : 'Aucune anomalie ouverte ne dégrade le périmètre.',
        action: kpis.criticalBugs ? 'Traiter les anomalies critiques avant toute nouvelle livraison.' : kpis.openBugs ? 'Planifier les corrections selon leur impact métier.' : 'Maintenir les contrôles de non-régression.',
      },
      {
        id: 'risk', iconName: 'clock', tone: forecast.tone === 'danger' ? 'red' : 'orange', label: 'Risque global', value: forecast.value, unit: '',
        delta: `${deltaLabel(riskDelta, ' pts')} vs période`, deltaTone: riskDelta > 0 ? 'bad' : '', caption: `Objectif Stable · Score ${riskScore} / 8`, cardTone: `${forecast.cardTone} textual`,
        status: forecast.value, statusTone: forecast.tone, explanation: 'Combine l’avancement, le temps restant, les blocages et les anomalies critiques pour qualifier la trajectoire.',
        formula: 'Score de risque : complétion + délai restant + blocages + bugs critiques',
        facts: [['Score de risque', `${riskScore} / 8`], ['Jours restants', isCurrentSprint ? sprint.daysRemaining : 'Clôturé'], ['Points restants', `${kpis.remainingStoryPoints} points`], ['Période précédente', `${previousForecast.riskScore} / 8`]],
        cause: kpis.criticalBugs ? 'La présence d’un bug critique augmente fortement le risque.' : kpis.ticketsBlocked ? 'Les tickets bloqués constituent le principal facteur de risque.' : completionStatus.key !== 'healthy' ? 'La complétion reste sous l’objectif configuré.' : 'Aucun signal majeur ne dégrade actuellement la trajectoire.',
        action: riskScore >= 4 ? 'Arbitrer immédiatement les blocages et réduire le périmètre non essentiel.' : riskScore >= 2 ? 'Contrôler quotidiennement la trajectoire et sécuriser les validations.' : 'Conserver le rythme actuel et surveiller les nouveaux risques.',
      },
    ];
  }

  function createKpiCards(cards) {
    return cards.map((card) => `
      <button class="kpi-card ${card.cardTone}" type="button" data-dashboard-kpi="${card.id}" aria-label="${card.label}. ${card.explanation}" title="${card.explanation}">
        <div class="kpi-head"><span class="kpi-icon ${card.tone}">${icon(card.iconName)}</span><span class="kpi-delta ${card.deltaTone}">${card.delta}</span></div>
        <p>${card.label}<span class="kpi-term-info" aria-hidden="true">${icon('info')}</span></p><strong>${card.value}${card.unit ? `<small> ${card.unit}</small>` : ''}</strong><span>${card.caption}</span>
      </button>`).join('');
  }

  function createKpiDetailDrawer(card) {
    if (!card) return '';
    const facts = card.facts.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('');
    return `<div class="ticket-drawer-backdrop dashboard-kpi-backdrop" id="dashboard-kpi-backdrop"><aside class="ticket-drawer dashboard-kpi-drawer" role="dialog" aria-modal="true" aria-labelledby="dashboard-kpi-title"><div class="ticket-drawer-header"><div><span class="kpi-icon ${card.tone}">${icon(card.iconName)}</span><strong>Lecture de l’indicateur</strong></div><button type="button" id="close-dashboard-kpi" aria-label="Fermer le détail">${icon('close')}</button></div><div class="ticket-drawer-content"><div class="dashboard-kpi-drawer-value"><span id="dashboard-kpi-title">${card.label}</span><strong>${card.value}${card.unit ? `<small> ${card.unit}</small>` : ''}</strong><i class="${card.statusTone}">${card.status}</i></div><p class="dashboard-kpi-explanation">${card.explanation}</p><div class="ticket-detail-grid dashboard-kpi-facts">${facts}</div><section class="dashboard-kpi-cause"><span>${icon('lightbulb')}</span><div><strong>Cause principale</strong><p>${card.cause}</p></div></section><section class="dashboard-kpi-method"><span>${icon('info')}</span><div><strong>Méthode de calcul</strong><p>${card.formula}</p></div></section><section class="dashboard-kpi-action"><span>${icon('target')}</span><div><strong>Décision recommandée</strong><p>${card.action}</p></div></section></div></aside></div>`;
  }

  function createDashboardBurndown(sprint, kpis, activePlatform) {
    const sourceValues = sprint.burndown || [];
    if (sourceValues.length < 2) return '<p class="sprint-chart-empty">Burndown indisponible pour ce sprint.</p>';
    const ratio = activePlatform === 'All' ? 1 : kpis.plannedStoryPoints / Math.max(sprint.plannedPoints, 1);
    const values = sourceValues.map((value) => Math.round(value * ratio));
    values[0] = kpis.plannedStoryPoints;
    const width = 640;
    const height = 180;
    const left = 44;
    const right = 14;
    const top = 14;
    const bottom = 30;
    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;
    const maximum = Math.max(kpis.plannedStoryPoints, ...values, 1);
    const toX = (index) => left + ((index / (values.length - 1)) * chartWidth);
    const toY = (value) => top + chartHeight - ((value / maximum) * chartHeight);
    const actualPoints = values.map((value, index) => `${toX(index)},${toY(value)}`).join(' ');
    const idealValues = values.map((value, index) => maximum * (1 - (index / (values.length - 1))));
    const idealPoints = idealValues.map((value, index) => `${toX(index)},${toY(value)}`).join(' ');
    const grid = [0, .25, .5, .75, 1].map((gridRatio) => {
      const value = Math.round(maximum * gridRatio);
      const y = toY(value);
      return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}"></line><text x="${left - 9}" y="${y + 4}">${value}</text>`;
    }).join('');
    const points = values.map((value, index) => `<circle class="sprint-burndown-point" cx="${toX(index)}" cy="${toY(value)}" r="3"><title>Jour ${index + 1} : ${value} points restants</title></circle>`).join('');
    const labels = values.map((value, index) => (index % 2 === 0 || index === values.length - 1) ? `<text class="sprint-burndown-day" x="${toX(index)}" y="${height - 10}">J${index + 1}</text>` : '').join('');
    const scopeLabel = activePlatform === 'All' ? 'Reste réel' : `Reste estimé · ${activePlatform}`;

    return `<div class="sprint-burndown-wrap"><svg class="sprint-burndown-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Burndown ${activePlatform === 'All' ? 'global' : activePlatform} du ${sprint.id}"><g class="sprint-burndown-grid">${grid}</g><polyline class="sprint-burndown-ideal" points="${idealPoints}"><title>Trajectoire idéale de ${maximum} à 0 point</title></polyline><polyline class="sprint-burndown-actual" points="${actualPoints}"><title>${scopeLabel}</title></polyline>${points}${labels}</svg><div class="sprint-chart-legend"><span class="actual"><i></i>${scopeLabel}</span><span class="ideal"><i></i>Trajectoire idéale</span><strong class="${values.at(-1) > 0 ? 'warning' : 'stable'}">${values.at(-1)} points restants</strong></div></div>`;
  }

  function createDashboardSprintCharts(sprint, kpis, platformKpis, previousPlatformKpis, activePlatform) {
    const platforms = activePlatform === 'All' ? ['Web', 'Mobile'] : [activePlatform];
    const platformRows = platforms.map((platformName) => {
      const metrics = platformKpis[platformName];
      const previousMetrics = previousPlatformKpis[platformName] || metrics;
      const rateDelta = metrics.completionRate - previousMetrics.completionRate;
      const tooltip = `${platformName} : ${metrics.deliveredStoryPoints} points livrés sur ${metrics.plannedStoryPoints}. Évolution ${rateDelta >= 0 ? '+' : ''}${rateDelta} points.`;
      return `<div class="sprint-chart-row ${platformName.toLowerCase()} has-chart-tooltip" tabindex="0" data-chart-tooltip="${tooltip}"><div><span>${icon(platformName === 'Web' ? 'web' : 'mobile')} ${platformName}</span><strong>${metrics.completionRate}%</strong></div><progress max="100" value="${metrics.completionRate}">${metrics.completionRate}%</progress><small>${metrics.deliveredStoryPoints} / ${metrics.plannedStoryPoints} points livrés <b class="sprint-chart-delta ${rateDelta < 0 ? 'negative' : 'positive'}">${rateDelta >= 0 ? '+' : ''}${rateDelta} points</b></small></div>`;
    }).join('');
    const statuses = [
      ['To Do', 'todo', kpis.ticketsToDo],
      ['En cours', 'progress', kpis.ticketsInProgress],
      ['Testing', 'testing', kpis.ticketsTesting || 0],
      ['Done', 'done', kpis.ticketsDone],
      ['Bloqués', 'blocked', kpis.ticketsBlocked],
    ];
    const total = statuses.reduce((totalValue, status) => totalValue + status[2], 0);
    let offset = 0;
    const segments = statuses.map(([label, tone, count]) => {
      const share = total ? (count / total) * 100 : 0;
      const segment = `<circle class="sprint-donut-segment ${tone}" cx="21" cy="21" r="15.9155" stroke-dasharray="${share} ${100 - share}" stroke-dashoffset="${-offset}"><title>${label} : ${count}</title></circle>`;
      offset += share;
      return segment;
    }).join('');
    const legend = statuses.map(([label, tone, count]) => {
      const share = total ? Math.round((count / total) * 100) : 0;
      return `<span class="has-chart-tooltip" tabindex="0" data-chart-tooltip="${label} : ${count} ticket${count > 1 ? 's' : ''}, soit ${share}% du périmètre"><i class="${tone}"></i><small>${label}</small><strong>${count}</strong></span>`;
    }).join('');
    const scopeLabel = activePlatform === 'All' ? 'Global' : activePlatform;
    const views = {
      burndown: {
        label: 'Burndown', eyebrow: activePlatform === 'All' ? 'Trajectoire globale' : `Projection ${activePlatform}`,
        title: sprint.id.includes('sprints') ? `Burndown consolidé · ${sprint.id}` : `Burndown du ${sprint.id}`, meta: `${sprint.burndown?.length || 0} jours suivis`,
        content: createDashboardBurndown(sprint, kpis, activePlatform),
      },
      platforms: {
        label: 'Web / Mobile', eyebrow: 'Story points',
        title: activePlatform === 'All' ? 'Avancement Web / Mobile' : `Avancement ${activePlatform}`,
        meta: `<div class="platform-chart-legend">${platforms.map((platformName) => `<span class="${platformName.toLowerCase()}"><i></i>${platformName}</span>`).join('')}</div>`,
        content: `<div class="sprint-progress-chart">${platformRows}</div>`,
      },
      statuses: {
        label: 'Statuts', eyebrow: 'Workflow', title: 'Répartition des tickets', meta: scopeLabel,
        content: `<div class="sprint-status-chart"><div class="sprint-donut"><svg viewBox="0 0 42 42" role="img" aria-label="Répartition de ${total} tickets"><circle class="sprint-donut-track" cx="21" cy="21" r="15.9155"></circle>${segments}</svg><div><strong>${total}</strong><span>tickets</span></div></div><div class="sprint-status-legend">${legend}</div></div>`,
      },
    };
    const activeView = views[activeDashboardChart] || views.burndown;
    const tabs = Object.entries(views).map(([key, view]) => `<button type="button" role="tab" data-dashboard-chart="${key}" aria-selected="${key === activeDashboardChart}" aria-controls="dashboard-chart-panel" class="${key === activeDashboardChart ? 'active' : ''}">${view.label}</button>`).join('');

    return `<section class="dashboard-sprint-analytics" id="sprint-charts"><div class="dashboard-section-heading"><div><span>Suivi</span><h3>Avancement du sprint</h3></div><p>${sprint.id} · ${scopeLabel}</p></div><div class="dashboard-chart-shell"><div class="dashboard-chart-tabs" role="tablist" aria-label="Choisir le graphique du sprint">${tabs}</div><article class="sprint-chart-card dashboard-chart-focus dashboard-chart-${activeDashboardChart}" id="dashboard-chart-panel" role="tabpanel"><div class="sprint-chart-heading"><div><span>${activeView.eyebrow}</span><h4>${activeView.title}</h4></div>${typeof activeView.meta === 'string' && activeView.meta.startsWith('<') ? activeView.meta : `<strong>${activeView.meta}</strong>`}</div>${activeView.content}</article></div></section>`;
  }

  function createDashboardAlerts(data, kpis, sprint, isCurrentSprint, activePlatform) {
    const matchesPlatform = (item) => activePlatform === 'All' || item.platform === activePlatform;
    const blockedTicket = isCurrentSprint ? data.tickets.find((ticket) => matchesPlatform(ticket) && ticket.status === 'Blocked') : null;
    const openBugs = data.bugs.filter((bug) => matchesPlatform(bug) && bug.status !== 'Closed');
    const criticalBug = isCurrentSprint ? openBugs.find((bug) => bug.severity === 'Critical') : null;
    const priorityBug = criticalBug || (isCurrentSprint ? openBugs[0] : null);
    const team = [...data.developers, ...data.testers];
    const pendingReviews = data.pullRequests.filter((pullRequest) => {
      if (pullRequest.status === 'Merged') return false;
      if (activePlatform === 'All') return true;
      return team.find((member) => member.name === pullRequest.author)?.teamPlatforms.includes(activePlatform);
    });
    const alerts = [];

    if (kpis.ticketsBlocked > 0) {
      alerts.push({
        id: `blocked-${blockedTicket?.id || sprint.id}`, tone: 'critical', toneLabel: 'Critique', iconName: 'blocked',
        reference: blockedTicket?.id || `${kpis.ticketsBlocked} blocage${kpis.ticketsBlocked > 1 ? 's' : ''}`,
        title: blockedTicket?.title || `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's' : ''} à débloquer`,
        owner: blockedTicket?.assignee || 'Équipe projet', deadline: 'Aujourd’hui', scope: activePlatform === 'All' ? 'Global' : activePlatform,
        cause: blockedTicket?.description || 'Une dépendance ou une décision externe empêche la progression du périmètre.',
        impact: `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's' : ''} immobilisé${kpis.ticketsBlocked > 1 ? 's' : ''} et ${kpis.remainingStoryPoints} points encore non livrés.`,
        action: 'Nommer un décideur, confirmer la prochaine action et fixer une échéance de résolution aujourd’hui.',
      });
    }
    if (kpis.openBugs > 0) {
      alerts.push({
        id: `bug-${priorityBug?.id || sprint.id}`, tone: criticalBug ? 'critical' : 'warning', toneLabel: criticalBug ? 'Critique' : 'À surveiller', iconName: 'bug',
        reference: priorityBug?.id || `${kpis.openBugs} bug${kpis.openBugs > 1 ? 's' : ''}`,
        title: priorityBug?.title || `${kpis.openBugs} anomalie${kpis.openBugs > 1 ? 's' : ''} encore ouverte${kpis.openBugs > 1 ? 's' : ''}`,
        owner: priorityBug?.assignee || 'Équipe QA', deadline: criticalBug ? 'Aujourd’hui' : 'Avant clôture', scope: activePlatform === 'All' ? 'Global' : activePlatform,
        cause: priorityBug?.description || 'Des anomalies restent ouvertes sur le périmètre analysé.',
        impact: criticalBug ? 'Une anomalie critique peut empêcher ou fragiliser la livraison.' : `${kpis.openBugs} anomalie${kpis.openBugs > 1 ? 's' : ''} à prioriser selon leur impact métier.`,
        action: priorityBug?.recommendation || 'Trier les anomalies par sévérité et sécuriser les corrections avant la livraison.',
      });
    }
    if (isCurrentSprint && pendingReviews.length > 0) {
      const pullRequest = pendingReviews[0];
      alerts.push({
        id: `review-${pullRequest.id}`, tone: 'warning', toneLabel: 'À surveiller', iconName: 'pullRequest', reference: `Pull request (PR) #${pullRequest.id}`,
        title: pullRequest.title, owner: pullRequest.author, deadline: 'Sous 24 h', scope: activePlatform === 'All' ? 'Global' : activePlatform,
        cause: `${pendingReviews.length} pull request${pendingReviews.length > 1 ? 's' : ''} attend${pendingReviews.length > 1 ? 'ent' : ''} encore une validation.`,
        impact: 'Une revue tardive peut décaler la fusion, les tests et la mise à disposition du périmètre.',
        action: `Prioriser la revue par ${pullRequest.reviewers?.[0] || 'un membre disponible'} et statuer sur les contrôles en attente.`,
      });
    }

    return alerts.slice(0, 3);
  }

  function createDashboardAlertList(alerts) {
    return alerts.map((alert) => `<button type="button" class="alert-item dashboard-priority-item ${alert.tone}" data-dashboard-alert="${alert.id}" aria-label="Consulter ${alert.reference} : ${alert.title}"><span class="alert-icon" aria-hidden="true">${icon(alert.iconName)}</span><div><small><i>${alert.toneLabel}</i>${alert.reference}</small><strong>${alert.title}</strong><p>${alert.owner} · ${alert.deadline}</p></div><em>Consulter ${icon('arrowRight')}</em></button>`).join('');
  }

  function createDashboardAlertDrawer(alert) {
    if (!alert) return '';
    return `<div class="ticket-drawer-backdrop dashboard-alert-backdrop" id="dashboard-alert-backdrop"><aside class="ticket-drawer dashboard-alert-drawer" role="dialog" aria-modal="true" aria-labelledby="dashboard-alert-title"><div class="ticket-drawer-header"><div><span class="alert-icon ${alert.tone}">${icon(alert.iconName)}</span><strong>Action prioritaire</strong></div><button type="button" id="close-dashboard-alert" aria-label="Fermer le détail de l’alerte">${icon('close')}</button></div><div class="ticket-drawer-content"><div class="dashboard-alert-heading"><span class="dashboard-alert-severity ${alert.tone}">${alert.toneLabel}</span><small>${alert.reference}</small><h2 id="dashboard-alert-title">${alert.title}</h2></div><div class="ticket-detail-grid dashboard-alert-facts"><div><span>Responsable</span><strong>${alert.owner}</strong></div><div><span>Échéance</span><strong>${alert.deadline}</strong></div><div><span>Périmètre</span><strong>${alert.scope}</strong></div></div><section class="dashboard-alert-section"><span>${icon('info')}</span><div><strong>Cause identifiée</strong><p>${alert.cause}</p></div></section><section class="dashboard-alert-section impact"><span>${icon('alert')}</span><div><strong>Impact sur le sprint</strong><p>${alert.impact}</p></div></section><section class="dashboard-alert-section action"><span>${icon('target')}</span><div><strong>Action recommandée</strong><p>${alert.action}</p></div></section></div></aside></div>`;
  }

  function closeDashboardKpiDetail() {
    const previousKpiId = activeDashboardKpiId;
    activeDashboardKpiId = null;
    renderHome();
    document.querySelector(`[data-dashboard-kpi="${previousKpiId}"]`)?.focus();
  }

  function closeDashboardAlertDetail() {
    const previousAlertId = activeDashboardAlertId;
    activeDashboardAlertId = null;
    renderHome();
    document.querySelector(`[data-dashboard-alert="${previousAlertId}"]`)?.focus();
  }

  function bindDashboardActions() {
    document.querySelectorAll('[data-dashboard-chart]').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeDashboardChart = tab.dataset.dashboardChart;
        renderHome();
        document.querySelector(`[data-dashboard-chart="${activeDashboardChart}"]`)?.focus();
      });
      tab.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const tabs = [...document.querySelectorAll('[data-dashboard-chart]')];
        const currentIndex = tabs.indexOf(tab);
        const nextIndex = event.key === 'Home' ? 0
          : event.key === 'End' ? tabs.length - 1
            : event.key === 'ArrowRight' ? (currentIndex + 1) % tabs.length
              : (currentIndex - 1 + tabs.length) % tabs.length;
        tabs[nextIndex].click();
      });
    });
    document.querySelectorAll('[data-dashboard-kpi]').forEach((card) => {
      card.addEventListener('click', () => {
        activeDashboardAlertId = null;
        activeDashboardKpiId = card.dataset.dashboardKpi;
        renderHome();
      });
    });
    document.querySelectorAll('[data-dashboard-alert]').forEach((alert) => {
      alert.addEventListener('click', () => {
        activeDashboardKpiId = null;
        activeDashboardAlertId = alert.dataset.dashboardAlert;
        renderHome();
      });
    });
    document.getElementById('close-dashboard-kpi')?.addEventListener('click', () => {
      closeDashboardKpiDetail();
    });
    document.getElementById('dashboard-kpi-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        closeDashboardKpiDetail();
      }
    });
    document.getElementById('close-dashboard-alert')?.addEventListener('click', closeDashboardAlertDetail);
    document.getElementById('dashboard-alert-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) closeDashboardAlertDetail();
    });
    document.querySelectorAll('[data-go]').forEach((button) => {
      button.addEventListener('click', () => {
        window.AppNavigation.navigate(button.dataset.go);
      });
    });

    document.querySelectorAll('[data-scroll-target]').forEach((button) => {
      button.addEventListener('click', () => {
        document.getElementById(button.dataset.scrollTarget)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

  }

  function renderHome() {
    const container = document.getElementById('page-content');
    try {
    const data = window.FakeDataService.getDashboardData();
    if (!data?.sprints?.length || !data?.epics?.length) {
      window.ViewStateService.render(container, 'empty', {
        title: 'Aucun sprint à afficher',
        message: 'Ajoutez un sprint et ses données pour activer les indicateurs du tableau de bord.',
      });
      return;
    }
    const dashboardContext = getDashboardContext(data);
    const { sprint, selectedSprints, selectedEpic, kpis, platformKpis, previousPlatformKpis, activePlatform, isCurrentSprint, isMultiSprint } = dashboardContext;
    const decisionKpis = createDecisionKpis(data, dashboardContext);
    const activeKpi = decisionKpis.find((card) => card.id === activeDashboardKpiId);
    const dashboardAlerts = createDashboardAlerts(data, kpis, sprint, isCurrentSprint, activePlatform);
    const activeAlert = dashboardAlerts.find((alert) => alert.id === activeDashboardAlertId);
    const forecastKpi = decisionKpis.find((card) => card.id === 'risk');
    const sprintState = isMultiSprint
      ? `<strong>${selectedSprints.length}</strong><span>sprints retenus</span>`
      : isCurrentSprint ? `<strong>${sprint.daysRemaining}</strong><span>jours restants</span>` : `<strong>${icon('done')}</strong><span>Sprint terminé</span>`;

    container.innerHTML = `
      <section class="dashboard page-enter">
        <article class="sprint-summary-bar">
          <div class="sprint-summary-main"><div class="sprint-id"><span>${isMultiSprint ? 'Epic' : isCurrentSprint ? 'Sprint actif' : 'Historique'}</span>${selectedEpic.key}<i class="sprint-health-status ${forecastKpi.statusTone}">${forecastKpi.value}</i></div><h2>${selectedEpic.name}</h2><p>${sprint.goal}</p></div>
          <div class="sprint-summary-meta"><div><span>Période</span><strong>${formatShortDate(sprint.startDate)} → ${formatShortDate(sprint.endDate)}</strong></div><div><span>Périmètre</span><strong>${activePlatform === 'All' ? 'Global · Web + Mobile' : activePlatform}</strong></div></div>
          <div class="sprint-summary-state"><div>${sprintState}<small>${kpis.remainingStoryPoints} points restants</small></div><span class="sprint-summary-sync"><i class="live-dot"></i><span id="sync-label">Actualisé à ${formatTime(synchronizedAt)}</span></span><button type="button" data-scroll-target="sprint-charts">Voir le suivi ${icon('arrowRight')}</button></div>
        </article>
        <div class="dashboard-section-heading"><div><span>Indicateurs clés</span><h3>Performance du sprint</h3></div><p>Les métriques indispensables, sans surcharge visuelle.</p></div>
        <div class="kpi-grid dashboard-decision-kpis">${createKpiCards(decisionKpis)}</div>
        ${createDashboardSprintCharts(sprint, kpis, platformKpis, previousPlatformKpis, activePlatform)}
        ${dashboardAlerts.length ? `<div class="dashboard-bento dashboard-bento-simple">
          <article class="panel bento-alerts"><div class="panel-heading"><div><span class="panel-eyebrow">À traiter</span><h3>Priorités du sprint</h3><p>Trois actions maximum, classées par urgence.</p></div><span class="alert-count">${dashboardAlerts.length}</span></div><div class="alerts-list">${createDashboardAlertList(dashboardAlerts)}</div></article>
        </div>` : ''}
      </section>${createKpiDetailDrawer(activeKpi)}${createDashboardAlertDrawer(activeAlert)}`;

    bindDashboardActions();
    if (activeKpi) document.getElementById('close-dashboard-kpi')?.focus();
    if (activeAlert) document.getElementById('close-dashboard-alert')?.focus();
    applySearch();
    } catch (error) {
      console.error('Impossible de calculer le tableau de bord.', error);
      window.ViewStateService.render(container, 'error', {
        title: 'Tableau de bord indisponible',
        message: 'Les indicateurs n’ont pas pu être calculés. Réessayez avec un autre périmètre.',
      });
    }
  }

  function applySearch() {
    const input = document.getElementById('dashboard-search');
    const items = document.querySelectorAll('.searchable');
    if (!items.length) return;
    const query = input.value.trim().toLowerCase();
    let visible = 0;
    items.forEach((item) => {
      const matches = item.dataset.search.includes(query);
      item.hidden = !matches;
      if (matches) visible += 1;
    });
    const empty = document.getElementById('search-empty');
    if (empty) empty.hidden = visible !== 0;
  }

  async function refresh() {
    const button = document.getElementById('refresh-button');
    const label = button.querySelector('.refresh-label');
    const container = document.getElementById('page-content');
    button.disabled = true;
    button.classList.add('is-loading');
    label.textContent = 'Actualisation…';
    window.ViewStateService.setLoading(container, true, { message: 'Recalcul des KPI avec les filtres actifs.' });
    try {
      const delay = new Promise((resolve) => setTimeout(resolve, 900));
      const request = window.electronAPI?.refreshDashboard?.() || Promise.resolve({ synchronizedAt: new Date().toISOString() });
      const [, result] = await Promise.all([delay, request]);
      synchronizedAt = new Date(result?.synchronizedAt || Date.now());
      const syncLabel = document.getElementById('sync-label');
      if (syncLabel) syncLabel.textContent = `Actualisé aujourd’hui à ${formatTime(synchronizedAt)}`;
    } catch (error) {
      console.error('Échec de l’actualisation locale.', error);
    } finally {
      window.ViewStateService.setLoading(container, false);
      button.disabled = false;
      button.classList.remove('is-loading');
      label.textContent = 'Actualiser';
    }
  }

  async function loadAppInfo() {
    try {
      const appInfo = await window.electronAPI?.getAppInfo?.();
      if (appInfo?.version) document.getElementById('app-version').textContent = `v${appInfo.version}`;
    } catch (error) {
      console.warn('Informations de version indisponibles.', error);
    }
  }

  function updateGlobalContextControls() {
    const context = window.AppStateService.getContext();
    const epics = window.FakeDataService.getEpics();
    const sprints = window.FakeDataService.getSprints();
    const activeEpic = epics.find((epic) => epic.id === context.epicId) || epics[0];
    const epicSelect = document.getElementById('global-epic-select');
    if (epicSelect) epicSelect.value = activeEpic.id;
    const selectedCount = context.sprintIds.length;
    const allSelected = selectedCount === activeEpic.sprintIds.length;
    const selectedSprint = sprints.find((sprint) => sprint.id === context.sprintIds[0]);
    const platformLabel = context.platform === 'All' ? 'Global' : context.platform;
    const sprintSummary = selectedCount === 1 ? (selectedSprint?.name || '1 sprint') : `${selectedCount} sprints`;
    const contextSummary = document.getElementById('global-context-summary-label');
    if (contextSummary) contextSummary.textContent = `${activeEpic.name} · ${sprintSummary} · ${platformLabel}`;
    const multiBadge = document.getElementById('global-context-multi-badge');
    if (multiBadge) {
      multiBadge.hidden = selectedCount <= 1;
      multiBadge.textContent = `${selectedCount} sprints sélectionnés`;
    }
    const sprintLabel = document.getElementById('global-sprints-label');
    if (sprintLabel) sprintLabel.textContent = selectedCount === 1 ? context.sprintIds[0] : allSelected ? `Tous · ${selectedCount} sprints` : `${selectedCount} sprints sélectionnés`;
    const currentSprintId = window.FakeDataService.getCurrentSprint().id;
    document.getElementById('global-sprints-options').innerHTML = activeEpic.sprintIds.map((sprintId) => {
      const sprint = sprints.find((item) => item.id === sprintId);
      const checked = context.sprintIds.includes(sprintId);
      return `<label class="global-sprint-option ${sprintId === currentSprintId ? 'current' : ''}"><input type="checkbox" value="${sprintId}" ${checked ? 'checked' : ''} ${checked && selectedCount === 1 ? 'disabled' : ''}><span><strong>${sprintId}</strong><small>${sprint?.name.replace(/^Sprint \d+ — /, '') || 'Sprint'}</small></span><em>${sprintId === currentSprintId ? 'Actif' : sprint?.status || ''}</em></label>`;
    }).join('');
    document.querySelectorAll('#global-sprints-options input').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const selectedSprintIds = [...document.querySelectorAll('#global-sprints-options input:checked')].map((input) => input.value);
        if (!selectedSprintIds.length) {
          checkbox.checked = true;
          return;
        }
        window.AppStateService.setContext({ sprintIds: selectedSprintIds, sprintId: selectedSprintIds[0] });
      });
    });
    document.querySelectorAll('[data-global-platform]').forEach((button) => {
      const active = button.dataset.globalPlatform === context.platform;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function initializeGlobalContext() {
    const epics = window.FakeDataService.getEpics();
    const epicSelect = document.getElementById('global-epic-select');
    epicSelect.innerHTML = epics.map((epic) => `<option value="${epic.id}">${epic.key} · ${epic.name}</option>`).join('');
    updateGlobalContextControls();
    epicSelect.addEventListener('change', () => {
      const epic = epics.find((item) => item.id === epicSelect.value);
      window.AppStateService.setContext({ epicId: epic.id, sprintIds: epic.sprintIds, sprintId: epic.sprintIds[0] });
    });
    const sprintToggle = document.getElementById('global-sprints-toggle');
    const sprintPopover = document.getElementById('global-sprints-popover');
    const contextToggle = document.getElementById('global-context-toggle');
    const contextPanel = document.getElementById('global-context-panel');
    const closeSprintPopover = () => {
      sprintPopover.hidden = true;
      sprintToggle.setAttribute('aria-expanded', 'false');
    };
    const closeContextPanel = () => {
      contextPanel.hidden = true;
      contextToggle.setAttribute('aria-expanded', 'false');
      closeSprintPopover();
    };
    contextToggle.addEventListener('click', () => {
      const willOpen = contextPanel.hidden;
      contextPanel.hidden = !willOpen;
      contextToggle.setAttribute('aria-expanded', String(willOpen));
      if (!willOpen) closeSprintPopover();
    });
    sprintToggle.addEventListener('click', () => {
      const willOpen = sprintPopover.hidden;
      sprintPopover.hidden = !willOpen;
      sprintToggle.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.global-sprints-filter')) closeSprintPopover();
      if (!event.target.closest('.global-context-bar')) closeContextPanel();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !sprintPopover.hidden) {
        closeSprintPopover();
        sprintToggle.focus();
      } else if (event.key === 'Escape' && !contextPanel.hidden) {
        closeContextPanel();
        contextToggle.focus();
      }
    });
    document.querySelectorAll('[data-global-platform]').forEach((button) => {
      button.addEventListener('click', () => window.AppStateService.setContext({ platform: button.dataset.globalPlatform }));
    });
    document.getElementById('global-context-reset').addEventListener('click', () => window.AppStateService.reset());
    window.addEventListener('app-context-change', updateGlobalContextControls);
  }

  function bindEvents() {
    document.getElementById('refresh-button').addEventListener('click', refresh);
    document.getElementById('dashboard-search').addEventListener('input', applySearch);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && activeDashboardAlertId) {
        closeDashboardAlertDetail();
        return;
      }
      if (event.key === 'Escape' && activeDashboardKpiId) {
        closeDashboardKpiDetail();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const search = document.getElementById('dashboard-search');
        if (!search.closest('.search-box').hidden) search.focus();
      }
    });
  }

  function initializeUserMenu() {
    const toggle = document.getElementById('user-menu-toggle');
    const menu = document.getElementById('user-menu');
    const settingsButton = document.getElementById('user-settings');
    const logoutButton = document.getElementById('user-logout');
    const sessionOverlay = document.getElementById('session-overlay');
    const reconnectButton = document.getElementById('session-reconnect');
    const appShell = document.querySelector('.app-shell');
    const topbar = toggle?.closest('.topbar');
    if (!toggle || !menu || !logoutButton || !sessionOverlay || !reconnectButton || !appShell) return;

    const closeMenu = (restoreFocus = false) => {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      topbar?.classList.remove('user-menu-open');
      if (restoreFocus) toggle.focus();
    };

    const openMenu = () => {
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      topbar?.classList.add('user-menu-open');
      menu.querySelector('[role="menuitem"]')?.focus();
    };

    toggle.addEventListener('click', () => {
      if (menu.hidden) openMenu();
      else closeMenu();
    });

    settingsButton?.addEventListener('click', () => {
      closeMenu();
      window.AppNavigation.navigate('settings', 'Paramètres');
    });

    logoutButton.addEventListener('click', () => {
      closeMenu();
      appShell.inert = true;
      sessionOverlay.hidden = false;
      reconnectButton.focus();
    });

    reconnectButton.addEventListener('click', () => {
      sessionOverlay.hidden = true;
      appShell.inert = false;
      toggle.focus();
    });

    document.addEventListener('click', (event) => {
      if (!menu.hidden && !event.target.closest('.user-area')) closeMenu();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) closeMenu(true);
    });
  }

  function initializeTopbarScrollEffect() {
    const content = document.getElementById('page-content');
    const topbar = document.querySelector('.topbar');
    const contextBar = document.querySelector('.global-context-bar');
    if (!content || !topbar || !contextBar) return;

    const updateTopbar = () => {
      const isScrolled = content.scrollTop > 12;
      topbar.classList.toggle('is-scrolled', isScrolled);
      contextBar.classList.toggle('is-scrolled', isScrolled);
    };
    content.addEventListener('scroll', updateTopbar, { passive: true });
    updateTopbar();
  }

  window.DashboardRenderer = Object.freeze({ renderHome });

  document.addEventListener('DOMContentLoaded', () => {
    window.AppNavigation.initialize();
    bindEvents();
    initializeUserMenu();
    initializeTopbarScrollEffect();
    initializeGlobalContext();
    loadAppInfo();
    renderHome();
  });
}());
