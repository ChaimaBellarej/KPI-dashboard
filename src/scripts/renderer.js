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

  function getDashboardContext(data) {
    const globalContext = window.AppStateService.getContext();
    const sprintIndex = data.sprints.findIndex((sprint) => sprint.id === globalContext.sprintId);
    const selectedSprint = data.sprints[sprintIndex] || data.sprints[0];
    const previousSprint = data.sprints[sprintIndex + 1] || selectedSprint;
    const isCurrentSprint = selectedSprint.id === data.currentSprint.id;
    let kpis;
    let platformKpis;

    if (isCurrentSprint) {
      platformKpis = window.SprintKpiService.calculateByPlatform(data.currentSprint, data.tickets, data.bugs);
      kpis = platformKpis[globalContext.platform] || platformKpis.All;
    } else {
      kpis = createHistoricalKpis(null, 'All', selectedSprint);
      platformKpis = Object.freeze({
        All: kpis,
        Web: createHistoricalKpis(selectedSprint.platforms?.Web, 'Web'),
        Mobile: createHistoricalKpis(selectedSprint.platforms?.Mobile, 'Mobile'),
      });
      kpis = platformKpis[globalContext.platform] || platformKpis.All;
    }

    return {
      sprint: {
        ...selectedSprint,
        previousVelocity: previousSprint.deliveredPoints,
        daysRemaining: isCurrentSprint ? data.currentSprint.daysRemaining : 0,
      },
      kpis,
      platformKpis,
      activePlatform: globalContext.platform,
      isCurrentSprint,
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

  function createKpiCards(kpis, sprint, isCurrentSprint) {
    const velocityDelta = kpis.velocity - sprint.previousVelocity;
    const velocityTone = velocityDelta < 0 ? 'bad' : '';
    const cards = [
      ['velocity', 'green', 'Vélocité', kpis.velocity, 'pts', formatSigned(velocityDelta, ' pts'), velocityTone, 'par rapport au sprint précédent', 'featured'],
      ['percentage', 'blue', 'Taux de complétion', kpis.completionRate, '%', `${kpis.deliveredStoryPoints}/${kpis.plannedStoryPoints}`, '', 'points livrés sur le périmètre', ''],
      ['storyPoints', 'green', 'Story points livrés', kpis.deliveredStoryPoints, 'pts', formatSigned(velocityDelta), velocityTone, 'points terminés sur ce sprint', ''],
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

  function createPlatformComparison(platformKpis, activePlatform) {
    const cards = [
      ['Web', 'Web', 'web', 'Portail et services web'],
      ['Mobile', 'Mobile', 'mobile', 'Application mobile'],
    ].filter(([key]) => activePlatform === 'All' || key === activePlatform);

    const content = cards.map(([key, label, iconName, caption]) => {
      const metrics = platformKpis[key];
      return `
        <article class="platform-kpi-card ${key.toLowerCase()}">
          <div class="platform-card-head"><span class="platform-icon">${icon(iconName)}</span><div><span>${caption}</span><h4>${label}</h4></div><strong>${metrics.completionRate}%</strong></div>
          <progress max="100" value="${metrics.completionRate}">${metrics.completionRate}%</progress>
          <div class="platform-points"><span><small>Planifiés</small><strong>${metrics.plannedStoryPoints}</strong></span><span><small>Livrés</small><strong>${metrics.deliveredStoryPoints}</strong></span><span><small>Restants</small><strong>${metrics.remainingStoryPoints}</strong></span></div>
          <div class="platform-statuses"><span>${metrics.ticketsDone} Done</span><span>${metrics.ticketsTesting} Testing</span><span class="${metrics.ticketsBlocked ? 'is-alert' : ''}">${metrics.ticketsBlocked} bloqué${metrics.ticketsBlocked > 1 ? 's' : ''}</span><span class="${metrics.openBugs ? 'is-alert' : ''}">${metrics.openBugs} bugs</span></div>
        </article>`;
    }).join('');

    return `
      <section class="platform-comparison-section">
        <div class="dashboard-section-heading"><div><span>Suivi multi-plateforme</span><h3>${activePlatform === 'All' ? 'Résumé Web et Mobile' : `Résumé ${activePlatform}`}</h3></div><p>${activePlatform === 'All' ? 'Deux vues synthétiques pour repérer rapidement les écarts.' : 'Les indicateurs reflètent le périmètre global sélectionné.'}</p></div>
        <div class="platform-kpi-grid">${content}</div>
      </section>`;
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

    document.getElementById('reset-dashboard-filters')?.addEventListener('click', () => {
      dashboardFilters.sprintId = 'SPR-24';
      dashboardFilters.team = 'all';
      dashboardFilters.period = '5';
      renderHome();
    });
  }

  function renderHome() {
    const data = window.FakeDataService.getDashboardData();
    const { sprint, kpis, platformKpis, activePlatform, isCurrentSprint } = getDashboardContext(data);
    const velocityHistory = getVelocityHistory(data, sprint);
    const velocityDelta = kpis.velocity - sprint.previousVelocity;
    const sprintState = isCurrentSprint ? `<strong>${sprint.daysRemaining}</strong><span>jours restants</span>` : `<strong>${icon('done')}</strong><span>Sprint terminé</span>`;

    document.getElementById('page-content').innerHTML = `
      <section class="dashboard page-enter">
        <div class="dashboard-intro">
          <div><span class="dashboard-kicker">Vue d’ensemble</span><h2>Bonjour Alex, gardons le sprint <span>sur la bonne trajectoire.</span></h2><p>Une lecture claire des indicateurs essentiels pour prioriser les prochaines décisions.</p></div>
          <div class="sync-status"><span class="live-dot"></span><span id="sync-label">Actualisé aujourd’hui à ${formatTime(synchronizedAt)}</span></div>
        </div>
        <article class="sprint-overview-card">
          <div class="sprint-overview-copy">
            <div class="sprint-id"><span>${isCurrentSprint ? 'Sprint actif' : 'Sprint historique'}</span>${sprint.id}</div>
            <h3>${sprint.name}</h3><p>${sprint.goal}</p>
            <button class="sprint-link" type="button" data-go="sprints">Voir le détail du sprint <span>${icon('arrowRight')}</span></button>
          </div>
          <div class="sprint-overview-progress">
            <div class="sprint-progress-head"><span>Progression · ${activePlatform === 'All' ? 'Global' : activePlatform}</span><strong>${kpis.completionRate} %</strong></div>
            <progress max="100" value="${kpis.completionRate}">${kpis.completionRate}%</progress>
            <div class="sprint-progress-meta"><span>${formatShortDate(sprint.startDate)}</span><span>${kpis.deliveredStoryPoints} / ${kpis.plannedStoryPoints} points livrés</span><span>${formatShortDate(sprint.endDate)}</span></div>
          </div>
          <div class="sprint-overview-stat">${sprintState}<small>${kpis.remainingStoryPoints} points restants</small></div>
        </article>
        <div class="dashboard-section-heading"><div><span>Indicateurs clés</span><h3>Performance du sprint</h3></div><p>Les métriques indispensables, sans surcharge visuelle.</p></div>
        <div class="kpi-grid">${createKpiCards(kpis, sprint, isCurrentSprint)}</div>
        ${createPlatformComparison(platformKpis, activePlatform)}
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
    const sprintSelect = document.getElementById('global-sprint-select');
    if (sprintSelect) sprintSelect.value = context.sprintId;
    document.querySelectorAll('[data-global-platform]').forEach((button) => {
      const active = button.dataset.globalPlatform === context.platform;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function initializeGlobalContext() {
    const sprints = window.FakeDataService.getSprints();
    const currentSprint = window.FakeDataService.getCurrentSprint();
    const sprintSelect = document.getElementById('global-sprint-select');
    sprintSelect.innerHTML = sprints.map((sprint) => `<option value="${sprint.id}">${sprint.id} · ${sprint.status}</option>`).join('');
    const storedContext = window.AppStateService.getContext();
    if (!sprints.some((sprint) => sprint.id === storedContext.sprintId)) {
      window.AppStateService.setContext({ sprintId: currentSprint.id });
    }
    updateGlobalContextControls();
    sprintSelect.addEventListener('change', () => window.AppStateService.setContext({ sprintId: sprintSelect.value }));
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
