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
    return window.PerformanceKpiService.classifyLoad(utilization);
  }

  function buildMembers(data, sprintIds) {
    const selectedSprintIds = sprintIds?.length ? sprintIds : [data.currentSprint.id];
    const sprintNames = new Map(data.sprints.map((sprint) => [sprint.id, sprint.name]));
    const includesCurrentSprint = selectedSprintIds.includes(data.currentSprint.id);

    const developers = data.developers.map((developer) => {
      const sprintBreakdown = selectedSprintIds.map((sprintId) => {
        const historical = data.teamSprintStats?.[sprintId]?.developers?.[developer.id];
        const fallback = sprintId === data.currentSprint.id ? {
          capacity: developer.capacityPoints,
          assigned: developer.assignedPoints,
          delivered: developer.deliveredPoints,
          activeTickets: developer.activeTickets,
          blockedTickets: data.tickets.filter((ticket) => ticket.assignee === developer.name && ticket.status === 'Blocked').length,
          commits: developer.commits,
          pullRequests: developer.pullRequests,
          bugsLinked: data.bugs.filter((bug) => (bug.assignee === developer.name || bug.reporter === developer.name) && bug.status !== 'Closed').length,
          quality: developer.codeQuality,
        } : null;
        const stats = historical || fallback;
        return stats ? { sprintId, sprintName: sprintNames.get(sprintId) || sprintId, ...stats } : null;
      }).filter(Boolean);
      const capacity = sum(sprintBreakdown, 'capacity');
      const assigned = sum(sprintBreakdown, 'assigned');
      const delivered = sum(sprintBreakdown, 'delivered');
      const utilization = window.PerformanceKpiService.calculateUtilization(assigned, capacity);
      const blockedTickets = sum(sprintBreakdown, 'blockedTickets');
      const deliveryRate = assigned ? Math.round((delivered / assigned) * 100) : 0;
      const quality = sprintBreakdown.length ? Math.round(sum(sprintBreakdown, 'quality') / sprintBreakdown.length) : developer.codeQuality;
      const linkedTickets = includesCurrentSprint ? data.tickets.filter((ticket) => ticket.assignee === developer.name) : [];
      const linkedBugs = includesCurrentSprint ? data.bugs.filter((bug) => bug.assignee === developer.name || bug.reporter === developer.name) : [];
      const bugsLinked = sum(sprintBreakdown, 'bugsLinked');
      return {
        memberId: `dev-${developer.id}`,
        category: 'development',
        categoryLabel: 'Développement',
        teamPlatforms: developer.teamPlatforms,
        name: developer.name,
        initials: developer.initials,
        role: developer.role,
        capacity,
        assigned,
        delivered,
        deliveryRate,
        performanceScore: window.PerformanceKpiService.calculatePerformanceScore('development', deliveryRate, quality),
        unit: 'pts',
        utilization,
        loadStatus: getLoadStatus(utilization),
        availability: developer.availabilityPercent,
        activeTickets: sum(sprintBreakdown, 'activeTickets'),
        blockedTickets,
        activityLabel: 'Commits',
        activityValue: sum(sprintBreakdown, 'commits'),
        commits: sum(sprintBreakdown, 'commits'),
        pullRequests: sum(sprintBreakdown, 'pullRequests'),
        bugsLinked,
        bugsMetric: bugsLinked,
        linkedTickets,
        linkedBugs,
        sprintBreakdown,
        sprintCount: sprintBreakdown.length,
        recommendation: getLoadStatus(utilization).key === 'overloaded'
          ? 'Rééquilibrer une partie du périmètre vers un membre disponible.'
          : blockedTickets > 0
            ? 'Lever le blocage avant d’ajouter un nouveau ticket.'
            : getLoadStatus(utilization).key === 'available'
              ? 'Capacité disponible pour absorber une tâche prioritaire.'
              : 'Charge compatible avec la capacité déclarée.',
      };
    });

    const testers = data.testers.map((tester) => {
      const sprintBreakdown = selectedSprintIds.map((sprintId) => {
        const historical = data.teamSprintStats?.[sprintId]?.testers?.[tester.id];
        const fallback = sprintId === data.currentSprint.id ? {
          capacity: tester.capacityTests,
          assigned: tester.plannedTests,
          delivered: tester.testsExecuted,
          activeTickets: tester.activeTickets,
          blockedTickets: 0,
          validatedBugs: tester.validatedBugs,
          bugsFound: tester.bugsFound,
          successRate: tester.successRate,
        } : null;
        const stats = historical || fallback;
        return stats ? { sprintId, sprintName: sprintNames.get(sprintId) || sprintId, ...stats } : null;
      }).filter(Boolean);
      const capacity = sum(sprintBreakdown, 'capacity');
      const assigned = sum(sprintBreakdown, 'assigned');
      const delivered = sum(sprintBreakdown, 'delivered');
      const utilization = window.PerformanceKpiService.calculateUtilization(assigned, capacity);
      const deliveryRate = assigned ? Math.round((delivered / assigned) * 100) : 0;
      const successWeight = sprintBreakdown.reduce((total, sprint) => total + (sprint.successRate * Math.max(sprint.delivered, 1)), 0);
      const successRate = delivered ? Math.round(successWeight / delivered) : tester.successRate;
      const linkedTickets = includesCurrentSprint ? data.tickets.filter((ticket) => ticket.assignee === tester.name || ticket.reporter === tester.name) : [];
      const linkedBugs = includesCurrentSprint ? data.bugs.filter((bug) => bug.assignee === tester.name || bug.reporter === tester.name) : [];
      return {
        memberId: `qa-${tester.id}`,
        category: 'qa',
        categoryLabel: 'Testeurs / QA',
        teamPlatforms: tester.teamPlatforms,
        name: tester.name,
        initials: tester.initials,
        role: tester.role,
        capacity,
        assigned,
        delivered,
        deliveryRate,
        performanceScore: window.PerformanceKpiService.calculatePerformanceScore('qa', deliveryRate, successRate),
        unit: 'tests',
        utilization,
        loadStatus: getLoadStatus(utilization),
        availability: tester.availabilityPercent,
        activeTickets: sum(sprintBreakdown, 'activeTickets'),
        blockedTickets: sum(sprintBreakdown, 'blockedTickets'),
        activityLabel: 'Bugs validés',
        activityValue: sum(sprintBreakdown, 'validatedBugs'),
        testsExecuted: delivered,
        bugsFound: sum(sprintBreakdown, 'bugsFound'),
        bugsMetric: sum(sprintBreakdown, 'bugsFound'),
        commits: 0,
        linkedTickets,
        linkedBugs,
        successRate,
        sprintBreakdown,
        sprintCount: sprintBreakdown.length,
        recommendation: getLoadStatus(utilization).key === 'overloaded'
          ? 'Décaler une campagne non critique ou répartir les validations.'
          : getLoadStatus(utilization).key === 'high'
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
    const sprintBreakdown = member.sprintBreakdown.map((sprint) => {
      const metrics = member.category === 'development'
        ? `<span><strong>${sprint.delivered} / ${sprint.assigned}</strong><small>points livrés</small></span><span><strong>${sprint.commits}</strong><small>commits</small></span><span><strong>${sprint.bugsLinked}</strong><small>bugs liés</small></span>`
        : `<span><strong>${sprint.delivered} / ${sprint.assigned}</strong><small>tests exécutés</small></span><span><strong>${sprint.successRate} %</strong><small>réussite</small></span><span><strong>${sprint.bugsFound}</strong><small>bugs détectés</small></span>`;
      return `<article class="team-sprint-stat-row"><div><strong>${sprint.sprintId}</strong><small>${sprint.sprintName.replace(/^Sprint \d+\s*[—-]\s*/, '')}</small></div><div>${metrics}</div></article>`;
    }).join('');
    return `
      <div class="ticket-drawer-backdrop" id="team-drawer-backdrop">
        <aside class="ticket-drawer team-drawer" role="dialog" aria-modal="true" aria-labelledby="team-drawer-title">
          <div class="ticket-drawer-header"><div><span class="team-role-badge ${member.category}">${member.categoryLabel}</span><strong>Performance individuelle</strong></div><button type="button" id="close-team-drawer" aria-label="Fermer la fiche du membre">${icon('close')}</button></div>
          <div class="ticket-drawer-content">
            <div class="team-drawer-person"><span class="team-member-avatar">${member.initials}</span><div><h2 id="team-drawer-title">${member.name}</h2><p>${member.role}</p></div></div>
            <div class="team-drawer-load"><div><span>Taux d’occupation</span><strong class="${member.loadStatus.key}">${member.utilization} %</strong></div><progress class="capacity-progress ${member.loadStatus.key}" max="120" value="${member.utilization}">${member.utilization}%</progress><p>${member.assigned} ${member.unit} planifiés sur une capacité de ${member.capacity} ${member.unit}</p></div>
            <div class="team-member-progress"><div><span>Progression individuelle</span><strong>${member.deliveryRate}%</strong></div><progress max="100" value="${Math.min(member.deliveryRate, 100)}">${member.deliveryRate}%</progress><p>${member.delivered} ${member.unit} livrés ou exécutés sur ${member.assigned} planifiés.</p></div>
            <div class="ticket-detail-grid team-detail-grid"><div><span>Charge</span><strong>${member.assigned} ${member.unit}</strong></div><div><span>Livré / exécuté</span><strong>${member.delivered} ${member.unit}</strong></div><div><span>Tickets actifs</span><strong>${member.activeTickets}</strong></div><div><span>Tickets bloqués</span><strong>${member.blockedTickets}</strong></div><div><span>Disponibilité</span><strong>${member.availability} %</strong></div><div><span>${member.activityLabel}</span><strong>${member.activityValue}</strong></div>${member.successRate ? `<div><span>Taux de succès QA</span><strong>${member.successRate} %</strong></div>` : ''}</div>
            <section class="team-sprint-breakdown"><div class="team-sprint-breakdown-head"><div><span>Évolution par sprint</span><strong>${member.sprintCount} sprint${member.sprintCount > 1 ? 's' : ''} consolidé${member.sprintCount > 1 ? 's' : ''}</strong></div>${icon('activity')}</div><div class="team-sprint-stat-list">${sprintBreakdown}</div></section>
            <section class="team-associated-section"><div><span>Tickets associés</span><strong>${member.linkedTickets.length}</strong></div><div class="team-associated-list">${tickets}</div></section>
            <section class="team-associated-section"><div><span>Anomalies liées</span><strong>${member.linkedBugs.length}</strong></div><div class="team-associated-list">${bugs}</div></section>
            <div class="team-recommendation"><span aria-hidden="true">${icon('lightbulb')}</span><div><strong>Recommandation de capacité</strong><p>${member.recommendation}</p></div></div>
          </div>
        </aside>
      </div>`;
  }

  function createCapacityAlerts(members) {
    const overloaded = members.filter((member) => member.loadStatus.key === 'overloaded');
    const blocked = members.filter((member) => member.blockedTickets > 0);
    const available = members.filter((member) => member.loadStatus.key === 'available');
    const alerts = [
      ...overloaded.map((member) => ({ member, tone: 'critical', title: `${member.name} à ${member.utilization} %`, detail: 'Charge supérieure à la capacité.' })),
      ...blocked.map((member) => ({ member, tone: 'warning', title: `${member.name} possède un blocage`, detail: `${member.blockedTickets} ticket nécessite une escalade.` })),
      ...available.slice(0, 1).map((member) => ({ member, tone: 'info', title: `${member.name} est disponible`, detail: 'Capacité mobilisable sur une priorité.' })),
    ];
    return alerts.slice(0, 4).map((alert) => `
      <button type="button" class="capacity-alert ${alert.tone}" data-member-id="${alert.member.memberId}"><span aria-hidden="true">${icon(alert.tone === 'critical' ? 'alert' : alert.tone === 'warning' ? 'lock' : 'velocity')}</span><div><strong>${alert.title}</strong><p>${alert.detail}</p></div><i>${icon('arrowRight')}</i></button>`).join('');
  }

  function createOverloadBanner(members) {
    const overloaded = members.filter((member) => member.loadStatus.key === 'overloaded');
    if (!overloaded.length) return '<div class="team-overload-banner stable"><span>' + icon('done') + '</span><div><strong>Charge maîtrisée</strong><p>Aucune surcharge dans la sélection actuelle.</p></div></div>';
    const people = overloaded.map((member) => `<button type="button" data-member-id="${member.memberId}"><span>${member.initials}</span><strong>${member.name}</strong><i>${member.utilization}%</i></button>`).join('');
    return `<div class="team-overload-banner critical"><span>${icon('alert')}</span><div><strong>${overloaded.length} surcharge${overloaded.length > 1 ? 's' : ''} à arbitrer</strong><p>Rééquilibrez la charge avant d’ajouter de nouveaux tickets.</p></div><div class="team-overload-people">${people}</div></div>`;
  }

  function createTeamComparison(members, sprintCount) {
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
    return `<section class="team-comparison-section"><div class="sprint-platforms-title"><div><span>Comparaison métier</span><h3>Développeurs vs Testeurs / QA</h3></div><p>Charge, exécution et activité sur ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}</p></div><div class="team-comparison-grid">${cards}</div></section>`;
  }

  function createTeamSection(category, members, sprintCount) {
    const isDevelopment = category === 'development';
    const heading = isDevelopment ? 'Développeurs' : 'Testeurs / QA';
    const caption = isDevelopment
      ? `Livraison et activité technique · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}`
      : `Validation et qualité · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}`;
    const columns = isDevelopment
      ? '<th>Membre</th><th>Rôle</th><th>Tickets actifs</th><th>Points livrés</th><th>Commits</th><th>PR</th><th>Bugs liés</th>'
      : '<th>Membre</th><th>Rôle</th><th>Tickets actifs</th><th>Tests exécutés</th><th>Bugs détectés</th><th>Réussite</th>';
    const rows = members.map((member) => {
      const metrics = isDevelopment
        ? `<td>${member.activeTickets}</td><td><strong>${member.delivered} pts</strong></td><td>${member.commits}</td><td>${member.pullRequests}</td><td><span class="blocked-count ${member.bugsLinked ? 'active' : ''}">${member.bugsLinked}</span></td>`
        : `<td>${member.activeTickets}</td><td><strong>${member.testsExecuted}</strong></td><td>${member.bugsFound}</td><td>${member.successRate} %</td>`;
      return `<tr class="ticket-row team-member-row ${member.loadStatus.key === 'overloaded' ? 'is-overloaded' : ''}" data-member-id="${member.memberId}" tabindex="0" aria-label="Ouvrir la fiche de ${member.name}"><td><div class="team-table-person"><span class="team-member-avatar ${member.category}">${member.initials}</span><div><strong>${member.name}</strong><small>${member.categoryLabel}</small>${member.loadStatus.key === 'overloaded' ? '<i class="team-overload-badge">Surcharge</i>' : ''}</div></div></td><td>${member.role}</td>${metrics}</tr>`;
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
    const container = document.getElementById('page-content');
    try {
    const data = window.FakeDataService.getDashboardData();
    if (!data?.developers?.length && !data?.testers?.length) {
      window.ViewStateService.render(container, 'empty', {
        title: 'Aucun membre dans l’équipe',
        message: 'Les profils apparaîtront ici dès qu’une équipe sera associée au périmètre actif.',
      });
      return;
    }
    const context = window.AppStateService.getContext();
    state.platform = context.platform;
    const selectedSprintIds = (context.sprintIds?.length ? context.sprintIds : [context.sprintId])
      .filter((sprintId) => data.sprints.some((sprint) => sprint.id === sprintId));
    const selectedSprints = selectedSprintIds.map((sprintId) => data.sprints.find((sprint) => sprint.id === sprintId));
    const sprintCount = selectedSprintIds.length;
    const selectedEpic = data.epics.find((epic) => epic.id === context.epicId);
    const scopeTitle = sprintCount === 1 ? `Équipe du ${selectedSprintIds[0]}` : `Équipe · ${sprintCount} sprints`;
    const scopeDescription = sprintCount === 1
      ? `Capacité, contributions et qualité sur ${selectedSprints[0]?.name || selectedSprintIds[0]}.`
      : `Vue consolidée de la capacité, des contributions et de la qualité sur les ${sprintCount} sprints sélectionnés.`;
    const members = buildMembers(data, selectedSprintIds);
    const visibleMembers = getFilteredMembers(members);
    const developers = visibleMembers.filter((member) => member.category === 'development');
    const testers = visibleMembers.filter((member) => member.category === 'qa');
    const overloadedCount = visibleMembers.filter((member) => member.loadStatus.key === 'overloaded').length;
    const blockedCount = visibleMembers.reduce((total, member) => total + member.blockedTickets, 0);
    const selectedMember = members.find((member) => member.memberId === state.selectedMemberId);
    const activeFilters = (state.query ? 1 : 0) + (state.role !== 'all' ? 1 : 0) + (state.load !== 'all' ? 1 : 0);
    const comparisonMembers = state.platform === 'All' ? members : members.filter((member) => member.teamPlatforms.includes(state.platform));
    const teamSections = [
      state.role !== 'qa' ? createTeamSection('development', developers, sprintCount) : '',
      state.role !== 'development' ? createTeamSection('qa', testers, sprintCount) : '',
    ].join('');

    container.innerHTML = `
      <section class="module-page team-capacity-page">
        <div class="team-page-header"><div><span class="module-kicker">${selectedEpic?.key || 'Epic'} · ${context.platform === 'All' ? 'Global' : context.platform}</span><h2>${scopeTitle}</h2><p>${scopeDescription}</p></div><span class="team-health ${overloadedCount ? 'warning' : ''}"><i></i>${overloadedCount ? `${overloadedCount} surcharge${overloadedCount > 1 ? 's' : ''}` : 'Charge équilibrée'}</span></div>
        <div class="team-filter-bar team-search-filters"><label class="ticket-search-field"><span aria-hidden="true">⌕</span><input id="team-search" type="search" placeholder="Rechercher un nom ou un rôle…" autocomplete="off"></label><select data-team-filter="role" aria-label="Filtrer par métier"><option value="all">Tous les métiers</option><option value="development" ${state.role === 'development' ? 'selected' : ''}>Développeurs</option><option value="qa" ${state.role === 'qa' ? 'selected' : ''}>Testeurs / QA</option></select><select data-team-filter="load" aria-label="Filtrer par charge"><option value="all">Toutes les charges</option><option value="overloaded" ${state.load === 'overloaded' ? 'selected' : ''}>Surcharge</option><option value="high" ${state.load === 'high' ? 'selected' : ''}>Charge élevée</option><option value="balanced" ${state.load === 'balanced' ? 'selected' : ''}>Équilibrée</option><option value="available" ${state.load === 'available' ? 'selected' : ''}>Disponible</option></select><select data-team-filter="sort" aria-label="Trier l’équipe"><option value="performance" ${state.sort === 'performance' ? 'selected' : ''}>Performance</option><option value="load" ${state.sort === 'load' ? 'selected' : ''}>Charge</option><option value="commits" ${state.sort === 'commits' ? 'selected' : ''}>Commits</option><option value="bugs" ${state.sort === 'bugs' ? 'selected' : ''}>Bugs</option></select><button type="button" id="reset-team-filters" class="ticket-filter-reset">↺<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button></div>
        ${visibleMembers.length ? createOverloadBanner(visibleMembers) : ''}
        ${!visibleMembers.length ? window.ViewStateService.template('noResults', { compact: true, actionLabel: 'Réinitialiser les filtres', actionId: 'empty-reset-team-filters' }) : `
        <div class="team-kpi-grid"><article><span>Membres affichés</span><strong>${visibleMembers.length}</strong><small>${developers.length} Dev · ${testers.length} QA</small></article><article><span>Capacité Développement</span><strong>${sum(developers, 'assigned')} / ${sum(developers, 'capacity')}</strong><small>story points · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}</small></article><article><span>Capacité QA</span><strong>${sum(testers, 'assigned')} / ${sum(testers, 'capacity')}</strong><small>tests planifiés · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}</small></article><article class="${overloadedCount + blockedCount ? 'warning' : ''}"><span>Alertes de charge</span><strong>${overloadedCount + blockedCount}</strong><small>surcharges et blocages</small></article></div>
        ${createTeamComparison(comparisonMembers, sprintCount)}
        <div class="team-sections-grid">${teamSections}</div>
        `}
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
    document.getElementById('empty-reset-team-filters')?.addEventListener('click', () => {
      state.query = '';
      state.role = 'all';
      state.load = 'all';
      state.sort = 'performance';
      render();
    });
    } catch (error) {
      console.error('Impossible de calculer la vue Équipe.', error);
      window.ViewStateService.render(container, 'error', {
        title: 'Vue Équipe indisponible',
        message: 'Les capacités et performances n’ont pas pu être calculées.',
      });
    }
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.selectedMemberId) {
      state.selectedMemberId = null;
      render();
    }
  });

  window.TeamCapacityView = Object.freeze({ render });
}());
