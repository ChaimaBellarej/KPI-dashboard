function getPerformanceService() {
  const service = globalThis.PerformanceKpiService;
  if (!service?.calculateDeliveryForecast) throw new Error('Le service KPI partagé est indisponible.');
  return service;
}

function rounded(value) {
  return Math.round(Number(value) * 100) / 100;
}

function isAvailable(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
}

function displayMetric(value, suffix = '') {
  return isAvailable(value) ? `${value}${suffix}` : 'Indisponible';
}

function previousValue(currentValue, variation) {
  if (!isAvailable(currentValue) || !variation?.available || variation.delta === null || variation.delta === undefined) return null;
  return rounded(Number(currentValue) - Number(variation.delta));
}

function historyLabel(value, suffix = '') {
  return value === null || value === undefined ? 'Historique indisponible' : `${value}${suffix}`;
}

function clampPercent(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 0;
}

function createGauge(fill, marker = null) {
  return Object.freeze({ fill: clampPercent(fill), marker: marker === null ? null : clampPercent(marker) });
}

function createDetails(value) {
  return Object.freeze({
    ...value,
    facts: Object.freeze(value.facts.map((fact) => Object.freeze(fact))),
  });
}

function buildDashboardKpis(metrics, variations = {}) {
  const service = getPerformanceService();
  const { kpis, selectedSprints, isCurrentSprint, daysRemaining } = metrics;
  const live = metrics.source === 'jira';
  const thresholds = service.getThresholds();
  const blockageRate = service.calculateBlockage(kpis.ticketsBlocked, kpis.totalTickets, { requireTickets: live });
  const qualityRate = service.calculateQuality(kpis.openBugs, kpis.totalTickets, { requireTickets: live });
  const reliabilityRate = service.calculateDeliveryReliability(kpis);
  const completionStatus = service.classifyCompletion(kpis.completionRate);
  const blockageStatus = service.classifyBlockage(blockageRate);
  const qualityStatus = service.classifyQuality(qualityRate);
  const reliabilityStatus = service.classifyHealthScore(reliabilityRate);
  const forecast = service.calculateDeliveryForecast(kpis, { isActive: isCurrentSprint, daysRemaining });
  const velocityAvailable = isAvailable(kpis.velocity);
  const completionAvailable = isAvailable(kpis.completionRate);
  const reliabilityAvailable = isAvailable(reliabilityRate);
  const riskAvailable = forecast.available !== false && isAvailable(forecast.riskScore);
  const unavailableState = Object.freeze({ key: 'unavailable', label: 'Indisponible', tone: 'neutral' });
  const pointsAvailabilityLabel = kpis.storyPointsStatus === 'partial'
    ? `${kpis.ticketsMissingStoryPoints} ticket${kpis.ticketsMissingStoryPoints > 1 ? 's' : ''} sans Story Points`
    : live && kpis.storyPointsComplete && kpis.plannedStoryPoints === 0
      ? 'Total planifié nul : pourcentage indisponible'
    : 'Story Points indisponibles';
  const sprintCount = selectedSprints.length;
  const velocityLabel = sprintCount > 1 ? 'Vélocité moyenne' : 'Vélocité';
  const previousVelocity = previousValue(kpis.velocity, variations.velocity);
  const previousReliability = previousValue(reliabilityRate, variations.reliability);
  const previousBlockage = previousValue(blockageRate, variations.blockage);
  const previousQuality = isAvailable(qualityRate) ? previousValue(qualityRate, variations.quality) : null;
  const previousRisk = previousValue(forecast.riskScore, variations.risk);
  const velocityTarget = velocityAvailable && isAvailable(kpis.plannedStoryPoints)
    ? previousVelocity || Math.round(kpis.plannedStoryPoints / Math.max(sprintCount, 1))
    : null;
  const reliabilityDriver = reliabilityAvailable ? [
    ['complétion', kpis.completionRate],
    ['fluidité', 100 - blockageRate],
    ['qualité', qualityRate],
  ].sort((left, right) => left[1] - right[1])[0] : null;
  const velocityState = !velocityAvailable
    ? unavailableState
    : !variations.velocity?.available
    ? { label: 'Historique indisponible', tone: 'neutral' }
    : variations.velocity.delta < 0
      ? { label: 'À surveiller', tone: 'warning' }
      : { label: 'Stable', tone: 'positive' };

  return Object.freeze([
    Object.freeze({
      id: 'velocity', icon: 'velocity', tone: 'green', label: velocityLabel,
      available: velocityAvailable,
      value: velocityAvailable ? kpis.velocity : null, unit: velocityAvailable ? 'points' : '', status: velocityAvailable ? 'Mesure actuelle' : 'Indisponible', statusTone: 'neutral',
      variation: variations.velocity,
      gauge: velocityAvailable ? (() => {
        const scale = Math.max(Number(kpis.velocity), Number(velocityTarget), 1) * 1.25;
        return createGauge((Number(kpis.velocity) / scale) * 100, velocityTarget > 0 ? (velocityTarget / scale) * 100 : null);
      })() : null,
      footer: velocityAvailable ? `${velocityTarget > 0 ? `Objectif ${velocityTarget} pts · ` : ''}${kpis.deliveredStoryPoints} pts livrés · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}` : pointsAvailabilityLabel,
      caption: velocityAvailable ? `${kpis.deliveredStoryPoints} points livrés · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}` : pointsAvailabilityLabel,
      details: createDetails({
        state: velocityState,
        explanation: 'Indique le volume moyen de story points réellement livré par sprint sur le périmètre actif.',
        formula: 'Total des points livrés ÷ nombre de sprints sélectionnés',
        facts: [['Sprints analysés', sprintCount], ['Points livrés', displayMetric(kpis.deliveredStoryPoints, ' points')], ['Objectif', displayMetric(velocityTarget, ' points')], ['Période précédente', historyLabel(previousVelocity, ' points')]],
        cause: kpis.ticketsBlocked
          ? `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's sont bloqués' : ' est bloqué'} et limite la capacité de livraison.`
          : !variations.velocity?.available
            ? 'Une deuxième mesure du même contexte est nécessaire pour établir une tendance.'
            : variations.velocity.delta < 0
              ? 'La capacité livrée est inférieure à la période précédente.'
              : 'Le rythme de livraison progresse ou reste stable par rapport à la période précédente.',
        action: variations.velocity?.available && variations.velocity.delta < 0
          ? 'Identifier si la baisse vient d’un blocage, d’une surcharge ou d’un périmètre plus complexe.'
          : 'Utiliser cette tendance pour fiabiliser la prochaine planification.',
      }),
    }),
    Object.freeze({
      id: 'completion', icon: 'percentage', tone: 'blue', label: 'Taux de complétion',
      available: completionAvailable,
      value: completionAvailable ? kpis.completionRate : null, unit: completionAvailable ? '%' : '', status: completionStatus.label, statusTone: completionStatus.tone,
      variation: variations.completion,
      gauge: completionAvailable ? createGauge(kpis.completionRate, thresholds.completion.targetAt) : null,
      footer: completionAvailable ? `Objectif ≥ ${thresholds.completion.targetAt} % · ${kpis.deliveredStoryPoints} / ${kpis.plannedStoryPoints} pts` : pointsAvailabilityLabel,
      caption: completionAvailable ? `${kpis.deliveredStoryPoints} / ${kpis.plannedStoryPoints} points · objectif ≥ ${thresholds.completion.targetAt} %` : pointsAvailabilityLabel,
      details: createDetails({
        state: completionStatus,
        explanation: 'Mesure la part du périmètre planifié réellement livrée sur les sprints et la plateforme sélectionnés.',
        formula: 'Story points livrés ÷ story points planifiés × 100',
        facts: [['Planifiés', displayMetric(kpis.plannedStoryPoints, ' points')], ['Livrés', displayMetric(kpis.deliveredStoryPoints, ' points')], ['Restants', displayMetric(kpis.remainingStoryPoints, ' points')], ['Objectif', `${thresholds.completion.targetAt} %`]],
        cause: completionAvailable ? `${kpis.remainingStoryPoints} points restent à livrer sur le périmètre sélectionné.` : pointsAvailabilityLabel,
        action: !completionAvailable
          ? live && kpis.storyPointsComplete
            ? 'Le total planifié est nul ; aucun pourcentage de complétion ne peut être interprété.'
            : 'Renseigner les Story Points manquants dans Jira pour calculer cet indicateur.'
          : completionStatus.key !== 'healthy'
          ? 'Prioriser les éléments les plus proches de Done et limiter l’ajout de nouveau périmètre.'
          : 'Maintenir le périmètre actuel et préparer la clôture.',
      }),
    }),
    Object.freeze({
      id: 'reliability', icon: 'target', tone: 'purple', label: 'Fiabilité de livraison',
      available: reliabilityAvailable,
      value: reliabilityAvailable ? reliabilityRate : null, unit: reliabilityAvailable ? '%' : '', status: reliabilityStatus.label, statusTone: reliabilityStatus.tone,
      variation: variations.reliability,
      gauge: reliabilityAvailable ? createGauge(reliabilityRate, thresholds.reliability.stableAt) : null,
      footer: reliabilityAvailable ? `Objectif ≥ ${thresholds.reliability.stableAt} %` : pointsAvailabilityLabel,
      caption: reliabilityAvailable ? `Objectif ≥ ${thresholds.reliability.stableAt} %` : pointsAvailabilityLabel,
      details: createDetails({
        state: reliabilityStatus,
        explanation: 'Évalue la capacité à livrer de façon prévisible en combinant engagement tenu, fluidité du flux et qualité.',
        formula: '50 % complétion + 30 % fluidité sans blocage + 20 % qualité',
        facts: [['Fiabilité', displayMetric(reliabilityRate, ' %')], ['Complétion', displayMetric(kpis.completionRate, ' %')], ['Fluidité', displayMetric(blockageRate === null ? null : 100 - blockageRate, ' %')], ['Qualité', displayMetric(qualityRate, ' %')], ['Période précédente', historyLabel(previousReliability, ' %')]],
        cause: reliabilityAvailable ? `Le facteur le plus faible est la ${reliabilityDriver[0]} à ${reliabilityDriver[1]} %.` : pointsAvailabilityLabel,
        action: !reliabilityAvailable
          ? live && kpis.storyPointsComplete
            ? 'La fiabilité dépend d’une complétion calculable ; le total planifié est nul.'
            : 'Renseigner les Story Points manquants dans Jira avant d’interpréter la fiabilité.'
          : reliabilityStatus.key !== 'stable'
          ? `Améliorer prioritairement la ${reliabilityDriver[0]} avant d’augmenter le périmètre.`
          : 'Conserver ce niveau de stabilité et sécuriser les engagements du prochain sprint.',
      }),
    }),
    Object.freeze({
      id: 'blockage', icon: 'blocked', tone: 'orange', label: 'Taux de blocage',
      value: blockageRate, unit: blockageRate === null ? '' : '%', status: blockageStatus.label, statusTone: blockageStatus.tone,
      variation: blockageRate === null ? null : variations.blockage,
      gauge: blockageRate === null ? null : createGauge(blockageRate, thresholds.blockage.criticalAbove),
      footer: `Seuil > ${thresholds.blockage.criticalAbove} % · ${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's' : ''} bloqué${kpis.ticketsBlocked > 1 ? 's' : ''}`,
      caption: `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's' : ''} bloqué${kpis.ticketsBlocked > 1 ? 's' : ''} · seuil > ${thresholds.blockage.criticalAbove} %`,
      details: createDetails({
        state: blockageStatus,
        explanation: 'Représente la proportion du flux actuellement immobilisée par une dépendance ou une décision non résolue.',
        formula: 'Tickets bloqués ÷ tickets totaux × 100',
        facts: [['Tickets bloqués', kpis.ticketsBlocked], ['Tickets totaux', kpis.totalTickets], ['Objectif maximal', `${thresholds.blockage.criticalAbove} %`], ['Période précédente', historyLabel(previousBlockage, ' %')]],
        cause: blockageRate === null ? 'Aucun ticket dans le périmètre : taux de blocage indisponible.' : kpis.ticketsBlocked
          ? `${kpis.ticketsBlocked} ticket${kpis.ticketsBlocked > 1 ? 's immobilisent' : ' immobilise'} actuellement le flux.`
          : 'Aucun ticket n’est bloqué sur le périmètre actif.',
        action: kpis.ticketsBlocked
          ? 'Attribuer un responsable et une date de résolution à chaque blocage.'
          : 'Aucune action immédiate ; continuer à surveiller les dépendances.',
      }),
    }),
    Object.freeze({
      id: 'quality', icon: 'quality', tone: 'red', label: live ? 'Qualité — bugs ouverts' : 'Qualité du sprint',
      available: isAvailable(qualityRate),
      value: qualityRate, unit: qualityRate === null ? '' : '%', status: qualityStatus.label, statusTone: qualityStatus.tone,
      variation: qualityRate === null ? null : variations.quality,
      gauge: qualityRate === null ? null : createGauge(qualityRate, thresholds.quality.targetAt),
      footer: qualityRate === null ? 'Aucun ticket dans ce périmètre' : `Objectif ≥ ${thresholds.quality.targetAt} % · ${kpis.openBugs} bug${kpis.openBugs > 1 ? 's' : ''} ouvert${kpis.openBugs > 1 ? 's' : ''}`,
      caption: qualityRate === null ? 'Indice indisponible sans tickets' : `${kpis.openBugs} bug${kpis.openBugs > 1 ? 's' : ''} ouvert${kpis.openBugs > 1 ? 's' : ''} · objectif ≥ ${thresholds.quality.targetAt} %`,
      details: createDetails({
        state: qualityStatus,
        explanation: live
          ? 'Indice fondé sur le nombre de bugs ouverts rapporté au nombre total de tickets du périmètre. Il ne mesure ni la qualité du code, ni la couverture des tests, ni la sévérité des bugs.'
          : 'Mesure la part du périmètre sans anomalie encore ouverte afin de comparer la qualité entre périodes.',
        formula: '100 − (bugs ouverts ÷ tickets totaux × 100)',
        facts: [['Taux de qualité', displayMetric(qualityRate, ' %')], ['Bugs ouverts', kpis.openBugs], ['Bugs critiques', displayMetric(kpis.criticalBugs)], ['Bugs corrigés', kpis.fixedBugs], ['Période précédente', historyLabel(previousQuality, ' %')]],
        cause: qualityRate === null ? 'Le périmètre ne contient aucun ticket permettant de calculer cet indice.' : kpis.criticalBugs
          ? `${kpis.criticalBugs} anomalie critique dégrade directement la qualité du sprint.`
          : kpis.openBugs
            ? `${kpis.openBugs} bug${kpis.openBugs > 1 ? 's restent ouverts' : ' reste ouvert'}.`
            : 'Aucune anomalie ouverte ne dégrade le périmètre.',
        action: qualityRate === null ? 'Sélectionner un périmètre contenant des tickets.' : kpis.criticalBugs
          ? 'Traiter les anomalies critiques avant toute nouvelle livraison.'
          : kpis.openBugs
            ? live ? 'Vérifier la sévérité et l’impact métier avant de prioriser les corrections.' : 'Planifier les corrections selon leur impact métier.'
            : 'Maintenir les contrôles de non-régression.',
      }),
    }),
    Object.freeze({
      id: 'risk', icon: 'clock', tone: forecast.tone === 'danger' ? 'red' : 'orange', label: 'Risque global',
      available: riskAvailable,
      value: riskAvailable ? forecast.value : 'Indisponible', unit: '', status: forecast.value, statusTone: forecast.tone,
      variation: variations.risk,
      gauge: riskAvailable ? createGauge((Number(forecast.riskScore) / 8) * 100) : null,
      footer: riskAvailable ? `${forecast.caption} · score ${forecast.riskScore} / 8` : forecast.caption,
      caption: riskAvailable ? `${forecast.caption} · score ${forecast.riskScore} / 8` : forecast.caption, textual: true,
      details: createDetails({
        state: { label: forecast.value, tone: forecast.tone },
        explanation: 'Combine l’avancement, le temps restant, les blocages et les anomalies critiques pour qualifier la trajectoire.',
        formula: 'Score de risque : complétion + délai restant + blocages + bugs critiques',
        facts: [['Score de risque', riskAvailable ? `${forecast.riskScore} / 8` : 'Indisponible'], ['Jours restants', isCurrentSprint ? displayMetric(daysRemaining) : 'Clôturé'], ['Points restants', displayMetric(kpis.remainingStoryPoints, ' points')], ['Période précédente', historyLabel(previousRisk, ' / 8')]],
        cause: kpis.criticalBugs
          ? 'La présence d’un bug critique augmente fortement le risque.'
          : kpis.ticketsBlocked
            ? 'Les tickets bloqués constituent le principal facteur de risque.'
            : completionAvailable && completionStatus.key !== 'healthy'
              ? 'La complétion reste sous l’objectif configuré.'
              : !riskAvailable
                ? forecast.caption
                : 'Aucun signal majeur ne dégrade actuellement la trajectoire.',
        action: !riskAvailable
          ? kpis.criticalBugs === null ? 'La sévérité des bugs doit être disponible avant d’interpréter ce score.' : 'Compléter les Story Points et la date de fin dans Jira avant d’interpréter ce risque.'
          : forecast.riskScore >= 4
          ? 'Arbitrer immédiatement les blocages et réduire le périmètre non essentiel.'
          : forecast.riskScore >= 2
            ? 'Contrôler quotidiennement la trajectoire et sécuriser les validations.'
            : 'Conserver le rythme actuel et surveiller les nouveaux risques.',
      }),
    }),
  ]);
}

export { buildDashboardKpis };
