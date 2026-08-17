(function createWorkforceView() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let searchTimer = null;
  const states = {
    developers: { query: '', platform: 'all', role: 'all', load: 'all', sort: 'contribution', selectedId: null },
    testers: { query: '', platform: 'all', role: 'all', load: 'all', sort: 'contribution', selectedId: null },
  };

  function sum(items, getter) {
    return items.reduce((total, item) => total + Number(getter(item) || 0), 0);
  }

  function average(items, getter) {
    return items.length ? Math.round(sum(items, getter) / items.length) : 0;
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
  }

  function getLoad(utilization) {
    if (utilization > 100) return { key: 'overloaded', label: 'Surcharge' };
    if (utilization >= 90) return { key: 'high', label: 'Élevée' };
    if (utilization >= 60) return { key: 'balanced', label: 'Équilibrée' };
    return { key: 'available', label: 'Disponible' };
  }

  function getRoleGroup(type, role) {
    if (type === 'developers') {
      if (role.includes('Frontend')) return 'frontend';
      if (role.includes('Backend')) return 'backend';
      if (role.includes('Full Stack')) return 'fullstack';
      return 'devops';
    }
    if (role.includes('Lead')) return 'lead';
    if (role.includes('Automation')) return 'automation';
    return 'functional';
  }

  function buildMembers(type, data) {
    if (type === 'developers') {
      return data.developers.map((member) => {
        const utilization = Math.round((member.assignedPoints / Math.max(member.capacityPoints, 1)) * 100);
        const blockedTickets = data.tickets.filter((ticket) => ticket.assignee === member.name && ticket.status === 'Blocked').length;
        const doneTickets = data.tickets.filter((ticket) => ticket.assignee === member.name && ticket.status === 'Done');
        const webDoneTickets = doneTickets.filter((ticket) => ticket.platform === 'Web');
        const mobileDoneTickets = doneTickets.filter((ticket) => ticket.platform === 'Mobile');
        const webDeliveredPoints = sum(webDoneTickets, (ticket) => ticket.points);
        const mobileDeliveredPoints = sum(mobileDoneTickets, (ticket) => ticket.points);
        return {
          ...member,
          memberId: `dev-${member.id}`,
          utilization,
          load: getLoad(utilization),
          roleGroup: getRoleGroup(type, member.role),
          webDoneCount: webDoneTickets.length,
          mobileDoneCount: mobileDoneTickets.length,
          webDeliveredPoints,
          mobileDeliveredPoints,
          totalDeliveredPoints: webDeliveredPoints + mobileDeliveredPoints,
          primaryValue: webDeliveredPoints + mobileDeliveredPoints,
          primaryLabel: 'points livrés',
          activityValue: member.commits,
          activityLabel: 'commits',
          secondaryValue: member.pullRequests,
          secondaryLabel: 'pull requests',
          qualityValue: member.codeQuality,
          qualityLabel: 'qualité du code',
          capacity: member.capacityPoints,
          assigned: member.assignedPoints,
          unit: 'points',
          blockedTickets,
        };
      });
    }

    return data.testers.map((member) => {
      const utilization = Math.round((member.plannedTests / Math.max(member.capacityTests, 1)) * 100);
      const web = member.platformStats.Web;
      const mobile = member.platformStats.Mobile;
      return {
        ...member,
        memberId: `qa-${member.id}`,
        utilization,
        load: getLoad(utilization),
        roleGroup: getRoleGroup(type, member.role),
        primaryValue: member.testsExecuted,
        primaryLabel: 'tests exécutés',
        activityValue: member.bugsFound,
        activityLabel: 'bugs détectés',
        secondaryValue: member.scenariosAutomated,
        secondaryLabel: 'scénarios automatisés',
        qualityValue: member.successRate,
        qualityLabel: 'taux de réussite',
        capacity: member.capacityTests,
        assigned: member.plannedTests,
        unit: 'tests',
        blockedTickets: 0,
        web,
        mobile,
        totalTicketsTested: web.ticketsTested + mobile.ticketsTested,
        totalBugsFixed: web.bugsFixed + mobile.bugsFixed,
        webRejectionRate: web.ticketsTested ? Math.round((web.rejected / web.ticketsTested) * 100) : 0,
        mobileRejectionRate: mobile.ticketsTested ? Math.round((mobile.rejected / mobile.ticketsTested) * 100) : 0,
      };
    });
  }

  function getFilteredMembers(type, members) {
    const state = states[type];
    const query = state.query.trim().toLowerCase();
    const filtered = members.filter((member) => {
      const searchable = `${member.name} ${member.role} ${member.skills.join(' ')} ${member.focus}`.toLowerCase();
      return (!query || searchable.includes(query))
        && (state.platform === 'all' || member.teamPlatforms.includes(state.platform))
        && (state.role === 'all' || member.roleGroup === state.role)
        && (state.load === 'all' || member.load.key === state.load);
    });
    const scopedMembers = filtered.map((member) => {
      if (state.platform === 'all') return member;
      if (type === 'developers') {
        const key = state.platform === 'Web' ? 'webDeliveredPoints' : 'mobileDeliveredPoints';
        return { ...member, primaryValue: member[key], primaryLabel: `points ${state.platform} livrés` };
      }
      const key = state.platform.toLowerCase();
      return { ...member, primaryValue: member[key].ticketsTested, primaryLabel: `tickets ${state.platform} testés` };
    });
    return scopedMembers.sort((first, second) => {
      if (state.sort === 'name') return first.name.localeCompare(second.name, 'fr');
      if (state.sort === 'load') return second.utilization - first.utilization;
      if (state.sort === 'quality') return second.qualityValue - first.qualityValue;
      return second.primaryValue - first.primaryValue;
    });
  }

  function getConfig(type) {
    if (type === 'developers') {
      return {
        kicker: 'Engineering performance',
        title: 'Développeurs',
        description: 'Suivez la contribution, la charge et la qualité technique de l’équipe de développement.',
        statusLabel: 'Équipe développement',
        searchPlaceholder: 'Rechercher un développeur, un rôle, une compétence…',
        roleOptions: [['frontend', 'Frontend'], ['backend', 'Backend'], ['fullstack', 'Full Stack'], ['devops', 'DevOps']],
        contributionTitle: 'Contribution au sprint',
        contributionDescription: 'Story points livrés par développeur',
        skillsTitle: 'Compétences techniques',
        skillsDescription: 'Répartition des expertises déclarées',
        tableTitle: 'Performance individuelle',
      };
    }
    return {
      kicker: 'Qualité produit',
      title: 'Testeurs / QA',
      description: 'Analysez l’exécution des tests, la couverture et la détection des anomalies du sprint.',
      statusLabel: 'Qualité du sprint',
      searchPlaceholder: 'Rechercher un testeur, un rôle, une compétence…',
      roleOptions: [['lead', 'QA Lead'], ['automation', 'QA Automation'], ['functional', 'Test fonctionnel']],
      contributionTitle: 'Exécution de la campagne',
      contributionDescription: 'Tests exécutés par membre QA',
      skillsTitle: 'Expertises qualité',
      skillsDescription: 'Compétences mobilisées pendant le sprint',
      tableTitle: 'Performance QA individuelle',
    };
  }

  function createKpis(type, members, platform) {
    const overloaded = members.filter((member) => member.utilization > 100).length;
    const platformLabel = platform === 'all' ? 'Global' : platform;
    if (type === 'developers') {
      const pointsGetter = platform === 'Web'
        ? (member) => member.webDeliveredPoints
        : platform === 'Mobile'
          ? (member) => member.mobileDeliveredPoints
          : (member) => member.totalDeliveredPoints;
      const ticketsGetter = platform === 'Web'
        ? (member) => member.webDoneCount
        : platform === 'Mobile'
          ? (member) => member.mobileDoneCount
          : (member) => member.webDoneCount + member.mobileDoneCount;
      const cards = [
        ['users', 'green', `Équipe ${platformLabel}`, members.length, 'développeurs dans le périmètre'],
        ['storyPoints', 'green', `Points livrés · ${platformLabel}`, sum(members, pointsGetter), 'calculés depuis les tickets Done'],
        ['done', 'blue', `Tickets Done · ${platformLabel}`, sum(members, ticketsGetter), 'éléments terminés'],
        ['commits', 'blue', 'Commits', sum(members, (member) => member.commits), 'activité du sprint'],
        ['pullRequest', 'purple', 'Pull requests', sum(members, (member) => member.pullRequests), 'activité des membres filtrés'],
        ['alert', overloaded ? 'orange' : 'green', 'Alertes de charge', overloaded, overloaded ? 'rééquilibrage conseillé' : 'charge maîtrisée'],
      ];
      return createKpiMarkup(cards);
    }
    const qaPlatformStats = (member) => platform === 'Web'
      ? member.web
      : platform === 'Mobile'
        ? member.mobile
        : {
          ticketsTested: member.web.ticketsTested + member.mobile.ticketsTested,
          bugsDetected: member.web.bugsDetected + member.mobile.bugsDetected,
          bugsFixed: member.web.bugsFixed + member.mobile.bugsFixed,
          rejected: member.web.rejected + member.mobile.rejected,
        };
    const testedCount = sum(members, (member) => qaPlatformStats(member).ticketsTested);
    const rejectedCount = sum(members, (member) => qaPlatformStats(member).rejected);
    const cards = [
      ['qa', 'blue', `Équipe QA · ${platformLabel}`, members.length, 'testeurs dans le périmètre'],
      ['tests', 'green', `Tickets testés · ${platformLabel}`, testedCount, 'campagne sélectionnée'],
      ['bug', 'red', 'Bugs détectés', sum(members, (member) => qaPlatformStats(member).bugsDetected), 'sur le périmètre actif'],
      ['done', 'green', 'Bugs corrigés', sum(members, (member) => qaPlatformStats(member).bugsFixed), 'validés par la QA'],
      ['percentage', 'purple', 'Taux de rejet', `${testedCount ? Math.round((rejectedCount / testedCount) * 100) : 0}%`, `${rejectedCount} tickets rejetés`],
      ['quality', 'green', 'Taux de réussite', `${average(members, (member) => member.successRate)}%`, 'moyenne de la campagne'],
    ];
    return createKpiMarkup(cards);
  }

  function createKpiMarkup(cards) {
    return cards.map(([iconName, tone, label, value, detail]) => `<article class="workforce-kpi-card"><span class="workforce-kpi-icon ${tone}">${icon(iconName)}</span><span>${label}</span><strong>${value}</strong><p>${detail}</p></article>`).join('');
  }

  function createContributionChart(members) {
    if (!members.length) return '<p class="workforce-empty-state">Aucun membre ne correspond aux filtres.</p>';
    const maximum = Math.max(...members.map((member) => member.primaryValue), 1);
    return `<div class="workforce-contribution-chart">${members.map((member, index) => `<div class="workforce-contribution-row"><span class="workforce-chart-avatar tone-${index % 4}">${member.initials}</span><div><div><strong>${member.name}</strong><span>${member.primaryValue} ${member.primaryLabel}</span></div><progress max="${maximum}" value="${member.primaryValue}">${member.primaryValue}</progress></div><b>${Math.round((member.primaryValue / maximum) * 100)}%</b></div>`).join('')}</div>`;
  }

  function createSkills(members) {
    if (!members.length) return '<p class="workforce-empty-state">Aucune compétence dans cette sélection.</p>';
    const counts = new Map();
    members.forEach((member) => member.skills.forEach((skill) => counts.set(skill, (counts.get(skill) || 0) + 1)));
    const maximum = Math.max(...counts.values(), 1);
    return `<div class="workforce-skills-list">${[...counts.entries()].sort((first, second) => second[1] - first[1]).map(([skill, count]) => `<div><span>${skill}</span><progress max="${maximum}" value="${count}">${count}</progress><strong>${count}</strong></div>`).join('')}</div>`;
  }

  function createAlerts(type, members) {
    if (!members.length) {
      return '<div class="workforce-empty-state">Aucune alerte pour cette sélection.</div>';
    }
    const alerts = [];
    members.filter((member) => member.utilization > 100).forEach((member) => alerts.push(['critical', 'alert', `${member.name} est en surcharge`, `${member.assigned} ${member.unit} assignés pour une capacité de ${member.capacity}.`, member.memberId]));
    members.filter((member) => member.blockedTickets > 0).forEach((member) => alerts.push(['warning', 'lock', `${member.name} possède un blocage`, 'Le ticket bloqué doit être escaladé avant une nouvelle affectation.', member.memberId]));
    if (type === 'developers') {
      const pendingReview = members.slice().sort((first, second) => second.pullRequests - first.pullRequests)[0];
      alerts.push(['info', 'pullRequest', `${pendingReview.pullRequests} PR pour ${pendingReview.name}`, 'Vérifier la disponibilité des reviewers sur le flux actif.', pendingReview.memberId]);
    } else {
      const lowestCoverage = members.slice().sort((first, second) => first.coverage - second.coverage)[0];
      alerts.push(['warning', 'coverage', `Couverture à ${lowestCoverage.coverage}%`, `${lowestCoverage.name} porte le périmètre de couverture le plus faible.`, lowestCoverage.memberId]);
    }
    if (alerts.length < 3) {
      const available = members.find((member) => member.utilization < 70);
      if (available) alerts.push(['success', 'done', `${available.name} dispose de capacité`, 'Cette disponibilité peut absorber une priorité du sprint.', available.memberId]);
    }
    return alerts.slice(0, 4).map(([tone, iconName, title, detail, memberId]) => `<button type="button" class="workforce-alert ${tone}" data-workforce-member="${memberId}"><span>${icon(iconName)}</span><div><strong>${title}</strong><p>${detail}</p></div><i>${icon('arrowRight')}</i></button>`).join('');
  }

  function createTable(type, members) {
    const header = type === 'developers'
      ? '<th>Membre</th><th>Rôle</th><th>Charge</th><th>Done Web</th><th>Done Mobile</th><th>Points Web</th><th>Points Mobile</th><th>Total livré</th>'
      : '<th>Membre</th><th>Rôle</th><th>Charge</th><th>Testés Web</th><th>Testés Mobile</th><th>Bugs Web</th><th>Bugs Mobile</th><th>Rejet Web</th><th>Rejet Mobile</th>';
    const rows = members.map((member) => {
      const cells = type === 'developers'
        ? `<td>${member.webDoneCount}</td><td>${member.mobileDoneCount}</td><td>${member.webDeliveredPoints} pts</td><td>${member.mobileDeliveredPoints} pts</td><td><span class="workforce-score good">${member.totalDeliveredPoints} pts</span></td>`
        : `<td>${member.web.ticketsTested}</td><td>${member.mobile.ticketsTested}</td><td>${member.web.bugsDetected}</td><td>${member.mobile.bugsDetected}</td><td><span class="workforce-score ${member.webRejectionRate > 20 ? 'warning' : 'good'}">${member.webRejectionRate}%</span></td><td><span class="workforce-score ${member.mobileRejectionRate > 20 ? 'warning' : 'good'}">${member.mobileRejectionRate}%</span></td>`;
      return `<tr class="workforce-table-row" tabindex="0" data-workforce-member="${member.memberId}"><td><div class="workforce-table-person"><span>${member.initials}</span><div><strong>${member.name}</strong><small class="workforce-member-platforms">${member.teamPlatforms.map((platformName) => `<i class="${platformName.toLowerCase()}">${platformName}</i>`).join('')}</small></div></div></td><td><span class="workforce-role-badge">${member.role}</span></td><td><span class="workforce-load-badge ${member.load.key}">${member.utilization}%</span></td>${cells}</tr>`;
    }).join('');
    const columnCount = type === 'developers' ? 8 : 9;
    return `<div class="table-wrap"><table class="workforce-table"><thead><tr>${header}</tr></thead><tbody>${rows || `<tr><td colspan="${columnCount}" class="workforce-empty">Aucun membre ne correspond aux filtres.</td></tr>`}</tbody></table></div>`;
  }

  function createDrawer(type, member) {
    if (!member) return '';
    const typeLabel = type === 'developers' ? 'Développeur' : 'Testeur / QA';
    const metrics = type === 'developers'
      ? [['Tickets Done Web', member.webDoneCount], ['Tickets Done Mobile', member.mobileDoneCount], ['Points Web', `${member.webDeliveredPoints} pts`], ['Points Mobile', `${member.mobileDeliveredPoints} pts`], ['Total livré', `${member.totalDeliveredPoints} pts`], ['Qualité du code', `${member.codeQuality}%`]]
      : [['Tickets testés Web', member.web.ticketsTested], ['Tickets testés Mobile', member.mobile.ticketsTested], ['Bugs Web détectés / corrigés', `${member.web.bugsDetected} / ${member.web.bugsFixed}`], ['Bugs Mobile détectés / corrigés', `${member.mobile.bugsDetected} / ${member.mobile.bugsFixed}`], ['Taux de rejet Web', `${member.webRejectionRate}%`], ['Taux de rejet Mobile', `${member.mobileRejectionRate}%`]];
    return `<div class="ticket-drawer-backdrop" id="workforce-drawer-backdrop"><aside class="ticket-drawer workforce-drawer" role="dialog" aria-modal="true" aria-labelledby="workforce-drawer-title"><div class="ticket-drawer-header"><div><span class="workforce-role-badge">${typeLabel}</span><strong>Performance individuelle</strong></div><button type="button" id="close-workforce-drawer" aria-label="Fermer la fiche">${icon('close')}</button></div><div class="ticket-drawer-content"><div class="workforce-drawer-person"><span>${member.initials}</span><div><h2 id="workforce-drawer-title">${member.name}</h2><p>${member.role}</p></div></div><div class="workforce-drawer-focus"><span>Priorité actuelle</span><strong>${member.focus}</strong></div><div class="workforce-drawer-load"><div><span>Charge du sprint</span><strong class="${member.load.key}">${member.utilization}% · ${member.load.label}</strong></div><progress class="${member.load.key}" max="120" value="${Math.min(member.utilization, 120)}">${member.utilization}%</progress><small>${member.assigned} ${member.unit} assignés sur une capacité de ${member.capacity}</small></div><div class="workforce-detail-grid">${metrics.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div><div class="workforce-drawer-section"><span>Compétences</span><div class="workforce-skill-tags">${member.skills.map((skill) => `<i>${skill}</i>`).join('')}</div></div><div class="workforce-drawer-section"><span>Disponibilité</span><p>${member.availabilityPercent}% · membre de l’équipe depuis ${formatDate(member.joinedAt)}</p></div><div class="ticket-drawer-note"><span>${icon('info')}</span><p>Indicateurs calculés depuis les données fictives du sprint actuel.</p></div></div></aside></div>`;
  }

  function hydrateWorkforceIcons() {
    document.querySelector('.workforce-data-state')?.remove();
    document.querySelector('.workforce-disclaimer')?.remove();
    document.querySelector('.workforce-drawer .ticket-drawer-note')?.remove();
    const platformIcons = { all: 'globe', Web: 'web', Mobile: 'mobile' };
    document.querySelectorAll('[data-workforce-platform]').forEach((button) => {
      const holder = button.querySelector('span');
      if (holder) holder.innerHTML = icon(platformIcons[button.dataset.workforcePlatform]);
    });
    const searchHolder = document.querySelector('.workforce-filter-bar .ticket-search-field > span');
    if (searchHolder) searchHolder.innerHTML = icon('search');
    const resetButton = document.getElementById('reset-workforce-filters');
    if (resetButton?.firstChild?.nodeType === Node.TEXT_NODE) resetButton.firstChild.textContent = '';
    if (resetButton && !resetButton.querySelector(':scope > .app-icon')) resetButton.insertAdjacentHTML('afterbegin', icon('reset'));
  }

  function bindEvents(type) {
    const state = states[type];
    const search = document.getElementById('workforce-search');
    search?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.query = search.value; render(type, true); }, 150);
    });
    document.querySelectorAll('[data-workforce-filter]').forEach((field) => {
      field.addEventListener('change', () => { state[field.dataset.workforceFilter] = field.value; render(type); });
    });
    document.getElementById('reset-workforce-filters')?.addEventListener('click', () => {
      state.query = ''; state.platform = 'all'; state.role = 'all'; state.load = 'all'; state.sort = 'contribution'; render(type);
    });
    document.querySelectorAll('[data-workforce-platform]').forEach((button) => {
      button.addEventListener('click', () => {
        state.platform = button.dataset.workforcePlatform;
        state.selectedId = null;
        render(type);
      });
    });
    document.querySelectorAll('[data-workforce-member]').forEach((element) => {
      const open = () => { state.selectedId = element.dataset.workforceMember; render(type); };
      element.addEventListener('click', open);
      if (element.matches('tr')) element.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
    });
    document.getElementById('close-workforce-drawer')?.addEventListener('click', () => { state.selectedId = null; render(type); });
    document.getElementById('workforce-drawer-backdrop')?.addEventListener('click', (event) => { if (event.target === event.currentTarget) { state.selectedId = null; render(type); } });
  }

  function render(type = 'developers', focusSearch = false) {
    const data = window.FakeDataService.getDashboardData();
    const state = states[type];
    const config = getConfig(type);
    const members = buildMembers(type, data);
    const visibleMembers = getFilteredMembers(type, members);
    const selectedMember = members.find((member) => member.memberId === state.selectedId);
    const activeFilters = Number(state.platform !== 'all') + Number(state.role !== 'all') + Number(state.load !== 'all') + Number(Boolean(state.query));
    const roleOptions = config.roleOptions.map(([value, label]) => `<option value="${value}" ${state.role === value ? 'selected' : ''}>${label}</option>`).join('');

    const platformLabel = state.platform === 'all' ? 'Toutes les équipes' : `Équipe ${state.platform}`;
    document.getElementById('page-content').innerHTML = `<section class="module-page workforce-page page-enter" data-workforce-type="${type}"><header class="workforce-page-header"><div><span class="module-kicker">${config.kicker}</span><h2>${config.title}</h2><p>${config.description}</p></div><span class="workforce-data-state"><i></i>${config.statusLabel}</span></header><div class="workforce-platform-toolbar"><div><span>Filtrer par type d’équipe</span><strong>${platformLabel}</strong><small>Les KPI, graphiques et membres s’adaptent au choix.</small></div><div class="platform-segmented-control workforce" role="group" aria-label="Filtrer l’équipe par plateforme"><button type="button" data-workforce-platform="all" class="${state.platform === 'all' ? 'active' : ''}"><span>◎</span>Global</button><button type="button" data-workforce-platform="Web" class="${state.platform === 'Web' ? 'active' : ''}"><span>▣</span>Web</button><button type="button" data-workforce-platform="Mobile" class="${state.platform === 'Mobile' ? 'active' : ''}"><span>▯</span>Mobile</button></div></div><div class="workforce-kpi-grid">${createKpis(type, visibleMembers, state.platform)}</div><div class="workforce-filter-bar"><label class="ticket-search-field"><span>⌕</span><input id="workforce-search" type="search" placeholder="${config.searchPlaceholder}" autocomplete="off"></label><select data-workforce-filter="role" aria-label="Filtrer par rôle"><option value="all">Tous les rôles</option>${roleOptions}</select><select data-workforce-filter="load" aria-label="Filtrer par charge"><option value="all">Toutes les charges</option><option value="overloaded" ${state.load === 'overloaded' ? 'selected' : ''}>Surcharge</option><option value="high" ${state.load === 'high' ? 'selected' : ''}>Charge élevée</option><option value="balanced" ${state.load === 'balanced' ? 'selected' : ''}>Équilibrée</option><option value="available" ${state.load === 'available' ? 'selected' : ''}>Disponible</option></select><select data-workforce-filter="sort" aria-label="Trier les membres"><option value="contribution" ${state.sort === 'contribution' ? 'selected' : ''}>Contribution</option><option value="load" ${state.sort === 'load' ? 'selected' : ''}>Charge</option><option value="quality" ${state.sort === 'quality' ? 'selected' : ''}>Qualité</option><option value="name" ${state.sort === 'name' ? 'selected' : ''}>Nom</option></select><button type="button" id="reset-workforce-filters" class="ticket-filter-reset">↺<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button></div><div class="workforce-insights-grid"><article class="workforce-panel"><div class="workforce-panel-heading"><div><span>Contribution · ${platformLabel}</span><h3>${config.contributionTitle}</h3><p>${config.contributionDescription}</p></div><span class="workforce-panel-chip">${visibleMembers.length} membre${visibleMembers.length > 1 ? 's' : ''}</span></div>${createContributionChart(visibleMembers)}</article><article class="workforce-panel"><div class="workforce-panel-heading"><div><span>Couverture</span><h3>${config.skillsTitle}</h3><p>${config.skillsDescription}</p></div></div>${createSkills(visibleMembers)}</article></div><div class="workforce-main-grid"><article class="workforce-panel workforce-table-panel"><div class="workforce-panel-heading"><div><span>Vue détaillée · ${platformLabel}</span><h3>${config.tableTitle}</h3><p>Cliquez sur une ligne pour ouvrir la fiche individuelle</p></div></div>${createTable(type, visibleMembers)}</article><article class="workforce-panel"><div class="workforce-panel-heading"><div><span>Points d’attention</span><h3>Alertes & recommandations</h3><p>Signaux nécessitant une décision</p></div><span class="alert-count">${visibleMembers.filter((member) => member.utilization > 100 || member.blockedTickets).length}</span></div><div class="workforce-alert-list">${createAlerts(type, visibleMembers)}</div></article></div><p class="workforce-disclaimer"><span>ⓘ</span> Les indicateurs de cette page sont simulés localement. Aucun appel Jira ou GitHub n’est effectué.</p></section>${createDrawer(type, selectedMember)}`;
    hydrateWorkforceIcons();

    const input = document.getElementById('workforce-search');
    if (input) { input.value = state.query; if (focusSearch) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } }
    bindEvents(type);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const activeType = document.querySelector('.workforce-page')?.dataset.workforceType;
    if (activeType && states[activeType]?.selectedId) { states[activeType].selectedId = null; render(activeType); }
  });

  window.WorkforceView = Object.freeze({ renderDevelopers: () => render('developers'), renderTesters: () => render('testers') });
}());
