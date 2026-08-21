(function createNavigation() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let selectedSprintId = null;
  let selectedSprintPlatform = 'All';
  let currentPage = 'dashboard';
  let ticketSearchTimer = null;
  let riskSearchTimer = null;
  const ticketExplorerState = {
    query: '',
    status: 'all',
    type: 'all',
    priority: 'all',
    assignee: 'all',
    sortKey: 'updatedAt',
    sortDirection: 'desc',
    page: 1,
    pageSize: 6,
    selectedTicketId: null,
  };
  const riskExplorerState = {
    query: '',
    kind: 'all',
    severity: 'all',
    status: 'all',
    assignee: 'all',
    sortKey: 'ageDays',
    sortDirection: 'desc',
    selectedRiskId: null,
  };

  const pageDescriptions = {
    dashboard: 'Vue synthétique du sprint et de la performance de l’équipe',
    project: 'Objectifs, périmètre et santé globale du projet',
    sprints: 'Suivi chronologique des cycles de livraison',
    jiraTickets: 'Exploration locale des tickets et de leur progression',
    blockers: 'Risques, anomalies et dépendances à traiter',
    team: 'Contribution, qualité et capacité de toute l’équipe',
    teamCapacity: 'Capacité, charge et disponibilité de l’équipe',
    developers: 'Contribution et activité de l’équipe de développement',
    testers: 'Qualité, couverture et activité de validation',
    github: 'Activité du code et suivi des pull requests',
    analysis: 'Risques, comparaisons et recommandations utiles',
    settings: 'Seuils de pilotage et préférences des indicateurs',
  };

  const pageTitles = {
    dashboard: 'Tableau de bord',
    project: 'Projet',
    sprints: 'Sprints',
    jiraTickets: 'Tickets Jira',
    blockers: 'Bugs & Blocages',
    team: 'Équipe',
    teamCapacity: 'Vue d’équipe',
    developers: 'Développeurs',
    testers: 'Testeurs / QA',
    github: 'GitHub',
    analysis: 'Analyse',
    settings: 'Paramètres',
  };

  const modules = {
    project: {
      title: 'Projet', icon: 'project', kicker: 'Vue projet',
      description: 'Centralisez les informations clés du projet, son sprint actif et la capacité mobilisée par l’équipe.',
      cards: (data, kpis) => [
        ['Sprint actuel', data.currentSprint.id, data.currentSprint.name],
        ['Tickets du périmètre', kpis.totalTickets, `${kpis.ticketsDone} terminés · ${kpis.ticketsInProgress} en cours`],
        ['Équipe mobilisée', data.developers.length + data.testers.length, `${data.developers.length} développeurs · ${data.testers.length} spécialistes QA`],
      ],
    },
    sprints: {
      title: 'Sprints', icon: 'sprint', kicker: 'Pilotage agile',
      description: 'Suivez l’avancement, la capacité et les objectifs de chaque sprint depuis un espace unifié.',
      cards: (data, kpis) => [
        ['Sprint actif', data.currentSprint.id, data.currentSprint.name],
        ['Complétion', `${kpis.completionRate} %`, `${kpis.deliveredStoryPoints} points livrés sur ${kpis.plannedStoryPoints}`],
        ['Temps restant', `${data.currentSprint.daysRemaining} jours`, `Fin prévue le ${formatDate(data.currentSprint.endDate)}`],
      ],
    },
    jiraTickets: {
      title: 'Tickets Jira', icon: 'ticket', kicker: 'Suivi des tickets',
      description: 'Consultez les tickets du sprint, leur statut, leur priorité et leur progression.',
      cards: (data, kpis) => [
        ['Tickets du sprint', kpis.totalTickets, `${kpis.plannedStoryPoints} story points planifiés`],
        ['Tickets terminés', kpis.ticketsDone, `${kpis.deliveredStoryPoints} points livrés`],
        ['À traiter', kpis.ticketsToDo + kpis.ticketsInProgress, `${kpis.ticketsToDo} To Do · ${kpis.ticketsInProgress} en cours`],
      ],
    },
    blockers: {
      title: 'Bugs & Blocages', icon: 'bug', kicker: 'Risques du sprint',
      description: 'Identifiez rapidement les tickets bloqués et les anomalies ouvertes qui peuvent compromettre l’objectif du sprint.',
      cards: (data, kpis) => [
        ['Tickets bloqués', kpis.ticketsBlocked, 'Nécessitent une intervention de l’équipe'],
        ['Bugs ouverts', kpis.openBugs, `${data.bugs.filter((bug) => bug.severity === 'Critical' && bug.status !== 'Closed').length} anomalie critique`],
        ['Éléments à risque', kpis.ticketsBlocked + kpis.openBugs, 'Blocages et bugs non clôturés'],
      ],
    },
    developers: {
      title: 'Développeurs', icon: 'code', kicker: 'Engineering',
      description: 'Analysez la contribution technique, les tickets actifs et l’activité de développement de l’équipe.',
      cards: (data) => [
        ['Développeurs', data.developers.length, 'Équipe produit actuellement mobilisée'],
        ['Commits du sprint', sum(data.developers, 'commits'), 'Activité technique consolidée'],
        ['Points livrés', sum(data.developers, 'deliveredPoints'), 'Story points attribués aux développeurs'],
      ],
    },
    testers: {
      title: 'Testeurs / QA', icon: 'qa', kicker: 'Qualité produit',
      description: 'Suivez l’exécution des tests, la stabilité fonctionnelle et les anomalies détectées pendant le sprint.',
      cards: (data, kpis) => [
        ['Spécialistes QA', data.testers.length, 'Validation fonctionnelle et automatisée'],
        ['Tests exécutés', sum(data.testers, 'testsExecuted'), 'Sur l’ensemble du sprint actuel'],
        ['Bugs ouverts', kpis.openBugs, 'Anomalies restant à traiter'],
      ],
    },
    github: {
      title: 'GitHub', icon: 'github', kicker: 'Code & collaboration',
      description: 'Analysez l’activité du code, les revues et les pull requests de l’équipe.',
      cards: (data) => [
        ['Commits du sprint', sum(data.developers, 'commits'), 'Activité sur les dépôts suivis'],
        ['Pull requests', data.pullRequests.length, `${data.pullRequests.filter((pr) => pr.status === 'Merged').length} fusionnées`],
        ['Revues en attente', data.pullRequests.filter((pr) => pr.status !== 'Merged').length, 'Pull requests nécessitant une validation'],
      ],
    },
    analysis: {
      title: 'Analyse', icon: 'analysis', kicker: 'Aide à la décision',
      description: 'Identifiez les tendances de vélocité, les risques du sprint et les opportunités d’amélioration.',
      cards: (data, kpis) => [
        ['Vélocité moyenne', `${Math.round(sum(data.velocityHistory, 'points') / data.velocityHistory.length)} pts`, 'Moyenne sur cinq sprints'],
        ['Écart vs S23', `+${kpis.velocity - data.currentSprint.previousVelocity} pts`, 'Progression de la capacité livrée'],
        ['Éléments à risque', kpis.ticketsBlocked + kpis.openBugs, 'Tickets bloqués et bugs ouverts'],
      ],
    },
  };

  function sum(items, property) {
    return items.reduce((total, item) => total + Number(item[property] || 0), 0);
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date(`${value}T12:00:00`));
  }

  function getSprintCompletion(sprint) {
    return sprint.plannedPoints > 0 ? Math.round((sprint.deliveredPoints / sprint.plannedPoints) * 100) : 0;
  }

  function getSprintPlatformSummary(sprint, platform) {
    if (platform === 'All') {
      return {
        plannedPoints: sprint.plannedPoints,
        deliveredPoints: sprint.deliveredPoints,
        tickets: sprint.tickets,
        openBugs: sprint.openBugs,
      };
    }
    return sprint.platforms?.[platform] || {
      plannedPoints: 0,
      deliveredPoints: 0,
      tickets: { toDo: 0, inProgress: 0, testing: 0, done: 0, blocked: 0 },
      openBugs: 0,
    };
  }

  function createSprintPlatformTracker(sprint, platform, tickets, isCurrentSprint) {
    const summary = getSprintPlatformSummary(sprint, platform);
    const platformLabel = platform === 'All' ? 'Global' : platform;
    const completion = summary.plannedPoints
      ? Math.round((summary.deliveredPoints / summary.plannedPoints) * 100)
      : 0;
    const ticketRows = tickets.length
      ? tickets.map((ticket) => `
        <div class="sprint-platform-ticket searchable" data-search="${ticket.id.toLowerCase()} ${ticket.title.toLowerCase()} ${ticket.assignee.toLowerCase()} ${ticket.platform.toLowerCase()}">
          <div class="sprint-ticket-main"><span class="platform-badge ${ticket.platform.toLowerCase()}">${ticket.platform}</span><strong>${ticket.id}</strong><p>${ticket.title}</p></div>
          <span class="ticket-type">${ticket.type}</span>
          <span class="status-pill ${getStatusTone(ticket.status)}">${ticket.status}</span>
          <span class="priority-pill ${ticket.priority.toLowerCase()}">${getPriorityLabel(ticket.priority)}</span>
          <strong class="ticket-points">${ticket.points} pts</strong>
          <span class="ticket-assignee">${ticket.assignee}</span>
        </div>`).join('')
      : `<div class="platform-ticket-empty"><span>${icon('ticket')}</span><strong>Aucun détail disponible</strong><p>${isCurrentSprint ? `Aucun ticket ${platformLabel} dans ce sprint.` : 'Le détail individuel est disponible pour le sprint actuel.'}</p></div>`;

    return `
      <article class="sprint-platform-block sprint-tracker-card ${platform.toLowerCase()}">
        <div class="sprint-platform-head">
          <div><span class="platform-badge ${platform.toLowerCase()}">${platformLabel}</span><h4>Tickets suivis · ${platformLabel}</h4><p>${tickets.length || Object.values(summary.tickets).reduce((total, count) => total + count, 0)} éléments dans le périmètre sélectionné</p></div>
          <div class="sprint-platform-score"><strong>${completion}%</strong><span>${summary.deliveredPoints}/${summary.plannedPoints} points</span></div>
        </div>
        <progress max="100" value="${completion}">${completion}%</progress>
        <div class="sprint-platform-ticket-list">${ticketRows}</div>
      </article>`;
  }

  function createSprintRisks(platform, tickets, bugs, isCurrentSprint) {
    if (!isCurrentSprint) return '';
    const inPlatform = (item) => platform === 'All' || item.platform === platform;
    const blockers = tickets.filter((ticket) => ticket.status === 'Blocked' && inPlatform(ticket));
    const openBugs = bugs.filter((bug) => bug.status !== 'Closed' && inPlatform(bug));
    const items = [
      ...blockers.map((ticket) => ({ iconName: 'blocked', tone: 'blocker', id: ticket.id, title: ticket.title, meta: `${ticket.platform} · ${ticket.assignee}` })),
      ...openBugs.map((bug) => ({ iconName: 'bug', tone: bug.severity === 'Critical' ? 'critical' : 'bug', id: bug.id, title: bug.title, meta: `${bug.platform} · ${bug.severity}` })),
    ];
    const content = items.length
      ? items.map((item) => `<div class="sprint-risk-item ${item.tone}"><span>${icon(item.iconName)}</span><div><strong>${item.id} · ${item.title}</strong><small>${item.meta}</small></div></div>`).join('')
      : '<p class="sprint-risk-empty">Aucun bug ouvert ni blocage sur ce périmètre.</p>';
    return `<section class="sprint-risks-summary"><div class="sprint-platforms-title"><div><span>Qualité & risques</span><h3>Bugs et blocages</h3></div><p>${items.length} élément${items.length > 1 ? 's' : ''} à surveiller</p></div><div class="sprint-risk-list">${content}</div></section>`;
  }

  function createSprintPerformanceKpis(sprint, previousSprint, platform) {
    const summary = getSprintPlatformSummary(sprint, platform);
    const previousSummary = getSprintPlatformSummary(previousSprint || sprint, platform);
    const totalTickets = Object.values(summary.tickets).reduce((total, count) => total + count, 0);
    const doneRate = totalTickets ? Math.round((summary.tickets.done / totalTickets) * 100) : 0;
    const velocityDelta = summary.deliveredPoints - previousSummary.deliveredPoints;
    const activeRisks = summary.tickets.blocked + summary.openBugs;
    return `<section class="sprint-performance-section"><div class="sprint-platforms-title"><div><span>Performance</span><h3>Indicateurs complémentaires</h3></div><p>Comparaison avec le sprint précédent</p></div><div class="sprint-performance-kpis"><article><span>Écart de vélocité</span><strong class="${velocityDelta < 0 ? 'negative' : 'positive'}">${velocityDelta > 0 ? '+' : ''}${velocityDelta} pts</strong><small>points livrés</small></article><article><span>Débit de tickets</span><strong>${summary.tickets.done}</strong><small>tickets terminés</small></article><article><span>Taux de finalisation</span><strong>${doneRate}%</strong><small>Done / total</small></article><article class="${activeRisks ? 'warning' : ''}"><span>Risques actifs</span><strong>${activeRisks}</strong><small>blocages + bugs</small></article></div></section>`;
  }

  function createSprintBurndown(sprint) {
    const values = sprint.burndown || [];
    if (values.length < 2) return '<p class="sprint-chart-empty">Burndown indisponible pour ce sprint.</p>';
    const width = 640;
    const height = 230;
    const left = 48;
    const right = 18;
    const top = 20;
    const bottom = 38;
    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;
    const maximum = Math.max(sprint.plannedPoints, ...values, 1);
    const toX = (index) => left + ((index / (values.length - 1)) * chartWidth);
    const toY = (value) => top + chartHeight - ((value / maximum) * chartHeight);
    const actualPoints = values.map((value, index) => `${toX(index)},${toY(value)}`).join(' ');
    const idealValues = values.map((value, index) => maximum * (1 - (index / (values.length - 1))));
    const idealPoints = idealValues.map((value, index) => `${toX(index)},${toY(value)}`).join(' ');
    const grid = [0, .25, .5, .75, 1].map((ratio) => {
      const value = Math.round(maximum * ratio);
      const y = toY(value);
      return `<line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}"></line><text x="${left - 9}" y="${y + 4}">${value}</text>`;
    }).join('');
    const points = values.map((value, index) => `<circle class="sprint-burndown-point" cx="${toX(index)}" cy="${toY(value)}" r="4"><title>Jour ${index + 1} : ${value} points restants</title></circle>`).join('');
    const labels = values.map((value, index) => (index % 2 === 0 || index === values.length - 1) ? `<text class="sprint-burndown-day" x="${toX(index)}" y="${height - 10}">J${index + 1}</text>` : '').join('');
    const delta = Math.round(values.at(-1) - idealValues.at(-1));
    return `<div class="sprint-burndown-wrap"><svg class="sprint-burndown-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Burndown global du ${sprint.id}"><g class="sprint-burndown-grid">${grid}</g><polyline class="sprint-burndown-ideal" points="${idealPoints}"><title>Trajectoire idéale de ${maximum} à 0 point</title></polyline><polyline class="sprint-burndown-actual" points="${actualPoints}"><title>Progression réelle du sprint</title></polyline>${points}${labels}</svg><div class="sprint-chart-legend"><span class="actual"><i></i>Reste réel</span><span class="ideal"><i></i>Trajectoire idéale</span><strong class="${delta > 0 ? 'warning' : 'stable'}">${values.at(-1)} pts restants</strong></div></div>`;
  }

  function createSprintProgressCharts(sprint, previousSprint, platform) {
    const platformRows = ['Web', 'Mobile'].map((platformName) => {
      const summary = getSprintPlatformSummary(sprint, platformName);
      const previousSummary = getSprintPlatformSummary(previousSprint || sprint, platformName);
      const rate = summary.plannedPoints ? Math.round((summary.deliveredPoints / summary.plannedPoints) * 100) : 0;
      const previousRate = previousSummary.plannedPoints ? Math.round((previousSummary.deliveredPoints / previousSummary.plannedPoints) * 100) : 0;
      const rateDelta = rate - previousRate;
      const tooltip = `${platformName} : ${summary.deliveredPoints} points livrés sur ${summary.plannedPoints}. Évolution ${rateDelta >= 0 ? '+' : ''}${rateDelta} points.`;
      return `<div class="sprint-chart-row ${platformName.toLowerCase()} has-chart-tooltip" data-chart-tooltip="${tooltip}"><div><span>${icon(platformName === 'Web' ? 'web' : 'mobile')} ${platformName}</span><strong>${rate}%</strong></div><progress max="100" value="${rate}">${rate}%</progress><small>${summary.deliveredPoints} / ${summary.plannedPoints} points livrés <b class="sprint-chart-delta ${rateDelta < 0 ? 'negative' : 'positive'}">${rateDelta >= 0 ? '+' : ''}${rateDelta} pts</b></small></div>`;
    }).join('');

    const summary = getSprintPlatformSummary(sprint, platform);
    const statuses = [
      ['To Do', 'todo', summary.tickets.toDo],
      ['En cours', 'progress', summary.tickets.inProgress],
      ['Testing', 'testing', summary.tickets.testing || 0],
      ['Done', 'done', summary.tickets.done],
      ['Bloqués', 'blocked', summary.tickets.blocked],
    ];
    const total = statuses.reduce((sumValue, status) => sumValue + status[2], 0);
    let offset = 0;
    const segments = statuses.map(([label, tone, count]) => {
      const share = total ? (count / total) * 100 : 0;
      const segment = `<circle class="sprint-donut-segment ${tone}" cx="21" cy="21" r="15.9155" stroke-dasharray="${share} ${100 - share}" stroke-dashoffset="${-offset}"><title>${label} : ${count}</title></circle>`;
      offset += share;
      return segment;
    }).join('');
    const legend = statuses.map(([label, tone, count]) => {
      const share = total ? Math.round((count / total) * 100) : 0;
      return `<span class="has-chart-tooltip" data-chart-tooltip="${label} : ${count} ticket${count > 1 ? 's' : ''}, soit ${share}% du périmètre"><i class="${tone}"></i><small>${label}</small><strong>${count}</strong></span>`;
    }).join('');

    return `<section class="sprint-charts-section"><article class="sprint-chart-card"><div class="sprint-chart-heading"><div><span>Story points</span><h4>Avancement Web / Mobile</h4></div><div class="platform-chart-legend"><span class="web"><i></i>Web</span><span class="mobile"><i></i>Mobile</span></div></div><div class="sprint-progress-chart">${platformRows}</div></article><article class="sprint-chart-card"><div class="sprint-chart-heading"><div><span>Workflow</span><h4>Répartition des statuts</h4></div><strong>${platform === 'All' ? 'Global' : platform}</strong></div><div class="sprint-status-chart"><div class="sprint-donut"><svg viewBox="0 0 42 42" role="img" aria-label="Répartition de ${total} tickets"><circle class="sprint-donut-track" cx="21" cy="21" r="15.9155"></circle>${segments}</svg><div><strong>${total}</strong><span>tickets</span></div></div><div class="sprint-status-legend">${legend}</div></div></article><article class="sprint-chart-card sprint-burndown-card"><div class="sprint-chart-heading"><div><span>Trajectoire globale</span><h4>Burndown du ${sprint.id}</h4></div><strong>${sprint.burndown?.length || 0} jours suivis</strong></div>${createSprintBurndown(sprint)}</article></section>`;
  }

  function renderSprintsPage(requestedSprintId) {
    const sprints = window.FakeDataService.getSprints();
    const dashboardData = window.FakeDataService.getDashboardData();
    const context = window.AppStateService.getContext();
    selectedSprintPlatform = context.platform;
    const selectedSprint = sprints.find((sprint) => sprint.id === (requestedSprintId || context.sprintId)) || sprints[0];
    const isCurrentSprint = selectedSprint.id === window.FakeDataService.getCurrentSprint().id;
    const scopedTickets = isCurrentSprint ? window.FakeDataService.getTicketsByPlatform(selectedSprintPlatform) : [];
    const platformSummary = getSprintPlatformSummary(selectedSprint, selectedSprintPlatform);
    const platformLabel = selectedSprintPlatform === 'All' ? 'Global' : selectedSprintPlatform;
    selectedSprintId = selectedSprint.id;
    const selectedIndex = sprints.findIndex((sprint) => sprint.id === selectedSprint.id);
    const previousSprint = sprints[selectedIndex + 1] || selectedSprint;
    const completion = platformSummary.plannedPoints ? Math.round((platformSummary.deliveredPoints / platformSummary.plannedPoints) * 100) : 0;
    const remainingPoints = Math.max(platformSummary.plannedPoints - platformSummary.deliveredPoints, 0);
    const totalTickets = Object.values(platformSummary.tickets).reduce((total, count) => total + count, 0);

    document.getElementById('page-content').innerHTML = `
      <section class="module-page sprints-workspace">
        <div class="sprints-toolbar">
          <div><span class="module-kicker">Pilotage agile</span><h2>Suivi du sprint</h2><p>Le sprint sélectionné occupe tout l’espace de travail.</p></div>
          <div class="sprints-toolbar-actions">
            <div class="sprint-nav-actions" aria-label="Navigation chronologique">
              <button class="sprint-nav-button" type="button" data-sprint-step="older" ${selectedIndex === sprints.length - 1 ? 'disabled' : ''}><span aria-hidden="true">${icon('arrowLeft')}</span> Sprint précédent</button>
              <button class="sprint-nav-button primary" type="button" data-sprint-step="newer" ${selectedIndex === 0 ? 'disabled' : ''}>Sprint suivant <span aria-hidden="true">${icon('arrowRight')}</span></button>
            </div>
          </div>
        </div>

        <div class="sprints-layout sprints-layout-full">
          <article class="sprint-detail-panel">
            <div class="sprint-detail-head">
              <div><span class="sprint-state ${selectedSprint.status === 'En cours' ? 'current' : ''}">${selectedSprint.status}</span><span class="sprint-reference">${selectedSprint.id}</span><h3>${selectedSprint.name}</h3><p>${selectedSprint.goal}</p></div>
              <div class="sprint-period"><span>Période</span><strong>${formatDate(selectedSprint.startDate)} — ${formatDate(selectedSprint.endDate)}</strong></div>
            </div>

            <div class="sprint-detail-progress">
              <div><span>Progression · ${platformLabel}</span><strong>${completion} %</strong></div>
              <progress max="100" value="${completion}">${completion}%</progress>
              <p>${platformSummary.deliveredPoints} points livrés sur ${platformSummary.plannedPoints} planifiés</p>
            </div>

            <div class="sprint-detail-metrics">
              <div><span>Points planifiés</span><strong>${platformSummary.plannedPoints}</strong></div>
              <div><span>Points livrés</span><strong>${platformSummary.deliveredPoints}</strong></div>
              <div><span>Points restants</span><strong>${remainingPoints}</strong></div>
              <div><span>Tickets du sprint</span><strong>${totalTickets}</strong></div>
            </div>

            ${createSprintPerformanceKpis(selectedSprint, previousSprint, selectedSprintPlatform)}
            ${createSprintProgressCharts(selectedSprint, previousSprint, selectedSprintPlatform)}

            ${createSprintRisks(selectedSprintPlatform, dashboardData.tickets, dashboardData.bugs, isCurrentSprint)}

            <div class="sprint-platforms-section">
              <div class="sprint-platforms-title"><div><span>Backlog filtré</span><h3>Tickets ${platformLabel}</h3></div><p>${isCurrentSprint ? 'Le filtre s’applique à tous les indicateurs ci-dessus' : 'Synthèse historique du périmètre sélectionné'}</p></div>
              <div class="sprint-platforms-grid single">${createSprintPlatformTracker(selectedSprint, selectedSprintPlatform, scopedTickets, isCurrentSprint)}</div>
            </div>
          </article>
        </div>
      </section>`;

    document.querySelectorAll('[data-sprint-step]').forEach((button) => {
      button.addEventListener('click', () => {
        const offset = button.dataset.sprintStep === 'older' ? 1 : -1;
        const targetSprint = sprints[selectedIndex + offset];
        if (targetSprint) window.AppStateService.setContext({ sprintId: targetSprint.id });
      });
    });

  }

  function formatTicketDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
  }

  function getStatusTone(status) {
    return {
      'To Do': 'todo',
      'In Progress': 'progress',
      Testing: 'testing',
      Done: 'done',
      Blocked: 'blocked',
    }[status] || 'todo';
  }

  function getPriorityLabel(priority) {
    return {
      Critical: 'Critique',
      High: 'Haute',
      Medium: 'Moyenne',
      Low: 'Basse',
    }[priority] || priority;
  }

  function getFilteredTickets(tickets) {
    const priorityOrder = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    const query = ticketExplorerState.query.trim().toLowerCase();
    const filtered = tickets.filter((ticket) => {
      const searchableText = `${ticket.id} ${ticket.title} ${ticket.assignee} ${ticket.labels.join(' ')}`.toLowerCase();
      return (!query || searchableText.includes(query))
        && (ticketExplorerState.status === 'all' || ticket.status === ticketExplorerState.status)
        && (ticketExplorerState.type === 'all' || ticket.type === ticketExplorerState.type)
        && (ticketExplorerState.priority === 'all' || ticket.priority === ticketExplorerState.priority)
        && (ticketExplorerState.assignee === 'all' || ticket.assignee === ticketExplorerState.assignee);
    });

    return filtered.sort((first, second) => {
      let firstValue = first[ticketExplorerState.sortKey];
      let secondValue = second[ticketExplorerState.sortKey];
      if (ticketExplorerState.sortKey === 'priority') {
        firstValue = priorityOrder[first.priority];
        secondValue = priorityOrder[second.priority];
      }
      if (ticketExplorerState.sortKey === 'points') {
        firstValue = Number(firstValue);
        secondValue = Number(secondValue);
      }
      const comparison = typeof firstValue === 'number'
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), 'fr');
      return ticketExplorerState.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  function createSortButton(label, key) {
    const active = ticketExplorerState.sortKey === key;
    const direction = active ? (ticketExplorerState.sortDirection === 'asc' ? '↑' : '↓') : '↕';
    return `<button class="ticket-sort ${active ? 'active' : ''}" type="button" data-ticket-sort="${key}">${label}<span aria-hidden="true">${direction}</span></button>`;
  }

  function createTicketDrawer(ticket) {
    if (!ticket) return '';
    const labels = ticket.labels.map((label) => `<span>${label}</span>`).join('');
    return `
      <div class="ticket-drawer-backdrop" id="ticket-drawer-backdrop">
        <aside class="ticket-drawer" role="dialog" aria-modal="true" aria-labelledby="ticket-drawer-title">
          <div class="ticket-drawer-header">
            <div><span class="ticket-type ${ticket.type.toLowerCase()}">${ticket.type}</span><strong>${ticket.id}</strong></div>
            <button type="button" id="close-ticket-drawer" aria-label="Fermer la fiche du ticket">${icon('close')}</button>
          </div>
          <div class="ticket-drawer-content">
            <span class="ticket-status ${getStatusTone(ticket.status)}">${ticket.status}</span>
            <h2 id="ticket-drawer-title">${ticket.title}</h2>
            <p class="ticket-description">${ticket.description}</p>

            <div class="ticket-detail-grid">
              <div><span>Responsable</span><strong>${ticket.assignee}</strong></div>
              <div><span>Priorité</span><strong class="priority-text ${ticket.priority.toLowerCase()}">${getPriorityLabel(ticket.priority)}</strong></div>
              <div><span>Story points</span><strong>${ticket.points} pts</strong></div>
              <div><span>Rapporteur</span><strong>${ticket.reporter}</strong></div>
              <div><span>Créé le</span><strong>${formatTicketDate(ticket.createdAt)}</strong></div>
              <div><span>Mis à jour</span><strong>${formatTicketDate(ticket.updatedAt)}</strong></div>
            </div>

            <div class="ticket-labels"><span>Labels</span><div>${labels}</div></div>
          </div>
        </aside>
      </div>`;
  }

  function bindTicketExplorerEvents() {
    const searchInput = document.getElementById('ticket-search');
    searchInput?.addEventListener('input', () => {
      clearTimeout(ticketSearchTimer);
      ticketSearchTimer = setTimeout(() => {
        ticketExplorerState.query = searchInput.value;
        ticketExplorerState.page = 1;
        renderJiraTicketsPage(true);
      }, 160);
    });

    document.querySelectorAll('[data-ticket-filter]').forEach((field) => {
      field.addEventListener('change', () => {
        ticketExplorerState[field.dataset.ticketFilter] = field.value;
        ticketExplorerState.page = 1;
        renderJiraTicketsPage();
      });
    });

    document.querySelectorAll('[data-ticket-sort]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.ticketSort;
        if (ticketExplorerState.sortKey === key) {
          ticketExplorerState.sortDirection = ticketExplorerState.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
          ticketExplorerState.sortKey = key;
          ticketExplorerState.sortDirection = key === 'updatedAt' ? 'desc' : 'asc';
        }
        renderJiraTicketsPage();
      });
    });

    document.querySelectorAll('[data-ticket-id]').forEach((row) => {
      const openTicket = () => {
        ticketExplorerState.selectedTicketId = row.dataset.ticketId;
        renderJiraTicketsPage();
      };
      row.addEventListener('click', openTicket);
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openTicket();
        }
      });
    });

    document.querySelectorAll('[data-ticket-page]').forEach((button) => {
      button.addEventListener('click', () => {
        ticketExplorerState.page = Number(button.dataset.ticketPage);
        renderJiraTicketsPage();
      });
    });

    document.getElementById('reset-ticket-filters')?.addEventListener('click', () => {
      ticketExplorerState.query = '';
      ticketExplorerState.status = 'all';
      ticketExplorerState.type = 'all';
      ticketExplorerState.priority = 'all';
      ticketExplorerState.assignee = 'all';
      ticketExplorerState.page = 1;
      renderJiraTicketsPage();
    });

    document.getElementById('close-ticket-drawer')?.addEventListener('click', () => {
      ticketExplorerState.selectedTicketId = null;
      renderJiraTicketsPage();
    });

    document.getElementById('ticket-drawer-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        ticketExplorerState.selectedTicketId = null;
        renderJiraTicketsPage();
      }
    });
  }

  function renderJiraTicketsPage(focusSearch = false) {
    const tickets = window.FakeDataService.getTickets();
    const filteredTickets = getFilteredTickets(tickets);
    const totalPages = Math.max(Math.ceil(filteredTickets.length / ticketExplorerState.pageSize), 1);
    ticketExplorerState.page = Math.min(ticketExplorerState.page, totalPages);
    const startIndex = (ticketExplorerState.page - 1) * ticketExplorerState.pageSize;
    const visibleTickets = filteredTickets.slice(startIndex, startIndex + ticketExplorerState.pageSize);
    const assignees = [...new Set(tickets.map((ticket) => ticket.assignee))].sort((first, second) => first.localeCompare(second, 'fr'));
    const selectedTicket = tickets.find((ticket) => ticket.id === ticketExplorerState.selectedTicketId);
    const activeFilters = ['status', 'type', 'priority', 'assignee'].filter((key) => ticketExplorerState[key] !== 'all').length + (ticketExplorerState.query ? 1 : 0);

    const rows = visibleTickets.map((ticket) => `
      <tr class="ticket-row" data-ticket-id="${ticket.id}" tabindex="0" aria-label="Ouvrir ${ticket.id} — ${ticket.title}">
        <td><strong class="ticket-key">${ticket.id}</strong></td>
        <td><div class="ticket-summary"><span class="ticket-type ${ticket.type.toLowerCase()}">${ticket.type}</span><strong>${ticket.title}</strong><small>${ticket.labels.join(' · ')}</small></div></td>
        <td><span class="ticket-assignee"><i>${ticket.assignee.split(' ').map((part) => part[0]).join('')}</i>${ticket.assignee}</span></td>
        <td><span class="priority-badge ${ticket.priority.toLowerCase()}"><i></i>${getPriorityLabel(ticket.priority)}</span></td>
        <td><span class="ticket-status ${getStatusTone(ticket.status)}">${ticket.status}</span></td>
        <td class="ticket-points">${ticket.points}</td>
        <td class="ticket-updated">${formatTicketDate(ticket.updatedAt)}</td>
      </tr>`).join('');

    const assigneeOptions = assignees.map((assignee) => `<option value="${assignee}" ${ticketExplorerState.assignee === assignee ? 'selected' : ''}>${assignee}</option>`).join('');
    const pageButtons = Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => `
      <button type="button" data-ticket-page="${page}" class="${page === ticketExplorerState.page ? 'active' : ''}" aria-label="Page ${page}">${page}</button>`).join('');

    document.getElementById('page-content').innerHTML = `
      <section class="module-page tickets-page">
        <div class="tickets-page-header">
          <div><span class="module-kicker">Suivi du sprint</span><h2>Explorateur de tickets</h2><p>Recherchez, filtrez et analysez le périmètre du sprint.</p></div>
          <div class="tickets-summary-cards"><div><span>Total</span><strong>${tickets.length}</strong></div><div><span>En cours</span><strong>${tickets.filter((ticket) => ticket.status === 'In Progress').length}</strong></div><div><span>En test</span><strong>${tickets.filter((ticket) => ticket.status === 'Testing').length}</strong></div><div><span>Bloqués</span><strong>${tickets.filter((ticket) => ticket.status === 'Blocked').length}</strong></div></div>
        </div>

        <div class="ticket-filter-bar">
          <label class="ticket-search-field"><span aria-hidden="true">${icon('search')}</span><input id="ticket-search" type="search" placeholder="Rechercher une clé, un titre, un responsable…" autocomplete="off"></label>
          <select data-ticket-filter="status" aria-label="Filtrer par statut"><option value="all">Tous les statuts</option><option value="To Do" ${ticketExplorerState.status === 'To Do' ? 'selected' : ''}>To Do</option><option value="In Progress" ${ticketExplorerState.status === 'In Progress' ? 'selected' : ''}>In Progress</option><option value="Testing" ${ticketExplorerState.status === 'Testing' ? 'selected' : ''}>Testing</option><option value="Done" ${ticketExplorerState.status === 'Done' ? 'selected' : ''}>Done</option><option value="Blocked" ${ticketExplorerState.status === 'Blocked' ? 'selected' : ''}>Blocked</option></select>
          <select data-ticket-filter="type" aria-label="Filtrer par type"><option value="all">Tous les types</option><option value="Story" ${ticketExplorerState.type === 'Story' ? 'selected' : ''}>Story</option><option value="Task" ${ticketExplorerState.type === 'Task' ? 'selected' : ''}>Task</option></select>
          <select data-ticket-filter="priority" aria-label="Filtrer par priorité"><option value="all">Toutes les priorités</option><option value="Critical" ${ticketExplorerState.priority === 'Critical' ? 'selected' : ''}>Critique</option><option value="High" ${ticketExplorerState.priority === 'High' ? 'selected' : ''}>Haute</option><option value="Medium" ${ticketExplorerState.priority === 'Medium' ? 'selected' : ''}>Moyenne</option><option value="Low" ${ticketExplorerState.priority === 'Low' ? 'selected' : ''}>Basse</option></select>
          <select data-ticket-filter="assignee" aria-label="Filtrer par responsable"><option value="all">Tous les responsables</option>${assigneeOptions}</select>
          <button type="button" id="reset-ticket-filters" class="ticket-filter-reset">${icon('reset')}<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button>
        </div>

        <article class="tickets-table-panel">
          <div class="tickets-table-meta"><p><strong>${filteredTickets.length}</strong> ticket${filteredTickets.length > 1 ? 's' : ''} trouvé${filteredTickets.length > 1 ? 's' : ''}</p><span>Cliquez sur une ligne pour afficher les détails</span></div>
          <div class="table-wrap">
            <table class="tickets-table">
              <thead><tr><th>${createSortButton('Clé', 'id')}</th><th>${createSortButton('Ticket', 'title')}</th><th>${createSortButton('Responsable', 'assignee')}</th><th>${createSortButton('Priorité', 'priority')}</th><th>${createSortButton('Statut', 'status')}</th><th>${createSortButton('Pts', 'points')}</th><th>${createSortButton('Mis à jour', 'updatedAt')}</th></tr></thead>
              <tbody>${rows || `<tr class="tickets-empty-row"><td colspan="7"><span>${icon('search')}</span><strong>Aucun ticket trouvé</strong><p>Modifiez ou réinitialisez les filtres.</p></td></tr>`}</tbody>
            </table>
          </div>
          <div class="tickets-pagination"><span>Page ${ticketExplorerState.page} sur ${totalPages}</span><div><button type="button" data-ticket-page="${ticketExplorerState.page - 1}" ${ticketExplorerState.page === 1 ? 'disabled' : ''} aria-label="Page précédente">${icon('arrowLeft')}</button>${pageButtons}<button type="button" data-ticket-page="${ticketExplorerState.page + 1}" ${ticketExplorerState.page === totalPages ? 'disabled' : ''} aria-label="Page suivante">${icon('arrowRight')}</button></div></div>
        </article>
      </section>
      ${createTicketDrawer(selectedTicket)}`;

    const searchInput = document.getElementById('ticket-search');
    if (searchInput) {
      searchInput.value = ticketExplorerState.query;
      if (focusSearch) {
        searchInput.focus();
        searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
      }
    }
    bindTicketExplorerEvents();
  }

  function createRiskItems(data) {
    const bugs = data.bugs.map((bug) => ({ ...bug, kind: 'Bug', riskId: bug.id }));
    const blockers = data.tickets.filter((ticket) => ticket.status === 'Blocked').map((ticket) => ({
      kind: 'Blocage',
      riskId: ticket.id,
      id: ticket.id,
      title: ticket.title,
      severity: 'Critical',
      status: 'Blocked',
      assignee: ticket.assignee,
      reporter: ticket.reporter,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      ageDays: 2,
      impact: 'Critique',
      environment: 'Dépendance externe',
      linkedTicket: ticket.id,
      targetDays: 1,
      description: ticket.description,
      recommendation: 'Escalader la validation fournisseur et définir une solution SMS de repli.',
    }));
    return [...bugs, ...blockers];
  }

  function getSeverityLabel(severity) {
    return { Critical: 'Critique', Major: 'Majeure', Minor: 'Mineure' }[severity] || severity;
  }

  function getRiskStatusTone(status) {
    return { Open: 'open', 'In Progress': 'progress', Closed: 'closed', Blocked: 'blocked' }[status] || 'open';
  }

  function getFilteredRisks(risks) {
    const severityOrder = { Critical: 3, Major: 2, Minor: 1 };
    const query = riskExplorerState.query.trim().toLowerCase();
    const filtered = risks.filter((risk) => {
      const text = `${risk.id} ${risk.title} ${risk.assignee} ${risk.impact}`.toLowerCase();
      return (!query || text.includes(query))
        && (riskExplorerState.kind === 'all' || risk.kind === riskExplorerState.kind)
        && (riskExplorerState.severity === 'all' || risk.severity === riskExplorerState.severity)
        && (riskExplorerState.status === 'all' || risk.status === riskExplorerState.status)
        && (riskExplorerState.assignee === 'all' || risk.assignee === riskExplorerState.assignee);
    });

    return filtered.sort((first, second) => {
      let firstValue = first[riskExplorerState.sortKey];
      let secondValue = second[riskExplorerState.sortKey];
      if (riskExplorerState.sortKey === 'severity') {
        firstValue = severityOrder[first.severity];
        secondValue = severityOrder[second.severity];
      }
      const comparison = typeof firstValue === 'number'
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), 'fr');
      return riskExplorerState.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  function createRiskSortButton(label, key) {
    const active = riskExplorerState.sortKey === key;
    const direction = active ? (riskExplorerState.sortDirection === 'asc' ? '↑' : '↓') : '↕';
    return `<button class="ticket-sort ${active ? 'active' : ''}" type="button" data-risk-sort="${key}">${label}<span aria-hidden="true">${direction}</span></button>`;
  }

  function createBugTrendChart(trend) {
    const max = Math.max(...trend.flatMap((item) => [item.created, item.resolved]), 1);
    const groups = trend.map((item, index) => {
      const x = 48 + (index * 88);
      const createdHeight = (item.created / max) * 92;
      const resolvedHeight = (item.resolved / max) * 92;
      return `<g><rect class="risk-bar-created" x="${x}" y="${126 - createdHeight}" width="20" height="${createdHeight}" rx="3"><title>${item.created} bugs créés</title></rect><rect class="risk-bar-resolved" x="${x + 24}" y="${126 - resolvedHeight}" width="20" height="${resolvedHeight}" rx="3"><title>${item.resolved} bugs résolus</title></rect><text class="chart-label" x="${x + 22}" y="145">${item.sprint}</text></g>`;
    }).join('');
    const lines = [34, 64, 94, 126].map((y) => `<line x1="42" y1="${y}" x2="460" y2="${y}"></line>`).join('');
    return `<div class="risk-chart-wrap"><svg class="risk-chart" viewBox="0 0 500 155" role="img" aria-label="Bugs créés et résolus sur cinq sprints"><g class="chart-grid">${lines}</g>${groups}</svg><div class="chart-legend"><span><i class="risk-created"></i>Créés</span><span><i class="risk-resolved"></i>Résolus</span></div></div>`;
  }

  function createRiskDrawer(risk) {
    if (!risk) return '';
    const overdue = risk.status !== 'Closed' && risk.ageDays > risk.targetDays;
    return `
      <div class="ticket-drawer-backdrop" id="risk-drawer-backdrop">
        <aside class="ticket-drawer risk-drawer" role="dialog" aria-modal="true" aria-labelledby="risk-drawer-title">
          <div class="ticket-drawer-header"><div><span class="risk-kind ${risk.kind === 'Blocage' ? 'blocker' : ''}">${risk.kind}</span><strong>${risk.id}</strong></div><button type="button" id="close-risk-drawer" aria-label="Fermer la fiche du risque">${icon('close')}</button></div>
          <div class="ticket-drawer-content">
            <div class="risk-drawer-badges"><span class="risk-severity ${risk.severity.toLowerCase()}">${getSeverityLabel(risk.severity)}</span><span class="risk-status ${getRiskStatusTone(risk.status)}">${risk.status}</span>${overdue ? '<span class="risk-overdue-badge">Hors délai</span>' : ''}</div>
            <h2 id="risk-drawer-title">${risk.title}</h2><p class="ticket-description">${risk.description}</p>
            <div class="ticket-detail-grid">
              <div><span>Responsable</span><strong>${risk.assignee}</strong></div><div><span>Rapporteur</span><strong>${risk.reporter}</strong></div>
              <div><span>Ancienneté</span><strong>${risk.ageDays} jour${risk.ageDays > 1 ? 's' : ''}</strong></div><div><span>Délai cible</span><strong>${risk.targetDays} jour${risk.targetDays > 1 ? 's' : ''}</strong></div>
              <div><span>Impact</span><strong>${risk.impact}</strong></div><div><span>Environnement</span><strong>${risk.environment}</strong></div>
              <div><span>Élément lié</span><strong>${risk.linkedTicket}</strong></div><div><span>Mis à jour</span><strong>${formatTicketDate(risk.updatedAt)}</strong></div>
            </div>
            <div class="risk-recommendation"><span aria-hidden="true">${icon('arrowRight')}</span><div><strong>Action recommandée</strong><p>${risk.recommendation}</p></div></div>
          </div>
        </aside>
      </div>`;
  }

  function bindRiskExplorerEvents() {
    const searchInput = document.getElementById('risk-search');
    searchInput?.addEventListener('input', () => {
      clearTimeout(riskSearchTimer);
      riskSearchTimer = setTimeout(() => {
        riskExplorerState.query = searchInput.value;
        renderRisksPage(true);
      }, 160);
    });
    document.querySelectorAll('[data-risk-filter]').forEach((field) => {
      field.addEventListener('change', () => {
        riskExplorerState[field.dataset.riskFilter] = field.value;
        renderRisksPage();
      });
    });
    document.querySelectorAll('[data-risk-sort]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.riskSort;
        if (riskExplorerState.sortKey === key) riskExplorerState.sortDirection = riskExplorerState.sortDirection === 'asc' ? 'desc' : 'asc';
        else {
          riskExplorerState.sortKey = key;
          riskExplorerState.sortDirection = key === 'ageDays' ? 'desc' : 'asc';
        }
        renderRisksPage();
      });
    });
    document.querySelectorAll('[data-risk-id]').forEach((row) => {
      const openRisk = () => {
        riskExplorerState.selectedRiskId = row.dataset.riskId;
        renderRisksPage();
      };
      row.addEventListener('click', openRisk);
      if (row.matches('tr')) {
        row.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openRisk();
          }
        });
      }
    });
    document.getElementById('reset-risk-filters')?.addEventListener('click', () => {
      riskExplorerState.query = '';
      riskExplorerState.kind = 'all';
      riskExplorerState.severity = 'all';
      riskExplorerState.status = 'all';
      riskExplorerState.assignee = 'all';
      renderRisksPage();
    });
    document.getElementById('close-risk-drawer')?.addEventListener('click', () => {
      riskExplorerState.selectedRiskId = null;
      renderRisksPage();
    });
    document.getElementById('risk-drawer-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        riskExplorerState.selectedRiskId = null;
        renderRisksPage();
      }
    });
  }

  function renderRisksPage(focusSearch = false) {
    const data = window.FakeDataService.getDashboardData();
    const risks = createRiskItems(data);
    const filteredRisks = getFilteredRisks(risks);
    const selectedRisk = risks.find((risk) => risk.riskId === riskExplorerState.selectedRiskId);
    const openRisks = risks.filter((risk) => risk.status !== 'Closed');
    const overdueRisks = openRisks.filter((risk) => risk.ageDays > risk.targetDays);
    const assignees = [...new Set(risks.map((risk) => risk.assignee))].sort((first, second) => first.localeCompare(second, 'fr'));
    const activeFilters = ['kind', 'severity', 'status', 'assignee'].filter((key) => riskExplorerState[key] !== 'all').length + (riskExplorerState.query ? 1 : 0);
    const rows = filteredRisks.map((risk) => {
      const overdue = risk.status !== 'Closed' && risk.ageDays > risk.targetDays;
      return `<tr class="ticket-row risk-row" data-risk-id="${risk.riskId}" tabindex="0" aria-label="Ouvrir ${risk.id} — ${risk.title}"><td><span class="risk-kind ${risk.kind === 'Blocage' ? 'blocker' : ''}">${risk.kind}</span></td><td><div class="risk-summary"><strong>${risk.id} · ${risk.title}</strong><small>${risk.environment} · lié à ${risk.linkedTicket}</small></div></td><td><span class="risk-severity ${risk.severity.toLowerCase()}"><i></i>${getSeverityLabel(risk.severity)}</span></td><td><span class="risk-status ${getRiskStatusTone(risk.status)}">${risk.status}</span></td><td><span class="ticket-assignee"><i>${risk.assignee.split(' ').map((part) => part[0]).join('')}</i>${risk.assignee}</span></td><td><span class="risk-age ${overdue ? 'overdue' : ''}">${risk.ageDays} j${overdue ? '<i>Hors délai</i>' : ''}</span></td><td><strong class="risk-impact">${risk.impact}</strong></td></tr>`;
    }).join('');
    const assigneeOptions = assignees.map((assignee) => `<option value="${assignee}" ${riskExplorerState.assignee === assignee ? 'selected' : ''}>${assignee}</option>`).join('');
    const overdueList = overdueRisks.slice(0, 3).map((risk) => `<button type="button" data-risk-id="${risk.riskId}"><span class="risk-severity ${risk.severity.toLowerCase()}">${getSeverityLabel(risk.severity)}</span><strong>${risk.id}</strong><p>${risk.title}</p><i>${risk.ageDays - risk.targetDays} j de retard</i></button>`).join('');

    document.getElementById('page-content').innerHTML = `
      <section class="module-page risks-page">
        <div class="risk-page-header"><div><span class="module-kicker">Pilotage des risques</span><h2>Bugs & Blocages</h2><p>Priorisez les anomalies et dépendances qui menacent le sprint.</p></div><span class="risk-health ${overdueRisks.length ? 'warning' : ''}"><i></i>${overdueRisks.length ? 'Attention requise' : 'Situation stable'}</span></div>
        <div class="risk-kpi-grid"><article><span>Bugs ouverts</span><strong>${data.bugs.filter((bug) => bug.status !== 'Closed').length}</strong><small>anomalies non clôturées</small></article><article><span>Critiques</span><strong>${openRisks.filter((risk) => risk.severity === 'Critical').length}</strong><small>priorité immédiate</small></article><article><span>Tickets bloqués</span><strong>${risks.filter((risk) => risk.kind === 'Blocage').length}</strong><small>dépendances actives</small></article><article class="${overdueRisks.length ? 'danger' : ''}"><span>Hors délai cible</span><strong>${overdueRisks.length}</strong><small>éléments à escalader</small></article></div>
        <div class="risk-insights-grid"><article class="panel"><div class="panel-heading"><div><h3>Bugs créés vs résolus</h3><p>Évolution sur les cinq derniers sprints</p></div></div>${createBugTrendChart(data.bugTrend)}</article><article class="panel"><div class="panel-heading"><div><h3>Échéances dépassées</h3><p>Risques classés par urgence</p></div><span class="alert-count">${overdueRisks.length}</span></div><div class="risk-overdue-list">${overdueList || '<p class="risk-empty">Aucun élément hors délai.</p>'}</div></article></div>
        <div class="ticket-filter-bar risk-filter-bar"><label class="ticket-search-field"><span aria-hidden="true">${icon('search')}</span><input id="risk-search" type="search" placeholder="Rechercher un bug, un blocage, un responsable…" autocomplete="off"></label><select data-risk-filter="kind" aria-label="Filtrer par type"><option value="all">Tous les types</option><option value="Bug" ${riskExplorerState.kind === 'Bug' ? 'selected' : ''}>Bugs</option><option value="Blocage" ${riskExplorerState.kind === 'Blocage' ? 'selected' : ''}>Blocages</option></select><select data-risk-filter="severity" aria-label="Filtrer par sévérité"><option value="all">Toutes les sévérités</option><option value="Critical" ${riskExplorerState.severity === 'Critical' ? 'selected' : ''}>Critique</option><option value="Major" ${riskExplorerState.severity === 'Major' ? 'selected' : ''}>Majeure</option><option value="Minor" ${riskExplorerState.severity === 'Minor' ? 'selected' : ''}>Mineure</option></select><select data-risk-filter="status" aria-label="Filtrer par statut"><option value="all">Tous les statuts</option><option value="Open" ${riskExplorerState.status === 'Open' ? 'selected' : ''}>Open</option><option value="In Progress" ${riskExplorerState.status === 'In Progress' ? 'selected' : ''}>In Progress</option><option value="Blocked" ${riskExplorerState.status === 'Blocked' ? 'selected' : ''}>Blocked</option><option value="Closed" ${riskExplorerState.status === 'Closed' ? 'selected' : ''}>Closed</option></select><select data-risk-filter="assignee" aria-label="Filtrer par responsable"><option value="all">Tous les responsables</option>${assigneeOptions}</select><button type="button" id="reset-risk-filters" class="ticket-filter-reset">${icon('reset')}<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button></div>
        <article class="tickets-table-panel risk-table-panel"><div class="tickets-table-meta"><p><strong>${filteredRisks.length}</strong> élément${filteredRisks.length > 1 ? 's' : ''}</p><span>Cliquez sur une ligne pour analyser le risque</span></div><div class="table-wrap"><table class="tickets-table risks-table"><thead><tr><th>${createRiskSortButton('Type', 'kind')}</th><th>${createRiskSortButton('Risque', 'title')}</th><th>${createRiskSortButton('Sévérité', 'severity')}</th><th>${createRiskSortButton('Statut', 'status')}</th><th>${createRiskSortButton('Responsable', 'assignee')}</th><th>${createRiskSortButton('Ancienneté', 'ageDays')}</th><th>${createRiskSortButton('Impact', 'impact')}</th></tr></thead><tbody>${rows || `<tr class="tickets-empty-row"><td colspan="7"><span>${icon('done')}</span><strong>Aucun risque trouvé</strong><p>Modifiez ou réinitialisez les filtres.</p></td></tr>`}</tbody></table></div></article>
      </section>${createRiskDrawer(selectedRisk)}`;

    const searchInput = document.getElementById('risk-search');
    if (searchInput) {
      searchInput.value = riskExplorerState.query;
      if (focusSearch) {
        searchInput.focus();
        searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
      }
    }
    bindRiskExplorerEvents();
  }

  function renderModule(page) {
    const module = modules[page];
    const data = window.FakeDataService.getDashboardData();
    const kpis = window.SprintKpiService.calculate(data.currentSprint, data.tickets, data.bugs);
    const cards = module.cards(data, kpis).map(([label, value, detail]) => `
      <article class="module-card"><span>${label}</span><strong>${value}</strong><p>${detail}</p></article>`).join('');

    document.getElementById('page-content').innerHTML = `
      <section class="module-page">
        <div class="module-hero">
          <div class="module-hero-copy"><span class="module-kicker">${module.kicker}</span><h2>${module.title}</h2><p>${module.description}</p></div>
          <div class="module-visual" aria-hidden="true">${icon(module.icon)}</div>
        </div>
        <div class="module-cards">${cards}</div>
      </section>`;
  }

  function renderSettingsPage() {
    const thresholds = window.KpiThresholdService.getThresholds();
    const container = document.getElementById('page-content');
    container.innerHTML = `
      <section class="module-page settings-page page-enter">
        <header class="settings-page-header">
          <div><span class="module-kicker">Configuration</span><h2>Seuils de pilotage</h2><p>Adaptez les règles utilisées pour qualifier la santé du sprint et la charge de l’équipe.</p></div>
          <span class="settings-header-icon">${icon('sliders')}</span>
        </header>

        <div class="settings-layout">
          <form class="settings-threshold-panel" id="kpi-threshold-form" novalidate>
            <div class="settings-panel-heading"><div><span>Règles KPI</span><h3>Niveaux d’alerte</h3><p>Les changements s’appliquent immédiatement au Dashboard, à l’Équipe et à l’Analyse.</p></div><span class="settings-local-badge">Enregistré localement</span></div>
            <div class="settings-threshold-grid">
              <label class="settings-threshold-field" for="threshold-completion-risk"><span class="settings-field-icon blue">${icon('percentage')}</span><span class="settings-field-copy"><strong>Complétion minimale</strong><small>En dessous de cette valeur, le sprint passe en risque.</small></span><span class="settings-number-control"><input id="threshold-completion-risk" name="completionRisk" type="number" min="1" max="99" step="1" value="${thresholds.completion.riskBelow}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-completion-target"><span class="settings-field-icon green">${icon('target')}</span><span class="settings-field-copy"><strong>Objectif de complétion</strong><small>À partir de cette valeur, l’objectif est considéré comme maîtrisé.</small></span><span class="settings-number-control"><input id="threshold-completion-target" name="completionTarget" type="number" min="1" max="100" step="1" value="${thresholds.completion.targetAt}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-blockage"><span class="settings-field-icon orange">${icon('blocked')}</span><span class="settings-field-copy"><strong>Blocage critique</strong><small>Au-dessus de cette proportion de tickets, une intervention est requise.</small></span><span class="settings-number-control"><input id="threshold-blockage" name="blockageCritical" type="number" min="0" max="100" step="1" value="${thresholds.blockage.criticalAbove}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-reliability-critical"><span class="settings-field-icon orange">${icon('alert')}</span><span class="settings-field-copy"><strong>Fiabilité critique</strong><small>En dessous de cette valeur, la livraison devient critique.</small></span><span class="settings-number-control"><input id="threshold-reliability-critical" name="reliabilityCritical" type="number" min="0" max="99" step="1" value="${thresholds.reliability.criticalBelow}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-reliability-target"><span class="settings-field-icon green">${icon('target')}</span><span class="settings-field-copy"><strong>Objectif de fiabilité</strong><small>À partir de cette valeur, la livraison est considérée stable.</small></span><span class="settings-number-control"><input id="threshold-reliability-target" name="reliabilityTarget" type="number" min="1" max="100" step="1" value="${thresholds.reliability.stableAt}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-quality-risk"><span class="settings-field-icon red">${icon('bug')}</span><span class="settings-field-copy"><strong>Qualité critique</strong><small>En dessous de cette valeur, la qualité nécessite une intervention.</small></span><span class="settings-number-control"><input id="threshold-quality-risk" name="qualityRisk" type="number" min="0" max="99" step="1" value="${thresholds.quality.riskBelow}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-quality-target"><span class="settings-field-icon green">${icon('quality')}</span><span class="settings-field-copy"><strong>Objectif de qualité</strong><small>Part minimale du périmètre attendue sans bug ouvert.</small></span><span class="settings-number-control"><input id="threshold-quality-target" name="qualityTarget" type="number" min="1" max="100" step="1" value="${thresholds.quality.targetAt}" required><i>%</i></span></label>
              <label class="settings-threshold-field" for="threshold-overload"><span class="settings-field-icon red">${icon('users')}</span><span class="settings-field-copy"><strong>Seuil de surcharge</strong><small>Une charge supérieure à cette capacité signale une surcharge.</small></span><span class="settings-number-control"><input id="threshold-overload" name="loadOverload" type="number" min="50" max="200" step="1" value="${thresholds.load.overloadedAbove}" required><i>%</i></span></label>
            </div>
            <p class="settings-form-error" id="settings-form-error" role="alert" hidden></p>
            <div class="settings-form-actions"><button class="settings-reset-button" id="reset-kpi-thresholds" type="button">${icon('reset')}Valeurs par défaut</button><button class="settings-save-button" type="submit">${icon('check')}Enregistrer les seuils</button></div>
          </form>

          <aside class="settings-threshold-summary">
            <span>Lecture actuelle</span><h3>Règles actives</h3>
            <div class="settings-rule-list"><div><i class="danger"></i><span>Risque de complétion</span><strong>&lt; ${thresholds.completion.riskBelow}%</strong></div><div><i class="success"></i><span>Objectif de complétion</span><strong>≥ ${thresholds.completion.targetAt}%</strong></div><div><i class="warning"></i><span>Blocage critique</span><strong>&gt; ${thresholds.blockage.criticalAbove}%</strong></div><div><i class="danger"></i><span>Fiabilité critique</span><strong>&lt; ${thresholds.reliability.criticalBelow}%</strong></div><div><i class="success"></i><span>Fiabilité stable</span><strong>≥ ${thresholds.reliability.stableAt}%</strong></div><div><i class="danger"></i><span>Qualité critique</span><strong>&lt; ${thresholds.quality.riskBelow}%</strong></div><div><i class="success"></i><span>Objectif de qualité</span><strong>≥ ${thresholds.quality.targetAt}%</strong></div><div><i class="danger"></i><span>Surcharge</span><strong>&gt; ${thresholds.load.overloadedAbove}%</strong></div></div>
            <div class="settings-summary-note">${icon('info')}<p>Ces préférences restent sur cet appareil. Elles pourront être centralisées lorsque la base de données sera connectée.</p></div>
          </aside>
        </div>
        <div class="settings-save-status" id="settings-save-status" role="status" aria-live="polite"></div>
      </section>`;

    const form = document.getElementById('kpi-threshold-form');
    const errorElement = document.getElementById('settings-form-error');
    const showStatus = (message, tone = 'success') => {
      const status = document.getElementById('settings-save-status');
      if (!status) return;
      status.className = `settings-save-status visible ${tone}`;
      status.innerHTML = `${icon(tone === 'success' ? 'done' : 'alert')}<span>${message}</span>`;
      window.setTimeout(() => status.classList.remove('visible'), 2800);
    };
    const readNumber = (name) => Number(new FormData(form).get(name));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const completionRisk = readNumber('completionRisk');
      const completionTarget = readNumber('completionTarget');
      const blockageCritical = readNumber('blockageCritical');
      const reliabilityCritical = readNumber('reliabilityCritical');
      const reliabilityTarget = readNumber('reliabilityTarget');
      const qualityRisk = readNumber('qualityRisk');
      const qualityTarget = readNumber('qualityTarget');
      const loadOverload = readNumber('loadOverload');
      if (!form.checkValidity()) {
        errorElement.textContent = 'Vérifiez les valeurs : elles doivent rester dans les limites indiquées.';
        errorElement.hidden = false;
        form.reportValidity();
        return;
      }
      if (completionTarget <= completionRisk) {
        errorElement.textContent = 'L’objectif de complétion doit être supérieur au seuil de risque.';
        errorElement.hidden = false;
        document.getElementById('threshold-completion-target').focus();
        return;
      }
      if (reliabilityTarget <= reliabilityCritical) {
        errorElement.textContent = 'L’objectif de fiabilité doit être supérieur au seuil critique.';
        errorElement.hidden = false;
        document.getElementById('threshold-reliability-target').focus();
        return;
      }
      if (qualityTarget <= qualityRisk) {
        errorElement.textContent = 'L’objectif de qualité doit être supérieur au seuil critique.';
        errorElement.hidden = false;
        document.getElementById('threshold-quality-target').focus();
        return;
      }
      errorElement.hidden = true;
      window.KpiThresholdService.update({
        completion: { riskBelow: completionRisk, targetAt: completionTarget },
        blockage: { criticalAbove: blockageCritical },
        reliability: { criticalBelow: reliabilityCritical, stableAt: reliabilityTarget },
        quality: { riskBelow: qualityRisk, targetAt: qualityTarget },
        load: { overloadedAbove: loadOverload },
      });
      showStatus('Seuils enregistrés et indicateurs recalculés.');
    });

    document.getElementById('reset-kpi-thresholds').addEventListener('click', () => {
      window.KpiThresholdService.reset();
      showStatus('Valeurs par défaut restaurées.');
    });
    form.querySelectorAll('input').forEach((input) => input.addEventListener('input', () => {
      errorElement.hidden = true;
    }));
  }

  function navigate(page, title) {
    const routeAliases = {
      project: 'dashboard',
      sprints: 'dashboard',
      jiraTickets: 'dashboard',
      blockers: 'dashboard',
      teamCapacity: 'team',
      developers: 'team',
      testers: 'team',
      github: 'team',
    };
    page = routeAliases[page] || page;
    title = pageTitles[page] || title;
    currentPage = page;

    document.querySelectorAll('.nav-item').forEach((item) => {
      const active = item.dataset.page === page;
      item.classList.toggle('active', active);
      item.setAttribute('aria-current', active ? 'page' : 'false');
    });

    document.getElementById('page-title').textContent = title || pageTitles[page] || 'Com&Dev KPI';
    document.getElementById('page-subtitle').textContent = pageDescriptions[page] || 'Espace de pilotage Com&Dev';
    document.getElementById('dashboard-search').value = '';
    document.querySelector('.search-box').hidden = true;

    if (page === 'dashboard') {
      window.DashboardRenderer.renderHome();
      return;
    }

    if (page === 'team') {
      window.TeamCapacityView.render();
      return;
    }

    if (page === 'analysis') {
      window.AnalysisView.render();
      return;
    }

    if (page === 'settings') {
      renderSettingsPage();
      return;
    }

    renderModule(page);
  }

  function initialize() {
    document.querySelectorAll('.nav-item').forEach((item) => {
      item.addEventListener('click', () => navigate(item.dataset.page, item.dataset.title));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && ticketExplorerState.selectedTicketId) {
        ticketExplorerState.selectedTicketId = null;
        renderJiraTicketsPage();
      } else if (event.key === 'Escape' && riskExplorerState.selectedRiskId) {
        riskExplorerState.selectedRiskId = null;
        renderRisksPage();
      }
    });
    window.addEventListener('app-context-change', () => navigate(currentPage));
    window.addEventListener('kpi-thresholds-change', () => navigate(currentPage));
  }

  window.AppNavigation = Object.freeze({ initialize, navigate });
}());
