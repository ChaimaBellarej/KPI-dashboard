(function createTeamCapacityView() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  const termHelp = (definition) => `<span class="term-help" tabindex="0" title="${definition}" aria-label="Définition : ${definition}" data-term-help="${definition}">${icon('info')}</span>`;
  let searchTimer = null;
  const state = {
    query: '',
    role: 'all',
    platform: 'All',
    load: 'all',
    sort: 'attention',
    selectedMemberId: null,
  };

  function sum(items, key) {
    return items.reduce((total, item) => total + Number(item[key] || 0), 0);
  }

  function getLoadStatus(utilization) {
    if (utilization === null || utilization === undefined) {
      return { key: 'unavailable', label: 'Indisponible' };
    }
    return window.PerformanceKpiService.classifyLoad(utilization);
  }

  function sameUser(left, right) {
    return Boolean(left && right) && String(left).toLowerCase() === String(right).toLowerCase();
  }

  function uniqueBy(items, getKey) {
    const values = new Map();
    items.forEach((item) => {
      const key = getKey(item);
      if (key !== null && key !== undefined && !values.has(String(key))) values.set(String(key), item);
    });
    return [...values.values()];
  }

  function buildRealMembers(data, selectedSprintIds, context) {
    const sprintIds = new Set(selectedSprintIds.map(String));
    const scopedTickets = data.tickets.filter((ticket) => {
      const ticketSprintIds = Array.isArray(ticket.sprintIds) ? ticket.sprintIds.map(String) : [];
      const sprintMatches = ticketSprintIds.some((sprintId) => sprintIds.has(sprintId));
      const epicMatches = !context.epicId || ticket.epicId === context.epicId;
      const platformMatches = context.platform === 'All' || ticket.platform === context.platform;
      return sprintMatches && epicMatches && platformMatches;
    });

    return data.developers.map((developer) => {
      const username = developer.username || developer.name;
      const linkedTickets = scopedTickets.filter((ticket) => sameUser(ticket.assignee, username));
      const completedTickets = linkedTickets.filter((ticket) => ticket.status === 'Done');
      const assignedStoryPoints = sum(linkedTickets, 'points');
      const completedStoryPoints = sum(completedTickets, 'points');
      const authoredCommits = uniqueBy(
        scopedTickets.flatMap((ticket) => ticket.github?.authoredCommits || [])
          .filter((commit) => sameUser(commit.author, username)),
        (commit) => commit.sha,
      );
      const mergeCommits = uniqueBy(
        scopedTickets.flatMap((ticket) => ticket.github?.mergeCommits || [])
          .filter((commit) => sameUser(commit.author, username)),
        (commit) => commit.sha,
      );
      const pullRequests = uniqueBy(
        scopedTickets.flatMap((ticket) => ticket.github?.pullRequests || [])
          .filter((pullRequest) => sameUser(pullRequest.author, username)),
        (pullRequest) => pullRequest.number,
      );
      const reviews = uniqueBy(
        scopedTickets.flatMap((ticket) => ticket.github?.reviews || [])
          .filter((review) => sameUser(review.author, username)),
        (review) => review.id,
      );
      const assigned = assignedStoryPoints || linkedTickets.length;
      const delivered = assignedStoryPoints ? completedStoryPoints : completedTickets.length;
      const deliveryRate = assigned ? Math.round((delivered / assigned) * 100) : 0;
      const blockedTickets = linkedTickets.filter((ticket) => ticket.status === 'Blocked').length;

      return {
        memberId: `dev-${developer.id}`,
        category: 'development',
        categoryLabel: 'Développement',
        teamPlatforms: developer.teamPlatforms || [],
        name: developer.name,
        username,
        initials: developer.initials,
        role: developer.role,
        capacity: null,
        assigned,
        delivered,
        deliveryRate,
        qualityRate: null,
        unit: assignedStoryPoints ? 'points' : 'tickets',
        utilization: null,
        loadStatus: getLoadStatus(null),
        availability: null,
        activeTickets: linkedTickets.filter((ticket) => ticket.status !== 'Done').length,
        blockedTickets,
        activityLabel: 'Commits de travail',
        activityValue: authoredCommits.length,
        commits: authoredCommits.length,
        mergeCommits: mergeCommits.length,
        pullRequests: pullRequests.length,
        mergedPullRequests: pullRequests.filter((pullRequest) => pullRequest.merged).length,
        reviews: reviews.length,
        approvals: reviews.filter((review) => review.state === 'APPROVED').length,
        jiraAssignedTickets: linkedTickets.length,
        jiraCompletedTickets: completedTickets.length,
        jiraCompletedStoryPoints: completedStoryPoints,
        bugsLinked: linkedTickets.filter((ticket) => /bug|anomalie/i.test(String(ticket.type || ''))).length,
        bugsMetric: linkedTickets.filter((ticket) => /bug|anomalie/i.test(String(ticket.type || ''))).length,
        linkedTickets,
        linkedBugs: data.bugs.filter((bug) => linkedTickets.some((ticket) => ticket.id === bug.id)),
        sprintBreakdown: [],
        sprintCount: selectedSprintIds.length,
        isRealData: true,
        recommendation: blockedTickets > 0
          ? 'Traiter le ticket bloqué avant de poursuivre le périmètre.'
          : linkedTickets.some((ticket) => ticket.status !== 'Done')
            ? 'Suivre les tickets Jira encore en cours sur le périmètre sélectionné.'
            : 'Aucune action prioritaire détectée dans les sources disponibles.',
      };
    }).filter((member) => (
      member.jiraAssignedTickets > 0
      || member.commits > 0
      || member.pullRequests > 0
      || member.reviews > 0
    ));
  }

  function buildMembers(data, sprintIds, context) {
    const selectedSprintIds = sprintIds?.length ? sprintIds : [data.currentSprint.id];
    if (data.sources?.github === 'real') {
      return buildRealMembers(data, selectedSprintIds, context);
    }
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
        qualityRate: quality,
        unit: 'points',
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
        qualityRate: successRate,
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
    const thresholds = window.PerformanceKpiService.getThresholds();
    return members.filter((member) => {
      const text = `${member.name} ${member.role} ${member.categoryLabel} ${member.teamPlatforms.join(' ')}`.toLowerCase();
      return (!query || text.includes(query))
        && (state.role === 'all' || member.category === state.role)
        && (state.platform === 'All' || member.teamPlatforms.includes(state.platform))
        && (state.load === 'all' || member.loadStatus.key === state.load);
    }).sort((first, second) => {
      const attentionScore = (member) => (
        (member.loadStatus.key === 'overloaded' ? 1000 : 0)
        + (member.blockedTickets * 100)
        + (member.loadStatus.key === 'high' ? 50 : 0)
        + Math.max(0, thresholds.completion.targetAt - member.deliveryRate)
        + (member.qualityRate === null ? 0 : Math.max(0, thresholds.quality.targetAt - member.qualityRate))
      );
      const metric = (value) => Number.isFinite(Number(value)) && value !== null ? Number(value) : -1;
      const sortValues = {
        attention: [attentionScore(first), attentionScore(second)],
        delivery: [metric(first.deliveryRate), metric(second.deliveryRate)],
        load: [metric(first.utilization), metric(second.utilization)],
        quality: [metric(first.qualityRate), metric(second.qualityRate)],
      };
      const [firstValue, secondValue] = sortValues[state.sort] || sortValues.attention;
      return secondValue - firstValue || first.name.localeCompare(second.name, 'fr');
    });
  }

  function getMemberAttention(member) {
    const thresholds = window.PerformanceKpiService.getThresholds();
    if (member.isRealData) {
      if (member.blockedTickets > 0) {
        return { tone: 'warning', iconName: 'lock', label: 'À surveiller', detail: `${member.blockedTickets} ticket${member.blockedTickets > 1 ? 's' : ''} bloqué${member.blockedTickets > 1 ? 's' : ''} à traiter.` };
      }
      if (member.jiraAssignedTickets > 0 && member.deliveryRate < thresholds.completion.targetAt) {
        return { tone: 'warning', iconName: 'clock', label: 'À surveiller', detail: `${member.jiraCompletedTickets} ticket${member.jiraCompletedTickets > 1 ? 's' : ''} terminé${member.jiraCompletedTickets > 1 ? 's' : ''} sur ${member.jiraAssignedTickets}.` };
      }
      return { tone: 'stable', iconName: 'done', label: 'Stable', detail: 'Aucun blocage détecté dans les tickets Jira sélectionnés.' };
    }
    const qualityStatus = window.PerformanceKpiService.classifyQuality(member.qualityRate);
    if (member.loadStatus.key === 'overloaded') {
      return { tone: 'critical', iconName: 'alert', label: 'Critique', detail: `Surcharge : ${member.utilization} % de la capacité disponible.` };
    }
    if (member.blockedTickets > 0) {
      return { tone: 'warning', iconName: 'lock', label: 'À surveiller', detail: `${member.blockedTickets} ticket${member.blockedTickets > 1 ? 's' : ''} bloqué${member.blockedTickets > 1 ? 's' : ''} à traiter.` };
    }
    if (member.loadStatus.key === 'high') {
      return { tone: 'warning', iconName: 'activity', label: 'À surveiller', detail: 'La charge laisse peu de marge pour absorber un nouvel imprévu.' };
    }
    if (qualityStatus.key === 'critical') {
      return { tone: 'critical', iconName: 'quality', label: 'Critique', detail: `Qualité à ${member.qualityRate} %, sous le seuil de ${thresholds.quality.riskBelow} %.` };
    }
    if (qualityStatus.key === 'watch') {
      return { tone: 'warning', iconName: 'quality', label: 'À surveiller', detail: `Qualité à ${member.qualityRate} %, sous l’objectif de ${thresholds.quality.targetAt} %.` };
    }
    if (member.deliveryRate < thresholds.completion.targetAt) {
      return { tone: 'warning', iconName: 'clock', label: 'À surveiller', detail: `${member.deliveryRate} % du volume planifié a été livré ou exécuté.` };
    }
    return { tone: 'stable', iconName: 'done', label: 'Stable', detail: 'Livraison, charge et qualité sont maîtrisées.' };
  }

  function createMemberDrawer(member) {
    if (!member) return '';
    const getTicketTone = (status) => ({ 'To Do': 'todo', 'In Progress': 'progress', Testing: 'testing', Done: 'done', Blocked: 'blocked' }[status] || 'todo');
    const tickets = member.linkedTickets.length
      ? member.linkedTickets.slice(0, 5).map((ticket) => `<div class="team-associated-item"><span class="status-pill ${getTicketTone(ticket.status)}">${ticket.status}</span><div><strong>${ticket.id} · ${ticket.title}</strong><small>${ticket.platform} · ${ticket.points} points</small></div></div>`).join('')
      : '<p class="team-associated-empty">Aucun ticket directement associé.</p>';
    const attention = getMemberAttention(member);
    const qualityLabel = member.category === 'development' ? 'Qualité du code' : 'Tests réussis';
    const activity = member.isRealData
      ? `${member.commits} commits de travail · ${member.mergeCommits} merge commits · ${member.pullRequests} Pull requests`
      : member.category === 'development'
      ? `${member.commits} commits · ${member.pullRequests} Pull requests`
      : `${member.testsExecuted} tests exécutés · ${member.bugsFound} bugs détectés`;
    const primaryMetrics = member.isRealData
      ? `<div class="team-primary-metrics">
          <article><span>Livraison Jira</span><strong>${member.deliveryRate} %</strong><small>${member.jiraCompletedTickets} / ${member.jiraAssignedTickets} tickets terminés</small></article>
          <article><span>Charge</span><strong>—</strong><small>Indisponible avec les sources actuelles</small></article>
          <article><span>Qualité</span><strong>—</strong><small>Indisponible avec les sources actuelles</small></article>
        </div>
        <div class="team-primary-metrics">
          <article><span>Story points terminés</span><strong>${member.jiraCompletedStoryPoints}</strong><small>points Jira réellement livrés</small></article>
          <article><span>Commits de travail</span><strong>${member.commits}</strong><small>${member.mergeCommits} merge commit${member.mergeCommits > 1 ? 's' : ''} séparé${member.mergeCommits > 1 ? 's' : ''}</small></article>
          <article><span>Pull Requests</span><strong>${member.pullRequests}</strong><small>${member.mergedPullRequests} mergée${member.mergedPullRequests > 1 ? 's' : ''}</small></article>
          <article><span>Reviews</span><strong>${member.reviews}</strong><small>${member.approvals} approval${member.approvals > 1 ? 's' : ''}</small></article>
        </div>`
      : `<div class="team-primary-metrics">
          <article><span>Livraison</span><strong>${member.deliveryRate} %</strong><small>${member.delivered} / ${member.assigned} ${member.unit}</small></article>
          <article class="${member.loadStatus.key === 'overloaded' ? 'critical' : ''}"><span>Charge ${termHelp('Part de la capacité disponible déjà affectée au membre.')}</span><strong>${member.utilization} %</strong><small>${member.loadStatus.label}</small></article>
          <article><span>Qualité</span><strong>${member.qualityRate} %</strong><small>${qualityLabel}</small></article>
        </div>`;
    return `
      <div class="ticket-drawer-backdrop" id="team-drawer-backdrop">
        <aside class="ticket-drawer team-drawer" role="dialog" aria-modal="true" aria-labelledby="team-drawer-title">
          <div class="ticket-drawer-header"><div><span class="team-role-badge ${member.category}">${member.categoryLabel}</span><strong>Fiche individuelle</strong></div><button type="button" id="close-team-drawer" aria-label="Fermer la fiche du membre">${icon('close')}</button></div>
          <div class="ticket-drawer-content">
            <div class="team-drawer-person"><span class="team-member-avatar ${member.category}">${member.initials}</span><div><h2 id="team-drawer-title">${member.name}</h2><p>${member.role} · ${member.teamPlatforms.join(' / ')}</p></div></div>
            <div class="team-drawer-attention ${attention.tone}"><span>${icon(attention.iconName)}</span><div><strong>${attention.label}</strong><p>${attention.detail}</p></div></div>
            ${primaryMetrics}
            <p class="team-drawer-activity">${activity} · ${member.activeTickets} ticket${member.activeTickets > 1 ? 's' : ''} actif${member.activeTickets > 1 ? 's' : ''}</p>
            <section class="team-associated-section"><div><span>Tickets associés</span><strong>${member.linkedTickets.length}</strong></div><div class="team-associated-list">${tickets}</div></section>
            <div class="team-recommendation"><span aria-hidden="true">${icon('lightbulb')}</span><div><strong>Action recommandée</strong><p>${member.recommendation}</p></div></div>
          </div>
        </aside>
      </div>`;
  }

  function createUnifiedTeamList(members, sprintCount) {
    const rows = members.map((member) => {
      const attention = getMemberAttention(member);
      const qualityLabel = member.category === 'development' ? 'Qualité du code' : 'Tests réussis';
      const activity = member.isRealData
        ? `${member.commits} commits de travail · ${member.pullRequests} PR · ${member.reviews} reviews`
        : member.category === 'development'
        ? `${member.commits} commits · ${member.pullRequests} Pull requests`
        : `${member.testsExecuted} tests exécutés · ${member.bugsFound} bugs détectés`;
      const loadValue = member.isRealData ? '—' : `${member.utilization} %`;
      const loadLabel = member.isRealData ? 'Indisponible' : member.loadStatus.label;
      const qualityValue = member.isRealData ? '—' : `${member.qualityRate} %`;
      const qualityDetail = member.isRealData ? 'Indisponible' : qualityLabel;
      return `
        <button type="button" class="team-focus-row ${attention.tone} ${member.loadStatus.key === 'overloaded' ? 'is-overloaded' : ''}" data-member-id="${member.memberId}" aria-label="Ouvrir la fiche de ${member.name}">
          <span class="team-focus-identity"><i class="team-member-avatar ${member.category}">${member.initials}</i><span><strong>${member.name}</strong><small>${member.role} · ${member.categoryLabel}</small><em>${activity}</em></span></span>
          <span class="team-focus-metric"><small>Livraison</small><strong>${member.deliveryRate} %</strong><em>${member.delivered} / ${member.assigned} ${member.unit}</em></span>
          <span class="team-focus-metric load ${member.loadStatus.key}"><small>Charge</small><strong>${loadValue}</strong><em>${loadLabel}</em></span>
          <span class="team-focus-metric"><small>Qualité</small><strong>${qualityValue}</strong><em>${qualityDetail}</em></span>
          <span class="team-focus-attention ${attention.tone}"><i>${icon(attention.iconName)}</i><span><strong>${attention.label}</strong><small>${attention.detail}</small></span></span>
          <i class="team-focus-arrow">${icon('arrowRight')}</i>
        </button>`;
    }).join('');

    return `<section class="team-focus-list"><div class="team-focus-list-head"><div><span>Vue unifiée</span><h3>Développeurs et Testeurs / QA</h3></div><p>${members.length} membre${members.length > 1 ? 's' : ''} · ${sprintCount} sprint${sprintCount > 1 ? 's' : ''}</p></div><div class="team-focus-columns" aria-hidden="true"><span>Membre</span><span>Livraison</span><span>Charge</span><span>Qualité</span><span>Statut</span><span></span></div><div class="team-focus-rows">${rows}</div></section>`;
  }

  function hydrateTeamIcons() {
    document.querySelector('.team-drawer .ticket-drawer-note')?.remove();
    const kpiIcons = ['users', 'activity', 'alert'];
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
      state.sort = 'attention';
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
      const jiraAssigneeCount = data?.source === 'jira' ? data.assignees?.length || 0 : 0;
      window.ViewStateService.render(container, 'empty', {
        title: jiraAssigneeCount ? 'Capacité de l’équipe indisponible' : 'Aucun membre dans l’équipe',
        message: jiraAssigneeCount
          ? `${jiraAssigneeCount} responsable${jiraAssigneeCount > 1 ? 's de tickets sont récupérés' : ' de ticket est récupéré'} depuis Jira, mais Jira ne fournit pas les rôles, capacités, commits ou métriques QA nécessaires à cette page.`
          : 'Les profils apparaîtront ici dès qu’une équipe sera associée au périmètre actif.',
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
    const realGitHubData = data.sources?.github === 'real';
    const scopeDescription = realGitHubData
      ? `Tickets Jira et contributions GitHub sur ${sprintCount === 1 ? selectedSprints[0]?.name || selectedSprintIds[0] : `${sprintCount} sprints sélectionnés`}.`
      : sprintCount === 1
        ? `Capacité, contributions et qualité sur ${selectedSprints[0]?.name || selectedSprintIds[0]}.`
        : `Vue consolidée de la capacité, des contributions et de la qualité sur les ${sprintCount} sprints sélectionnés.`;
    const members = buildMembers(data, selectedSprintIds, context);
    const visibleMembers = getFilteredMembers(members);
    const overloadedCount = visibleMembers.filter((member) => member.loadStatus.key === 'overloaded').length;
    const attentionCount = visibleMembers.filter((member) => getMemberAttention(member).tone !== 'stable').length;
    const capacityAvailable = data.capabilities?.teamCapacity !== false;
    const averageLoad = capacityAvailable && visibleMembers.length ? Math.round(sum(visibleMembers, 'utilization') / visibleMembers.length) : null;
    const averageLoadStatus = getLoadStatus(averageLoad);
    const averageLoadTone = averageLoadStatus.key === 'overloaded' ? 'critical' : averageLoadStatus.key === 'high' ? 'warning' : '';
    const selectedMember = members.find((member) => member.memberId === state.selectedMemberId);
    const activeFilters = (state.query ? 1 : 0) + (state.role !== 'all' ? 1 : 0) + (state.load !== 'all' ? 1 : 0);

    container.innerHTML = `
      <section class="module-page team-capacity-page">
        <div class="team-page-header"><div><span class="module-kicker">${selectedEpic?.key || 'Epic'} · ${context.platform === 'All' ? 'Global' : context.platform}</span><h2>${scopeTitle}</h2><p>${scopeDescription}</p></div><span class="team-health ${overloadedCount ? 'critical' : attentionCount ? 'warning' : ''}"><i></i>${overloadedCount ? 'Critique' : attentionCount ? 'À surveiller' : 'Stable'}</span></div>
        <div class="team-kpi-grid team-summary-grid"><article><span>Membres</span><strong>${visibleMembers.length}</strong><small>${visibleMembers.filter((member) => member.category === 'development').length} développeur${visibleMembers.filter((member) => member.category === 'development').length > 1 ? 's' : ''} · ${visibleMembers.filter((member) => member.category === 'qa').length} QA</small></article><article class="${averageLoadTone}"><span>Charge moyenne</span><strong>${capacityAvailable ? `${averageLoad} %` : '—'}</strong><small>${capacityAvailable ? `${averageLoadStatus.label} · capacité affectée` : 'Indisponible avec les sources actuelles'}</small></article><article class="${overloadedCount ? 'critical' : attentionCount ? 'warning' : ''}"><span>Alertes</span><strong>${attentionCount}</strong><small>membre${attentionCount > 1 ? 's' : ''} à examiner</small></article></div>
        <div class="team-filter-bar team-search-filters"><label class="ticket-search-field"><span aria-hidden="true">⌕</span><input id="team-search" type="search" placeholder="Rechercher un nom ou un rôle…" autocomplete="off"></label><select data-team-filter="role" aria-label="Filtrer par métier"><option value="all">Tous les métiers</option><option value="development" ${state.role === 'development' ? 'selected' : ''}>Développeurs</option><option value="qa" ${state.role === 'qa' ? 'selected' : ''}>Testeurs / QA</option></select><select data-team-filter="load" aria-label="Filtrer par charge" ${capacityAvailable ? '' : 'disabled'}><option value="all">${capacityAvailable ? 'Toutes les charges' : 'Charge indisponible'}</option><option value="overloaded" ${state.load === 'overloaded' ? 'selected' : ''}>Surcharge</option><option value="high" ${state.load === 'high' ? 'selected' : ''}>Charge élevée</option><option value="balanced" ${state.load === 'balanced' ? 'selected' : ''}>Équilibrée</option><option value="available" ${state.load === 'available' ? 'selected' : ''}>Disponible</option></select><select data-team-filter="sort" aria-label="Trier l’équipe"><option value="attention" ${state.sort === 'attention' ? 'selected' : ''}>Statut prioritaire</option><option value="delivery" ${state.sort === 'delivery' ? 'selected' : ''}>Livraison</option><option value="load" ${state.sort === 'load' ? 'selected' : ''} ${capacityAvailable ? '' : 'disabled'}>Charge</option><option value="quality" ${state.sort === 'quality' ? 'selected' : ''} ${data.capabilities?.teamQuality !== false ? '' : 'disabled'}>Qualité</option></select><button type="button" id="reset-team-filters" class="ticket-filter-reset">↺<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button></div>
        ${!visibleMembers.length ? window.ViewStateService.template('noResults', { compact: true, actionLabel: 'Réinitialiser les filtres', actionId: 'empty-reset-team-filters' }) : `
        ${createUnifiedTeamList(visibleMembers, sprintCount)}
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
      state.sort = 'attention';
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
