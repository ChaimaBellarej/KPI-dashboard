(function createTeamCapacityView() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let searchTimer = null;
  const state = {
    query: '',
    role: 'all',
    platform: 'All',
    load: 'all',
    sort: 'performance',
    selectedMemberId: null,
  };

  function sum(items, key) {
    return items.reduce((total, item) => total + Number(item[key] || 0), 0);
  }

  function getLoadStatus(utilization) {
    if (utilization >= 100) return { key: 'overloaded', label: 'Surcharge' };
    if (utilization >= 90) return { key: 'high', label: 'Charge élevée' };
    if (utilization >= 60) return { key: 'balanced', label: 'Équilibrée' };
    return { key: 'available', label: 'Disponible' };
  }

  function buildMembers(data) {
    const developers = data.developers.map((developer) => {
      const utilization = Math.round((developer.assignedPoints / Math.max(developer.capacityPoints, 1)) * 100);
      const blockedTickets = data.tickets.filter((ticket) => ticket.assignee === developer.name && ticket.status === 'Blocked').length;
      const deliveryRate = developer.assignedPoints ? Math.round((developer.deliveredPoints / developer.assignedPoints) * 100) : 0;
      const linkedTickets = data.tickets.filter((ticket) => ticket.assignee === developer.name);
      const linkedBugs = data.bugs.filter((bug) => bug.assignee === developer.name || bug.reporter === developer.name);
      return {
        memberId: `dev-${developer.id}`,
        category: 'development',
        categoryLabel: 'Développement',
        teamPlatforms: developer.teamPlatforms,
        name: developer.name,
        initials: developer.initials,
        role: developer.role,
        capacity: developer.capacityPoints,
        assigned: developer.assignedPoints,
        delivered: developer.deliveredPoints,
        deliveryRate,
        performanceScore: Math.round((deliveryRate * .7) + (developer.codeQuality * .3)),
        unit: 'pts',
        utilization,
        loadStatus: getLoadStatus(utilization),
        availability: developer.availabilityPercent,
        activeTickets: developer.activeTickets,
        blockedTickets,
        activityLabel: 'Commits',
        activityValue: developer.commits,
        commits: developer.commits,
        pullRequests: developer.pullRequests,
        bugsLinked: linkedBugs.filter((bug) => bug.status !== 'Closed').length,
        bugsMetric: linkedBugs.filter((bug) => bug.status !== 'Closed').length,
        linkedTickets,
        linkedBugs,
        recommendation: utilization >= 100
          ? 'Rééquilibrer une partie du périmètre vers un membre disponible.'
          : blockedTickets > 0
            ? 'Lever le blocage avant d’ajouter un nouveau ticket.'
            : utilization < 60
              ? 'Capacité disponible pour absorber une tâche prioritaire.'
              : 'Charge compatible avec la capacité déclarée.',
      };
    });

    const testers = data.testers.map((tester) => {
      const utilization = Math.round((tester.plannedTests / Math.max(tester.capacityTests, 1)) * 100);
      const deliveryRate = tester.plannedTests ? Math.round((tester.testsExecuted / tester.plannedTests) * 100) : 0;
      const linkedTickets = data.tickets.filter((ticket) => ticket.assignee === tester.name || ticket.reporter === tester.name);
      const linkedBugs = data.bugs.filter((bug) => bug.assignee === tester.name || bug.reporter === tester.name);
      return {
        memberId: `qa-${tester.id}`,
        category: 'qa',
        categoryLabel: 'Testeurs / QA',
        teamPlatforms: tester.teamPlatforms,
        name: tester.name,
        initials: tester.initials,
        role: tester.role,
        capacity: tester.capacityTests,
        assigned: tester.plannedTests,
        delivered: tester.testsExecuted,
        deliveryRate,
        performanceScore: tester.successRate,
        unit: 'tests',
        utilization,
        loadStatus: getLoadStatus(utilization),
        availability: tester.availabilityPercent,
        activeTickets: tester.activeTickets,
        blockedTickets: 0,
        activityLabel: 'Bugs validés',
        activityValue: tester.validatedBugs,
        testsExecuted: tester.testsExecuted,
        bugsFound: tester.bugsFound,
        bugsMetric: tester.bugsFound,
        commits: 0,
        linkedTickets,
        linkedBugs,
        successRate: tester.successRate,
        recommendation: utilization >= 100
          ? 'Décaler une campagne non critique ou répartir les validations.'
          : utilization >= 90
            ? 'Préserver une marge pour les retours de recette de fin de sprint.'
            : 'Capacité QA adaptée au volume de tests planifié.',
      };
    });

    return [...developers, ...testers];
  }

  function getFilteredMembers(members) {
    const query = state.query.trim().toLowerCase();
    return members.filter((member) => {
      const text = `${member.name} ${member.role} ${member.categoryLabel} ${member.teamPlatforms.join(' ')}`.toLowerCase();
      return (!query || text.includes(query))
        && (state.role === 'all' || member.category === state.role)
        && (state.platform === 'All' || member.teamPlatforms.includes(state.platform))
        && (state.load === 'all' || member.loadStatus.key === state.load);
    }).sort((first, second) => {
      const sortValues = {
        performance: [first.performanceScore, second.performanceScore],
        load: [first.utilization, second.utilization],
        commits: [first.commits, second.commits],
        bugs: [first.bugsMetric, second.bugsMetric],
      };
      const [firstValue, secondValue] = sortValues[state.sort] || sortValues.performance;
      return secondValue - firstValue || first.name.localeCompare(second.name, 'fr');
    });
  }

  function createMemberDrawer(member) {
    if (!member) return '';
    const getTicketTone = (status) => ({ 'To Do': 'todo', 'In Progress': 'progress', Testing: 'testing', Done: 'done', Blocked: 'blocked' }[status] || 'todo');
    const tickets = member.linkedTickets.length
      ? member.linkedTickets.slice(0, 5).map((ticket) => `<div class="team-associated-item"><span class="status-pill ${getTicketTone(ticket.status)}">${ticket.status}</span><div><strong>${ticket.id} · ${ticket.title}</strong><small>${ticket.platform} · ${ticket.points} pts</small></div></div>`).join('')
      : '<p class="team-associated-empty">Aucun ticket directement associé.</p>';
    const bugs = member.linkedBugs.length
      ? member.linkedBugs.slice(0, 4).map((bug) => `<div class="team-associated-item bug"><span>${icon('bug')}</span><div><strong>${bug.id} · ${bug.title}</strong><small>${bug.platform} · ${bug.status}</small></div></div>`).join('')
      : '<p class="team-associated-empty">Aucune anomalie associée.</p>';
    return `
      <div class="ticket-drawer-backdrop" id="team-drawer-backdrop">
        <aside class="ticket-drawer team-drawer" role="dialog" aria-modal="true" aria-labelledby="team-drawer-title">
          <div class="ticket-drawer-header"><div><span class="team-role-badge ${member.category}">${member.categoryLabel}</span><strong>Performance individuelle</strong></div><button type="button" id="close-team-drawer" aria-label="Fermer la fiche du membre">${icon('close')}</button></div>
          <div class="ticket-drawer-content">
            <div class="team-drawer-person"><span class="team-member-avatar">${member.initials}</span><div><h2 id="team-drawer-title">${member.name}</h2><p>${member.role}</p></div></div>
            <div class="team-drawer-load"><div><span>Taux d’occupation</span><strong class="${member.loadStatus.key}">${member.utilization} %</strong></div><progress class="capacity-progress ${member.loadStatus.key}" max="120" value="${member.utilization}">${member.utilization}%</progress><p>${member.assigned} ${member.unit} planifiés sur une capacité de ${member.capacity} ${member.unit}</p></div>
            <div class="team-member-progress"><div><span>Progression individuelle</span><strong>${member.deliveryRate}%</strong></div><progress max="100" value="${Math.min(member.deliveryRate, 100)}">${member.deliveryRate}%</progress><p>${member.delivered} ${member.unit} livrés ou exécutés sur ${member.assigned} planifiés.</p></div>
            <div class="ticket-detail-grid team-detail-grid"><div><span>Charge</span><strong>${member.assigned} ${member.unit}</strong></div><div><span>Livré / exécuté</span><strong>${member.delivered} ${member.unit}</strong></div><div><span>Tickets actifs</span><strong>${member.activeTickets}</strong></div><div><span>Tickets bloqués</span><strong>${member.blockedTickets}</strong></div><div><span>Disponibilité</span><strong>${member.availability} %</strong></div><div><span>${member.activityLabel}</span><strong>${member.activityValue}</strong></div>${member.successRate ? `<div><span>Taux de succès QA</span><strong>${member.successRate} %</strong></div>` : ''}</div>
            <section class="team-associated-section"><div><span>Tickets associés</span><strong>${member.linkedTickets.length}</strong></div><div class="team-associated-list">${tickets}</div></section>
            <section class="team-associated-section"><div><span>Anomalies liées</span><strong>${member.linkedBugs.length}</strong></div><div class="team-associated-list">${bugs}</div></section>
            <div class="team-recommendation"><span aria-hidden="true">${icon('lightbulb')}</span><div><strong>Recommandation de capacité</strong><p>${member.recommendation}</p></div></div>
            <div class="ticket-drawer-note"><span aria-hidden="true">${icon('info')}</span><p>Analyse calculée depuis les données fictives du sprint actuel.</p></div>
          </div>
        </aside>
      </div>`;
  }

  function createCapacityAlerts(members) {
    const overloaded = members.filter((member) => member.utilization >= 100);
    const blocked = members.filter((member) => member.blockedTickets > 0);
    const available = members.filter((member) => member.utilization < 60);
    const alerts = [
      ...overloaded.map((member) => ({ member, tone: 'critical', title: `${member.name} à ${member.utilization} %`, detail: 'Charge supérieure à la capacité.' })),
      ...blocked.map((member) => ({ member, tone: 'warning', title: `${member.name} possède un blocage`, detail: `${member.blockedTickets} ticket nécessite une escalade.` })),
      ...available.slice(0, 1).map((member) => ({ member, tone: 'info', title: `${member.name} est disponible`, detail: 'Capacité mobilisable sur une priorité.' })),
    ];
    return alerts.slice(0, 4).map((alert) => `
      <button type="button" class="capacity-alert ${alert.tone}" data-member-id="${alert.member.memberId}"><span aria-hidden="true">${icon(alert.tone === 'critical' ? 'alert' : alert.tone === 'warning' ? 'lock' : 'velocity')}</span><div><strong>${alert.title}</strong><p>${alert.detail}</p></div><i>${icon('arrowRight')}</i></button>`).join('');
  }

  function createOverloadBanner(members) {
    const overloaded = members.filter((member) => member.utilization >= 100);
    if (!overloaded.length) return '<div class="team-overload-banner stable"><span>' + icon('done') + '</span><div><strong>Charge maîtrisée</strong><p>Aucune surcharge dans la sélection actuelle.</p></div></div>';
    const people = overloaded.map((member) => `<button type="button" data-member-id="${member.memberId}"><span>${member.initials}</span><strong>${member.name}</strong><i>${member.utilization}%</i></button>`).join('');
    return `<div class="team-overload-banner critical"><span>${icon('alert')}</span><div><strong>${overloaded.length} surcharge${overloaded.length > 1 ? 's' : ''} à arbitrer</strong><p>Rééquilibrez la charge avant d’ajouter de nouveaux tickets.</p></div><div class="team-overload-people">${people}</div></div>`;
  }

  function createTeamComparison(members) {
    const groups = [
      { key: 'development', label: 'Développeurs', iconName: 'code', members: members.filter((member) => member.category === 'development') },
      { key: 'qa', label: 'Testeurs / QA', iconName: 'qa', members: members.filter((member) => member.category === 'qa') },
    ];
    const cards = groups.map((group) => {
      const count = group.members.length;
      const averageLoad = count ? Math.round(sum(group.members, 'utilization') / count) : 0;
      const assigned = sum(group.members, 'assigned');
      const delivered = sum(group.members, 'delivered');
      const execution = assigned ? Math.round((delivered / assigned) * 100) : 0;
      const activeTickets = sum(group.members, 'activeTickets');
      const activity = group.key === 'development' ? sum(group.members, 'commits') : sum(group.members, 'bugsFound');
      const activityLabel = group.key === 'development' ? 'commits' : 'bugs détectés';
      return `<article class="team-comparison-card ${group.key}"><div class="team-comparison-head"><span>${icon(group.iconName)}</span><div><small>Groupe</small><h4>${group.label}</h4></div><strong>${count}</strong></div><div class="team-comparison-progress"><div><span>Exécution</span><strong>${execution}%</strong></div><progress max="100" value="${Math.min(execution, 100)}">${execution}%</progress></div><div class="team-comparison-facts"><span><small>Charge moyenne</small><strong>${averageLoad}%</strong></span><span><small>Tickets actifs</small><strong>${activeTickets}</strong></span><span><small>${activityLabel}</small><strong>${activity}</strong></span></div></article>`;
    }).join('');
    return `<section class="team-comparison-section"><div class="sprint-platforms-title"><div><span>Comparaison métier</span><h3>Développeurs vs Testeurs / QA</h3></div><p>Charge, exécution et activité sur le sprint</p></div><div class="team-comparison-grid">${cards}</div></section>`;
  }

  function createTeamSection(category, members) {
    const isDevelopment = category === 'development';
    const heading = isDevelopment ? 'Développeurs' : 'Testeurs / QA';
    const caption = isDevelopment
      ? 'Livraison et activité technique du sprint'
      : 'Validation et qualité du sprint';
    const columns = isDevelopment
      ? '<th>Membre</th><th>Rôle</th><th>Tickets actifs</th><th>Points livrés</th><th>Commits</th><th>PR</th><th>Bugs liés</th>'
      : '<th>Membre</th><th>Rôle</th><th>Tickets actifs</th><th>Tests exécutés</th><th>Bugs détectés</th><th>Réussite</th>';
    const rows = members.map((member) => {
      const metrics = isDevelopment
        ? `<td>${member.activeTickets}</td><td><strong>${member.delivered} pts</strong></td><td>${member.commits}</td><td>${member.pullRequests}</td><td><span class="blocked-count ${member.bugsLinked ? 'active' : ''}">${member.bugsLinked}</span></td>`
        : `<td>${member.activeTickets}</td><td><strong>${member.testsExecuted}</strong></td><td>${member.bugsFound}</td><td>${member.successRate} %</td>`;
      return `<tr class="ticket-row team-member-row ${member.utilization >= 100 ? 'is-overloaded' : ''}" data-member-id="${member.memberId}" tabindex="0" aria-label="Ouvrir la fiche de ${member.name}"><td><div class="team-table-person"><span class="team-member-avatar ${member.category}">${member.initials}</span><div><strong>${member.name}</strong><small>${member.categoryLabel}</small>${member.utilization >= 100 ? '<i class="team-overload-badge">Surcharge</i>' : ''}</div></div></td><td>${member.role}</td>${metrics}</tr>`;
    }).join('') || `<tr class="tickets-empty-row"><td colspan="${isDevelopment ? 7 : 6}"><strong>Aucun membre trouvé</strong><p>Modifiez ou réinitialisez les filtres.</p></td></tr>`;

    return `<article class="tickets-table-panel team-section-panel"><div class="tickets-table-meta"><p><strong>${heading}</strong></p><span>${caption}</span></div><div class="table-wrap"><table class="tickets-table team-section-table ${category}"><thead><tr>${columns}</tr></thead><tbody>${rows}</tbody></table></div></article>`;
  }

  function hydrateTeamIcons() {
    document.querySelector('.team-drawer .ticket-drawer-note')?.remove();
    const kpiIcons = ['users', 'storyPoints', 'tests', 'alert'];
    document.querySelectorAll('.team-kpi-grid article').forEach((card, index) => {
      if (!card.querySelector('.team-kpi-icon')) card.insertAdjacentHTML('afterbegin', `<span class="team-kpi-icon">${icon(kpiIcons[index])}</span>`);
    });
    const searchHolder = document.querySelector('.team-filter-bar .ticket-search-field > span');
    if (searchHolder) searchHolder.innerHTML = icon('search');
    const resetButton = document.getElementById('reset-team-filters');
    if (resetButton?.firstChild?.nodeType === Node.TEXT_NODE) resetButton.firstChild.textContent = '';
    if (resetButton && !resetButton.querySelector(':scope > .app-icon')) resetButton.insertAdjacentHTML('afterbegin', icon('reset'));
    const emptyIcon = document.querySelector('.team-table-panel .tickets-empty-row span');
    if (emptyIcon) emptyIcon.innerHTML = icon('users');
  }

  function bindEvents() {
    const searchInput = document.getElementById('team-search');
    searchInput?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = searchInput.value;
        render(true);
      }, 160);
    });
    document.querySelectorAll('[data-team-filter]').forEach((field) => {
      field.addEventListener('change', () => {
        state[field.dataset.teamFilter] = field.value;
        render();
      });
    });
    document.getElementById('reset-team-filters')?.addEventListener('click', () => {
      state.query = '';
      state.role = 'all';
      state.load = 'all';
      state.sort = 'performance';
      render();
    });
    document.querySelectorAll('[data-member-id]').forEach((element) => {
      const openMember = () => {
        state.selectedMemberId = element.dataset.memberId;
        render();
      };
      element.addEventListener('click', openMember);
      if (element.matches('tr')) {
        element.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openMember();
          }
        });
      }
    });
    document.getElementById('close-team-drawer')?.addEventListener('click', () => {
      state.selectedMemberId = null;
      render();
    });
    document.getElementById('team-drawer-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        state.selectedMemberId = null;
        render();
      }
    });
  }

  function render(focusSearch = false) {
    const data = window.FakeDataService.getDashboardData();
    const context = window.AppStateService.getContext();
    state.platform = context.platform;
    const selectedSprint = data.sprints.find((sprint) => sprint.id === context.sprintId) || data.currentSprint;
    if (selectedSprint.id !== data.currentSprint.id) {
      document.getElementById('page-content').innerHTML = `<section class="module-page team-capacity-page"><div class="team-page-header"><div><span class="module-kicker">Vue unifiée · ${context.platform === 'All' ? 'Global' : context.platform}</span><h2>Équipe du ${selectedSprint.id}</h2><p>Le détail individuel historique n’est pas disponible dans les données actuelles.</p></div></div><div class="team-history-state"><span>${icon('users')}</span><h3>Données d’équipe détaillées indisponibles</h3><p>Les capacités, contributions et tickets individuels sont actuellement renseignés uniquement pour ${data.currentSprint.id}.</p><button type="button" id="team-current-sprint">Afficher le sprint actif ${icon('arrowRight')}</button></div></section>`;
      document.getElementById('team-current-sprint')?.addEventListener('click', () => window.AppStateService.setContext({ sprintId: data.currentSprint.id }));
      return;
    }
    const members = buildMembers(data);
    const visibleMembers = getFilteredMembers(members);
    const developers = visibleMembers.filter((member) => member.category === 'development');
    const testers = visibleMembers.filter((member) => member.category === 'qa');
    const overloadedCount = visibleMembers.filter((member) => member.utilization >= 100).length;
    const blockedCount = visibleMembers.reduce((total, member) => total + member.blockedTickets, 0);
    const selectedMember = members.find((member) => member.memberId === state.selectedMemberId);
    const activeFilters = (state.query ? 1 : 0) + (state.role !== 'all' ? 1 : 0) + (state.load !== 'all' ? 1 : 0);
    const comparisonMembers = state.platform === 'All' ? members : members.filter((member) => member.teamPlatforms.includes(state.platform));
    const teamSections = [
      state.role !== 'qa' ? createTeamSection('development', developers) : '',
      state.role !== 'development' ? createTeamSection('qa', testers) : '',
    ].join('');

    document.getElementById('page-content').innerHTML = `
      <section class="module-page team-capacity-page">
        <div class="team-page-header"><div><span class="module-kicker">Vue unifiée · ${context.platform === 'All' ? 'Global' : context.platform}</span><h2>Équipe du ${data.currentSprint.id}</h2><p>Retrouvez les développeurs et les testeurs dans un seul espace.</p></div><span class="team-health ${overloadedCount ? 'warning' : ''}"><i></i>${overloadedCount ? `${overloadedCount} surcharge${overloadedCount > 1 ? 's' : ''}` : 'Charge équilibrée'}</span></div>
        <div class="team-filter-bar team-search-filters"><label class="ticket-search-field"><span aria-hidden="true">⌕</span><input id="team-search" type="search" placeholder="Rechercher un nom ou un rôle…" autocomplete="off"></label><select data-team-filter="role" aria-label="Filtrer par métier"><option value="all">Tous les métiers</option><option value="development" ${state.role === 'development' ? 'selected' : ''}>Développeurs</option><option value="qa" ${state.role === 'qa' ? 'selected' : ''}>Testeurs / QA</option></select><select data-team-filter="load" aria-label="Filtrer par charge"><option value="all">Toutes les charges</option><option value="overloaded" ${state.load === 'overloaded' ? 'selected' : ''}>Surcharge</option><option value="high" ${state.load === 'high' ? 'selected' : ''}>Charge élevée</option><option value="balanced" ${state.load === 'balanced' ? 'selected' : ''}>Équilibrée</option><option value="available" ${state.load === 'available' ? 'selected' : ''}>Disponible</option></select><select data-team-filter="sort" aria-label="Trier l’équipe"><option value="performance" ${state.sort === 'performance' ? 'selected' : ''}>Performance</option><option value="load" ${state.sort === 'load' ? 'selected' : ''}>Charge</option><option value="commits" ${state.sort === 'commits' ? 'selected' : ''}>Commits</option><option value="bugs" ${state.sort === 'bugs' ? 'selected' : ''}>Bugs</option></select><button type="button" id="reset-team-filters" class="ticket-filter-reset">↺<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button></div>
        ${createOverloadBanner(visibleMembers)}
        <div class="team-kpi-grid"><article><span>Membres affichés</span><strong>${visibleMembers.length}</strong><small>${developers.length} Dev · ${testers.length} QA</small></article><article><span>Capacité Développement</span><strong>${sum(developers, 'assigned')} / ${sum(developers, 'capacity')}</strong><small>story points assignés</small></article><article><span>Capacité QA</span><strong>${sum(testers, 'assigned')} / ${sum(testers, 'capacity')}</strong><small>tests planifiés</small></article><article class="${overloadedCount + blockedCount ? 'warning' : ''}"><span>Alertes de charge</span><strong>${overloadedCount + blockedCount}</strong><small>surcharges et blocages</small></article></div>
        ${createTeamComparison(comparisonMembers)}
        <div class="team-sections-grid">${teamSections}</div>
      </section>${createMemberDrawer(selectedMember)}`;
    hydrateTeamIcons();

    const searchInput = document.getElementById('team-search');
    if (searchInput) {
      searchInput.value = state.query;
      if (focusSearch) {
        searchInput.focus();
        searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
      }
    }
    bindEvents();
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.selectedMemberId) {
      state.selectedMemberId = null;
      render();
    }
  });

  window.TeamCapacityView = Object.freeze({ render });
}());
