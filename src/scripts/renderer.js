(function createRenderer() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let synchronizedAt = new Date();
  const dashboardFilters = {
    sprintId: 'SPR-24',
    team: 'all',
    period: '5',
  };

  function formatTime(date) {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date);
  }

  function formatShortDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' }).format(new Date(`${value}T12:00:00`));
  }

  function formatSigned(value, suffix = '') {
    return `${value > 0 ? '+' : ''}${value}${suffix}`;
  }

  function createHistoricalKpis(summary, platform, fallback = {}) {
    const plannedStoryPoints = Number(summary?.plannedPoints ?? fallback.plannedPoints ?? 0);
    const deliveredStoryPoints = Number(summary?.deliveredPoints ?? fallback.deliveredPoints ?? 0);
    const tickets = summary?.tickets || fallback.tickets || {};
    return Object.freeze({
      platform,
      velocity: deliveredStoryPoints,
      completionRate: plannedStoryPoints ? Math.round((deliveredStoryPoints / plannedStoryPoints) * 100) : 0,
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints: Math.max(plannedStoryPoints - deliveredStoryPoints, 0),
      ticketsToDo: tickets.toDo || 0,
      ticketsInProgress: tickets.inProgress || 0,
      ticketsTesting: tickets.testing || 0,
      ticketsDone: tickets.done || 0,
      ticketsBlocked: tickets.blocked || 0,
      openBugs: summary?.openBugs ?? fallback.openBugs ?? 0,
      fixedBugs: summary?.fixedBugs ?? 0,
      criticalBugs: summary?.criticalBugs ?? 0,
      totalTickets: Object.values(tickets).reduce((total, count) => total + count, 0),
    });
  }

  function getSprintPlatformKpis(data, sprint) {
    return sprint.id === data.currentSprint.id
      ? window.SprintKpiService.calculateByPlatform(data.currentSprint, data.tickets, data.bugs)
      : getHistoricalPlatformKpis(sprint);
  }

  function aggregateKpis(metrics, platform) {
    const sumMetric = (key) => metrics.reduce((total, item) => total + Number(item[key] || 0), 0);
    const plannedStoryPoints = sumMetric('plannedStoryPoints');
    const deliveredStoryPoints = sumMetric('deliveredStoryPoints');
    return Object.freeze({
      platform,
      velocity: metrics.length ? Math.round(deliveredStoryPoints / metrics.length) : 0,
      completionRate: plannedStoryPoints ? Math.round((deliveredStoryPoints / plannedStoryPoints) * 100) : 0,
      plannedStoryPoints,
      deliveredStoryPoints,
      remainingStoryPoints: Math.max(plannedStoryPoints - deliveredStoryPoints, 0),
      ticketsToDo: sumMetric('ticketsToDo'),
      ticketsInProgress: sumMetric('ticketsInProgress'),
      ticketsTesting: sumMetric('ticketsTesting'),
      ticketsDone: sumMetric('ticketsDone'),
      ticketsBlocked: sumMetric('ticketsBlocked'),
      openBugs: sumMetric('openBugs'),
      fixedBugs: sumMetric('fixedBugs'),
      criticalBugs: sumMetric('criticalBugs'),
      totalTickets: sumMetric('totalTickets'),
    });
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
    const metricSets = safeSprints.map((sprint) => getSprintPlatformKpis(data, sprint));
    const platformKpis = Object.freeze({
      All: aggregateKpis(metricSets.map((metrics) => metrics.All), 'All'),
      Web: aggregateKpis(metricSets.map((metrics) => metrics.Web), 'Web'),
      Mobile: aggregateKpis(metricSets.map((metrics) => metrics.Mobile), 'Mobile'),
    });
    const kpis = platformKpis[globalContext.platform] || platformKpis.All;
    const newestSprint = safeSprints[0];
    const oldestSprint = safeSprints.at(-1);
    const oldestIndex = data.sprints.findIndex((sprint) => sprint.id === oldestSprint.id);
    const previousSprints = data.sprints.slice(oldestIndex + 1, oldestIndex + 1 + safeSprints.length);
    const previousMetricSets = previousSprints.map((item) => getSprintPlatformKpis(data, item));
    const previousPlatformKpis = previousMetricSets.length ? Object.freeze({
      All: aggregateKpis(previousMetricSets.map((metrics) => metrics.All), 'All'),
      Web: aggregateKpis(previousMetricSets.map((metrics) => metrics.Web), 'Web'),
      Mobile: aggregateKpis(previousMetricSets.map((metrics) => metrics.Mobile), 'Mobile'),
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
      selectedEpic: epic,
      kpis,
      platformKpis,
      previousPlatformKpis,
      activePlatform: globalContext.platform,
      isCurrentSprint: includesCurrentSprint,
      isMultiSprint,
    };
  }

  function getVelocityHistory(data, sprint) {
    const sprintNumber = Number(sprint.id.replace('SPR-', ''));
    const period = Number(dashboardFilters.period);
    return data.velocityHistory
      .filter((item) => Number(item.sprint.replace('S', '')) <= sprintNumber)
      .slice(-period);
  }

  function createFilterBar(data) {
    const sprintOptions = data.sprints.map((sprint) => `
      <option value="${sprint.id}" ${sprint.id === dashboardFilters.sprintId ? 'selected' : ''}>${sprint.id} · ${sprint.status}</option>`).join('');

    return `
      <form class="dashboard-filters" id="dashboard-filters">
        <div class="filter-intro"><span aria-hidden="true">${icon('sprint')}</span><div><strong>Sprint affiché</strong><small>Choisissez le cycle à consulter</small></div></div>
        <label class="filter-field"><span>Sprint</span><select data-dashboard-filter="sprintId">${sprintOptions}</select></label>
      </form>`;
  }

  function createKpiCards(kpis, sprint, isCurrentSprint, sprintCount = 1) {
    const velocityDelta = kpis.velocity - sprint.previousVelocity;
    const velocityTone = velocityDelta < 0 ? 'bad' : '';
    const cards = [
      ['velocity', 'green', sprintCount > 1 ? 'Vélocité moyenne' : 'Vélocité', kpis.velocity, 'pts', formatSigned(velocityDelta, ' pts'), velocityTone, sprintCount > 1 ? 'par rapport aux sprints antérieurs' : 'par rapport au sprint précédent', 'featured'],
      ['percentage', 'blue', 'Taux de complétion', kpis.completionRate, '%', `${kpis.deliveredStoryPoints}/${kpis.plannedStoryPoints}`, '', 'points livrés sur le périmètre', ''],
      ['storyPoints', 'green', 'Story points livrés', kpis.deliveredStoryPoints, 'pts', sprintCount > 1 ? `${sprintCount} sprints` : formatSigned(velocityDelta), sprintCount > 1 ? '' : velocityTone, sprintCount > 1 ? 'total sur les sprints sélectionnés' : 'points terminés sur ce sprint', ''],
      ['blocked', 'orange', 'Tickets bloqués', kpis.ticketsBlocked, '', kpis.ticketsBlocked ? 'Action requise' : 'Stable', kpis.ticketsBlocked ? 'bad' : '', 'éléments nécessitant une décision', kpis.ticketsBlocked ? 'warning-card' : ''],
      ['bug', 'red', 'Bugs ouverts', kpis.openBugs, '', kpis.openBugs ? 'À surveiller' : 'Stable', kpis.openBugs ? 'bad' : '', 'anomalies encore non clôturées', kpis.openBugs ? 'danger-card' : ''],
    ];

    return cards.map(([iconName, tone, label, value, unit, delta, deltaTone, caption, cardTone]) => `
      <article class="kpi-card ${cardTone}">
        <div class="kpi-head"><span class="kpi-icon ${tone}">${icon(iconName)}</span><span class="kpi-delta ${deltaTone}">${delta}</span></div>
        <p>${label}</p><strong>${value}<small>${unit}</small></strong><span>${caption}</span>
      </article>`).join('');
  }

  function createVelocityChart(history) {
    const max = Math.max(...history.map((item) => item.points)) + 4;
    const min = Math.min(...history.map((item) => item.points)) - 4;
    const spacing = history.length > 1 ? 408 / (history.length - 1) : 0;
    const coordinates = history.map((item, index) => {
      const x = 42 + (index * spacing);
      const y = 122 - (((item.points - min) / Math.max(max - min, 1)) * 88);
      return { ...item, x, y };
    });
    const points = coordinates.map((point) => `${point.x},${point.y}`).join(' ');
    const area = `42,130 ${points} ${coordinates.at(-1).x},130`;
    const lines = [35, 65, 95, 125].map((y) => `<line x1="42" y1="${y}" x2="450" y2="${y}"></line>`).join('');
    const dots = coordinates.map((point) => `<circle class="chart-dot" cx="${point.x}" cy="${point.y}" r="4"><title>${point.points} points</title></circle>`).join('');
    const labels = coordinates.map((point) => `<text class="chart-label" x="${point.x}" y="146">${point.sprint}</text>`).join('');
    return `<svg class="velocity-chart" viewBox="0 0 500 150" role="img" aria-label="Évolution de la vélocité"><g class="chart-grid">${lines}</g><polygon class="chart-area" points="${area}"></polygon><polyline class="chart-line" points="${points}"></polyline>${dots}${labels}</svg>`;
  }

  function createBurndownChart(sprint) {
    const values = sprint.burndown;
    const max = sprint.plannedPoints;
    const lastIndex = values.length - 1;
    const toY = (value) => 132 - ((value / Math.max(max, 1)) * 98);
    const actualCoordinates = values.map((value, index) => ({ x: 42 + (index * (420 / lastIndex)), y: toY(value), value }));
    const idealCoordinates = values.map((value, index) => ({ x: 42 + (index * (420 / lastIndex)), y: toY(max * (1 - (index / lastIndex))) }));
    const actualPoints = actualCoordinates.map((point) => `${point.x},${point.y}`).join(' ');
    const idealPoints = idealCoordinates.map((point) => `${point.x},${point.y}`).join(' ');
    const horizontalLines = [34, 66, 98, 132].map((y) => `<line x1="42" y1="${y}" x2="462" y2="${y}"></line>`).join('');
    const labels = values.map((value, index) => index % 2 === 0 || index === lastIndex ? `<text class="chart-label" x="${42 + (index * (420 / lastIndex))}" y="151">J${index + 1}</text>` : '').join('');
    const dots = actualCoordinates.map((point) => `<circle class="burndown-dot" cx="${point.x}" cy="${point.y}" r="3.5"><title>Jour : ${point.value} points restants</title></circle>`).join('');

    return `
      <div class="burndown-chart-wrap">
        <svg class="burndown-chart" viewBox="0 0 505 158" role="img" aria-label="Burndown du ${sprint.id}">
          <g class="chart-grid">${horizontalLines}</g>
          <polyline class="burndown-ideal" points="${idealPoints}"></polyline>
          <polyline class="burndown-actual" points="${actualPoints}"></polyline>
          ${dots}${labels}
        </svg>
        <div class="chart-legend"><span><i class="actual"></i>Reste réel</span><span><i class="ideal"></i>Trajectoire idéale</span></div>
      </div>`;
  }

  function createStatusRows(kpis) {
    const rows = [
      ['To Do', 'todo', kpis.ticketsToDo, 'gray'],
      ['In Progress', 'progress', kpis.ticketsInProgress, 'blue'],
      ['Testing', 'testing', kpis.ticketsTesting, 'purple'],
      ['Done', 'done', kpis.ticketsDone, ''],
      ['Bloqués', 'blocked', kpis.ticketsBlocked, 'red'],
    ];
    const maximum = Math.max(...rows.map((row) => row[2]), 1);
    return rows.map(([label, tone, count, progressTone]) => `
      <div class="status-row"><span class="status-dot ${tone}"></span><span>${label}</span><progress class="mini-progress ${progressTone}" max="${maximum}" value="${count}">${count}</progress><strong>${count}</strong></div>`).join('');
  }

  function getHistoricalPlatformKpis(sprint) {
    return {
      All: createHistoricalKpis(null, 'All', sprint),
      Web: createHistoricalKpis(sprint.platforms?.Web, 'Web'),
      Mobile: createHistoricalKpis(sprint.platforms?.Mobile, 'Mobile'),
    };
  }

  function createDashboardBurndown(sprint, kpis, activePlatform) {
    const sourceValues = sprint.burndown || [];
    if (sourceValues.length < 2) return '<p class="sprint-chart-empty">Burndown indisponible pour ce sprint.</p>';
    const ratio = activePlatform === 'All' ? 1 : kpis.plannedStoryPoints / Math.max(sprint.plannedPoints, 1);
    const values = sourceValues.map((value) => Math.round(value * ratio));
    values[0] = kpis.plannedStoryPoints;
    const width = 640;
    const height = 230;
    const left = 48;
    const right = 18;
    const top = 20;
    const bottom = 38;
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
    const points = values.map((value, index) => `<circle class="sprint-burndown-point" cx="${toX(index)}" cy="${toY(value)}" r="4"><title>Jour ${index + 1} : ${value} points restants</title></circle>`).join('');
    const labels = values.map((value, index) => (index % 2 === 0 || index === values.length - 1) ? `<text class="sprint-burndown-day" x="${toX(index)}" y="${height - 10}">J${index + 1}</text>` : '').join('');
    const scopeLabel = activePlatform === 'All' ? 'Reste réel' : `Reste estimé · ${activePlatform}`;

    return `<div class="sprint-burndown-wrap"><svg class="sprint-burndown-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Burndown ${activePlatform === 'All' ? 'global' : activePlatform} du ${sprint.id}"><g class="sprint-burndown-grid">${grid}</g><polyline class="sprint-burndown-ideal" points="${idealPoints}"><title>Trajectoire idéale de ${maximum} à 0 point</title></polyline><polyline class="sprint-burndown-actual" points="${actualPoints}"><title>${scopeLabel}</title></polyline>${points}${labels}</svg><div class="sprint-chart-legend"><span class="actual"><i></i>${scopeLabel}</span><span class="ideal"><i></i>Trajectoire idéale</span><strong class="${values.at(-1) > 0 ? 'warning' : 'stable'}">${values.at(-1)} pts restants</strong></div></div>`;
  }

  function createDashboardSprintCharts(sprint, kpis, platformKpis, previousPlatformKpis, activePlatform) {
    const platforms = activePlatform === 'All' ? ['Web', 'Mobile'] : [activePlatform];
    const platformRows = platforms.map((platformName) => {
      const metrics = platformKpis[platformName];
      const previousMetrics = previousPlatformKpis[platformName] || metrics;
      const rateDelta = metrics.completionRate - previousMetrics.completionRate;
      const tooltip = `${platformName} : ${metrics.deliveredStoryPoints} points livrés sur ${metrics.plannedStoryPoints}. Évolution ${rateDelta >= 0 ? '+' : ''}${rateDelta} points.`;
      return `<div class="sprint-chart-row ${platformName.toLowerCase()} has-chart-tooltip" tabindex="0" data-chart-tooltip="${tooltip}"><div><span>${icon(platformName === 'Web' ? 'web' : 'mobile')} ${platformName}</span><strong>${metrics.completionRate}%</strong></div><progress max="100" value="${metrics.completionRate}">${metrics.completionRate}%</progress><small>${metrics.deliveredStoryPoints} / ${metrics.plannedStoryPoints} points livrés <b class="sprint-chart-delta ${rateDelta < 0 ? 'negative' : 'positive'}">${rateDelta >= 0 ? '+' : ''}${rateDelta} pts</b></small></div>`;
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

    return `<section class="dashboard-sprint-analytics" id="sprint-charts"><div class="dashboard-section-heading"><div><span>Pilotage du sprint</span><h3>Avancement et trajectoire</h3></div><p>${sprint.id} · Périmètre ${scopeLabel}</p></div><div class="sprint-charts-section"><article class="sprint-chart-card"><div class="sprint-chart-heading"><div><span>Story points</span><h4>${activePlatform === 'All' ? 'Avancement Web / Mobile' : `Avancement ${activePlatform}`}</h4></div><div class="platform-chart-legend">${platforms.map((platformName) => `<span class="${platformName.toLowerCase()}"><i></i>${platformName}</span>`).join('')}</div></div><div class="sprint-progress-chart">${platformRows}</div></article><article class="sprint-chart-card"><div class="sprint-chart-heading"><div><span>Workflow</span><h4>Répartition des statuts</h4></div><strong>${scopeLabel}</strong></div><div class="sprint-status-chart"><div class="sprint-donut"><svg viewBox="0 0 42 42" role="img" aria-label="Répartition de ${total} tickets"><circle class="sprint-donut-track" cx="21" cy="21" r="15.9155"></circle>${segments}</svg><div><strong>${total}</strong><span>tickets</span></div></div><div class="sprint-status-legend">${legend}</div></div></article><article class="sprint-chart-card sprint-burndown-card"><div class="sprint-chart-heading"><div><span>${activePlatform === 'All' ? 'Trajectoire globale' : `Projection ${activePlatform}`}</span><h4>Burndown du ${sprint.id}</h4></div><strong>${sprint.burndown?.length || 0} jours suivis</strong></div>${createDashboardBurndown(sprint, kpis, activePlatform)}</article></div></section>`;
  }

  function createAlerts(data, kpis, sprint, isCurrentSprint, activePlatform) {
    const matchesPlatform = (item) => activePlatform === 'All' || item.platform === activePlatform;
    const criticalBug = data.bugs.find((bug) => matchesPlatform(bug) && bug.severity === 'Critical' && bug.status !== 'Closed');
    const team = [...data.developers, ...data.testers];
    const pendingReviews = data.pullRequests.filter((pullRequest) => {
      if (pullRequest.status === 'Merged') return false;
      if (activePlatform === 'All') return true;
      return team.find((member) => member.name === pullRequest.author)?.teamPlatforms.includes(activePlatform);
    }).length;
    const alerts = [];

    if (kpis.ticketsBlocked > 0) {
      alerts.push(['critical', 'blocked', `${kpis.ticketsBlocked} ticket bloqué`, 'Une dépendance externe compromet la progression du sprint.', null, null]);
    }
    if (kpis.openBugs > 0) {
      alerts.push(['warning', 'bug', `${kpis.openBugs} bugs encore ouverts`, isCurrentSprint && criticalBug ? `${criticalBug.id} est classé critique.` : `À la clôture de ${sprint.id}.`, null, null]);
    }
    if (isCurrentSprint && pendingReviews > 0) {
      alerts.push(['info', 'pullRequest', `${pendingReviews} pull requests à revoir`, 'Des validations sont encore attendues.', 'team', 'Voir l’équipe']);
    }
    if (!alerts.length) {
      alerts.push(['success', 'done', 'Aucun risque critique', 'Le sprint ne présente aucun blocage déclaré.', 'sprints', 'Voir le sprint']);
    }

    return alerts.slice(0, 3).map(([tone, iconName, title, detail, page, action]) => `
      <div class="alert-item ${tone}">
        <span class="alert-icon" aria-hidden="true">${icon(iconName)}</span><div><strong>${title}</strong><p>${detail}</p></div>${page ? `<button type="button" data-go="${page}">${action} ${icon('arrowRight')}</button>` : ''}
      </div>`).join('');
  }

  function createActivity(commits) {
    return commits.map((commit) => `
      <div class="activity-item searchable" data-search="${commit.author.toLowerCase()} ${commit.message.toLowerCase()} ${commit.repository.toLowerCase()}">
        <span class="activity-avatar">${commit.initials}</span><div class="activity-copy"><p><strong>${commit.author}</strong> · ${commit.message}</p><span>${commit.repository} · il y a ${commit.minutesAgo} min</span></div><code class="commit-sha">${commit.sha}</code>
      </div>`).join('');
  }

  function createPeople(data) {
    const avatarTones = ['', 'alt', 'blue', 'purple'];
    let people;

    if (dashboardFilters.team === 'qa') {
      people = data.testers.map((tester) => ({
        ...tester,
        primaryMetric: `${tester.testsExecuted} tests`,
        secondaryMetric: `${tester.successRate}% de succès`,
      }));
    } else {
      const developers = dashboardFilters.team === 'development' ? data.developers : data.developers.slice(0, 3);
      people = developers.map((developer) => ({
        ...developer,
        primaryMetric: `${developer.deliveredPoints} pts`,
        secondaryMetric: `${developer.commits} commits`,
      }));
      if (dashboardFilters.team === 'all') {
        const qaLead = data.testers[0];
        people.push({ ...qaLead, primaryMetric: `${qaLead.testsExecuted} tests`, secondaryMetric: `${qaLead.successRate}% de succès` });
      }
    }

    return people.slice(0, 5).map((person, index) => `
      <div class="person-row"><span class="person-avatar ${avatarTones[index % avatarTones.length]}">${person.initials}</span><div class="person-info"><strong>${person.name}</strong><span>${person.role}</span></div><div class="person-load"><strong>${person.primaryMetric}</strong><span>${person.secondaryMetric}</span></div></div>`).join('');
  }

  function getTeamLabel() {
    if (dashboardFilters.team === 'development') return 'Développement';
    if (dashboardFilters.team === 'qa') return 'Testeurs / QA';
    return 'Toute l’équipe';
  }

  function bindDashboardActions() {
    document.querySelectorAll('[data-go]').forEach((button) => {
      button.addEventListener('click', () => {
        window.AppNavigation.navigate(button.dataset.go);
      });
    });

    document.querySelectorAll('[data-dashboard-filter]').forEach((field) => {
      field.addEventListener('change', () => {
        dashboardFilters[field.dataset.dashboardFilter] = field.value;
        renderHome();
      });
    });

    document.querySelectorAll('[data-scroll-target]').forEach((button) => {
      button.addEventListener('click', () => {
        document.getElementById(button.dataset.scrollTarget)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    document.getElementById('reset-dashboard-filters')?.addEventListener('click', () => {
      dashboardFilters.sprintId = 'SPR-24';
      dashboardFilters.team = 'all';
      dashboardFilters.period = '5';
      renderHome();
    });
  }

  function renderHome() {
    const data = window.FakeDataService.getDashboardData();
    const { sprint, selectedSprints, selectedEpic, kpis, platformKpis, previousPlatformKpis, activePlatform, isCurrentSprint, isMultiSprint } = getDashboardContext(data);
    const velocityHistory = getVelocityHistory(data, sprint);
    const velocityDelta = kpis.velocity - sprint.previousVelocity;
    const sprintState = isMultiSprint
      ? `<strong>${selectedSprints.length}</strong><span>sprints retenus</span>`
      : isCurrentSprint ? `<strong>${sprint.daysRemaining}</strong><span>jours restants</span>` : `<strong>${icon('done')}</strong><span>Sprint terminé</span>`;

    document.getElementById('page-content').innerHTML = `
      <section class="dashboard page-enter">
        <div class="dashboard-intro">
          <div><span class="dashboard-kicker">${selectedEpic.key} · ${selectedSprints.length} sprint${selectedSprints.length > 1 ? 's' : ''}</span><h2>Bonjour Alex, gardons le sprint <span>sur la bonne trajectoire.</span></h2><p>Une lecture claire des indicateurs essentiels pour prioriser les prochaines décisions.</p></div>
          <div class="sync-status"><span class="live-dot"></span><span id="sync-label">Actualisé aujourd’hui à ${formatTime(synchronizedAt)}</span></div>
        </div>
        <article class="sprint-overview-card">
          <div class="sprint-overview-copy">
            <div class="sprint-id"><span>${isMultiSprint ? 'Epic consolidé' : isCurrentSprint ? 'Sprint actif' : 'Sprint historique'}</span>${sprint.id}</div>
            <h3>${sprint.name}</h3><p>${sprint.goal}</p>
            <button class="sprint-link" type="button" data-scroll-target="sprint-charts">Voir les graphiques du sprint <span>${icon('arrowRight')}</span></button>
          </div>
          <div class="sprint-overview-progress">
            <div class="sprint-progress-head"><span>Progression · ${activePlatform === 'All' ? 'Global' : activePlatform}</span><strong>${kpis.completionRate} %</strong></div>
            <progress max="100" value="${kpis.completionRate}">${kpis.completionRate}%</progress>
            <div class="sprint-progress-meta"><span>${formatShortDate(sprint.startDate)}</span><span>${kpis.deliveredStoryPoints} / ${kpis.plannedStoryPoints} points livrés</span><span>${formatShortDate(sprint.endDate)}</span></div>
          </div>
          <div class="sprint-overview-stat">${sprintState}<small>${kpis.remainingStoryPoints} points restants</small></div>
        </article>
        <div class="dashboard-section-heading"><div><span>Indicateurs clés</span><h3>Performance du sprint</h3></div><p>Les métriques indispensables, sans surcharge visuelle.</p></div>
        <div class="kpi-grid">${createKpiCards(kpis, sprint, isCurrentSprint, selectedSprints.length)}</div>
        ${createDashboardSprintCharts(sprint, kpis, platformKpis, previousPlatformKpis, activePlatform)}
        <div class="dashboard-bento dashboard-bento-simple">
          <article class="panel bento-alerts"><div class="panel-heading"><div><span class="panel-eyebrow">Alertes & insights</span><h3>Décisions prioritaires</h3><p>Les signaux qui nécessitent votre attention aujourd’hui</p></div><span class="alert-count">${kpis.ticketsBlocked + kpis.openBugs}</span></div><div class="alerts-list">${createAlerts(data, kpis, sprint, isCurrentSprint, activePlatform)}</div></article>
        </div>
      </section>`;

    bindDashboardActions();
    applySearch();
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
    button.disabled = true;
    button.classList.add('is-loading');
    label.textContent = 'Actualisation…';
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
    const closeSprintPopover = () => {
      sprintPopover.hidden = true;
      sprintToggle.setAttribute('aria-expanded', 'false');
    };
    sprintToggle.addEventListener('click', () => {
      const willOpen = sprintPopover.hidden;
      sprintPopover.hidden = !willOpen;
      sprintToggle.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.global-sprints-filter')) closeSprintPopover();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !sprintPopover.hidden) {
        closeSprintPopover();
        sprintToggle.focus();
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
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const search = document.getElementById('dashboard-search');
        if (!search.closest('.search-box').hidden) search.focus();
      }
    });
  }

  window.DashboardRenderer = Object.freeze({ renderHome });

  document.addEventListener('DOMContentLoaded', () => {
    window.AppNavigation.initialize();
    bindEvents();
    initializeGlobalContext();
    loadAppInfo();
    renderHome();
  });
}());
