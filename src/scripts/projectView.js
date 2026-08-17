(function createProjectView() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let selectedProjectId = 'PRJ-CX';

  function formatDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
  }

  function getStatusTone(status) {
    return {
      'En bonne voie': 'healthy',
      'À surveiller': 'warning',
      'En préparation': 'info',
    }[status] || 'neutral';
  }

  function getRiskTone(level) {
    return {
      Critical: 'critical',
      High: 'high',
      Medium: 'medium',
      Low: 'low',
    }[level] || 'low';
  }

  function getRiskLabel(level) {
    return {
      Critical: 'Critique',
      High: 'Élevé',
      Medium: 'Modéré',
      Low: 'Faible',
    }[level] || level;
  }

  function createKpiCards(project) {
    const remainingPoints = Math.max(project.plannedPoints - project.deliveredPoints, 0);
    const cards = [
      ['storyPoints', 'green', 'Points livrés', project.deliveredPoints, `${project.plannedPoints} planifiés`, `${remainingPoints} points restants`],
      ['ticket', 'blue', 'Tickets ouverts', project.openTickets, 'Périmètre actif', 'éléments à traiter'],
      ['bug', 'red', 'Bugs ouverts', project.openBugs, project.openBugs > 3 ? 'Vigilance' : 'Maîtrisé', 'anomalies non clôturées'],
      ['blocked', 'orange', 'Blocages', project.blockers, project.blockers ? 'Action requise' : 'Aucun', 'dépendances critiques'],
      ['users', 'purple', 'Équipe mobilisée', project.members, 'Dev & QA', 'membres actifs'],
      ['repository', 'green', 'Dépôts associés', project.repositories.length, 'Dépôts suivis', 'repositories suivis'],
    ];
    return cards.map(([iconName, tone, label, value, chip, caption]) => `<article class="project-kpi-card"><div><span class="project-kpi-icon ${tone}">${icon(iconName)}</span><span class="project-kpi-chip">${chip}</span></div><span>${label}</span><strong>${value}</strong><p>${caption}</p></article>`).join('');
  }

  function createMilestones(project) {
    return project.milestones.map((milestone, index) => {
      const tone = milestone.status.toLowerCase();
      const statusLabel = { Done: 'Terminé', Current: 'En cours', Upcoming: 'À venir' }[milestone.status];
      return `<article class="project-milestone ${tone}"><div class="project-milestone-marker"><span>${milestone.status === 'Done' ? icon('check') : index + 1}</span></div><div><div class="project-milestone-head"><strong>${milestone.name}</strong><span class="${tone}">${statusLabel}</span></div><p>${milestone.detail}</p><time datetime="${milestone.date}">${formatDate(milestone.date)}</time></div></article>`;
    }).join('');
  }

  function createTeam(project, data) {
    const allMembers = [...data.developers, ...data.testers];
    const tones = ['', 'blue', 'purple', 'orange'];
    return project.team.map((memberName, index) => {
      const member = allMembers.find((item) => item.name === memberName);
      if (!member) return '';
      const contribution = member.commits !== undefined ? `${member.deliveredPoints} pts · ${member.commits} commits` : `${member.testsExecuted} tests · ${member.successRate}% succès`;
      return `<div class="project-team-row"><span class="project-team-avatar ${tones[index % tones.length]}">${member.initials}</span><div><strong>${member.name}</strong><span>${member.role}</span></div><small>${contribution}</small></div>`;
    }).join('');
  }

  function createRepositories(project, data) {
    return project.repositories.map((repositoryName, index) => {
      const repository = data.repositories.find((item) => item.name === repositoryName);
      const commits = repository?.commits ?? (24 + (index * 9));
      const pullRequests = repository?.openPullRequests ?? (index % 3);
      const coverage = repository?.coverage ?? (82 + (index * 3));
      return `<div class="project-repository-row"><span class="project-repository-icon">${icon('repository')}</span><div><strong>${repositoryName}</strong><span>${repository?.language || 'JavaScript'} · branche main</span></div><div><strong>${commits}</strong><span>commits</span></div><div><strong>${pullRequests}</strong><span>PR actives</span></div><span class="project-coverage ${coverage < 85 ? 'warning' : ''}">${coverage}% couverture</span></div>`;
    }).join('');
  }

  function createRisks(project) {
    return project.risks.map((risk) => {
      const tone = getRiskTone(risk.level);
      return `<article class="project-risk ${tone}"><span class="project-risk-level ${tone}">${getRiskLabel(risk.level)}</span><div><strong>${risk.title}</strong><p>${risk.detail}</p></div><span class="project-risk-arrow">${icon('arrowRight')}</span></article>`;
    }).join('');
  }

  function createProgressRing(project) {
    const circumference = 302;
    const filled = Math.round((project.progress / 100) * circumference);
    return `<div class="project-progress-ring"><svg viewBox="0 0 120 120" role="img" aria-label="Progression ${project.progress}%"><circle class="project-progress-track" cx="60" cy="60" r="48"></circle><circle class="project-progress-value" cx="60" cy="60" r="48" stroke-dasharray="${filled} ${circumference - filled}"></circle></svg><div><strong>${project.progress}%</strong><span>progression</span></div></div>`;
  }

  function createPlatformTracking(project) {
    const web = project.sprintPlatforms.Web;
    const mobile = project.sprintPlatforms.Mobile;
    const global = {
      plannedPoints: web.plannedPoints + mobile.plannedPoints,
      deliveredPoints: web.deliveredPoints + mobile.deliveredPoints,
      totalTickets: web.totalTickets + mobile.totalTickets,
    };
    const cards = [
      ['global', 'Global', 'globe', global],
      ['web', 'Web', 'web', web],
      ['mobile', 'Mobile', 'mobile', mobile],
    ];

    return `
      <section class="project-platform-section">
        <div class="project-section-heading"><div><span>Sprint courant · ${project.currentSprint}</span><h3>Progression par plateforme</h3></div><p>Vue consolidée puis détail Web et Mobile du même périmètre.</p></div>
        <div class="project-platform-grid">
          ${cards.map(([tone, label, iconName, metrics]) => {
            const progress = metrics.plannedPoints ? Math.round((metrics.deliveredPoints / metrics.plannedPoints) * 100) : 0;
            return `<article class="project-platform-card ${tone}"><div class="project-platform-card-head"><span>${icon(iconName)}</span><div><small>Plateforme</small><h4>${label}</h4></div><strong>${progress}%</strong></div><progress max="100" value="${progress}">${progress}%</progress><div><span><small>Points</small><strong>${metrics.deliveredPoints}/${metrics.plannedPoints}</strong></span><span><small>Tickets</small><strong>${metrics.totalTickets}</strong></span><span><small>Restants</small><strong>${metrics.plannedPoints - metrics.deliveredPoints}</strong></span></div></article>`;
          }).join('')}
        </div>
      </section>`;
  }

  function bindEvents() {
    document.getElementById('project-selector')?.addEventListener('change', (event) => {
      selectedProjectId = event.target.value;
      render();
    });

    document.querySelectorAll('[data-project-go]').forEach((button) => {
      button.addEventListener('click', () => {
        window.AppNavigation.navigate(button.dataset.projectGo);
      });
    });
  }

  function render() {
    const data = window.FakeDataService.getDashboardData();
    const projects = data.projects;
    const project = projects.find((item) => item.id === selectedProjectId) || projects[0];
    selectedProjectId = project.id;
    const statusTone = getStatusTone(project.status);
    const projectOptions = projects.map((item) => `<option value="${item.id}" ${item.id === project.id ? 'selected' : ''}>${item.key} · ${item.name}</option>`).join('');
    const completionRate = Math.round((project.deliveredPoints / project.plannedPoints) * 100);

    document.getElementById('page-content').innerHTML = `
      <section class="module-page project-page page-enter">
        <header class="project-page-header">
          <div><span class="module-kicker">Portefeuille projets</span><h2>Vue projet</h2><p>Centralisez la progression, les responsabilités et les risques de chaque initiative.</p></div>
          <label class="project-selector"><span>Projet sélectionné</span><select id="project-selector">${projectOptions}</select></label>
        </header>

        <article class="project-hero">
          <div class="project-hero-copy">
            <div class="project-hero-badges"><span class="project-key">${project.key}</span><span class="project-status ${statusTone}"><i></i>${project.status}</span></div>
            <h3>${project.name}</h3><p>${project.description}</p>
            <div class="project-meta"><div><span>Responsable</span><strong>${project.owner}</strong></div><div><span>Lead technique</span><strong>${project.technicalLead}</strong></div><div><span>Sponsor</span><strong>${project.sponsor}</strong></div></div>
          </div>
          <div class="project-hero-period"><span>Planning du projet</span><strong>${formatDate(project.startDate)} — ${formatDate(project.endDate)}</strong><div><span>Début</span><progress max="100" value="${project.progress}">${project.progress}%</progress><span>Livraison</span></div><small>Sprint courant · ${project.currentSprint}</small></div>
          <div class="project-hero-progress">${createProgressRing(project)}<span class="project-health-score">Santé projet <strong>${project.healthScore}/100</strong></span></div>
        </article>

        <div class="project-section-heading"><div><span>Indicateurs clés</span><h3>Situation actuelle</h3></div><p>Vue consolidée du projet sélectionné.</p></div>
        <div class="project-kpi-grid">${createKpiCards(project)}</div>
        ${createPlatformTracking(project)}

        <div class="project-primary-grid">
          <article class="project-panel project-roadmap-panel"><div class="project-panel-heading"><div><span>Feuille de route</span><h3>Jalons du projet</h3><p>Étapes structurantes et prochaines échéances</p></div><span class="project-panel-chip">${project.milestones.filter((item) => item.status === 'Done').length}/${project.milestones.length} terminés</span></div><div class="project-milestones">${createMilestones(project)}</div></article>
          <article class="project-panel project-delivery-panel"><div class="project-panel-heading"><div><span>Pilotage</span><h3>Performance de livraison</h3><p>Lecture du périmètre actuellement engagé</p></div><button type="button" data-project-go="sprints">Voir les sprints ${icon('arrowRight')}</button></div><div class="project-delivery-summary"><div><span>Story points</span><strong>${project.deliveredPoints} / ${project.plannedPoints}</strong><progress max="${project.plannedPoints}" value="${project.deliveredPoints}">${completionRate}%</progress><small>${completionRate}% du périmètre livré</small></div><div class="project-delivery-stats"><article><span>Tickets ouverts</span><strong>${project.openTickets}</strong></article><article><span>Bugs</span><strong>${project.openBugs}</strong></article><article class="${project.blockers ? 'warning' : ''}"><span>Blocages</span><strong>${project.blockers}</strong></article></div><div class="project-next-step"><span>Prochaine échéance</span><strong>${project.milestones.find((item) => item.status === 'Current')?.name || project.milestones.at(-1).name}</strong><small>${formatDate(project.milestones.find((item) => item.status === 'Current')?.date || project.endDate)}</small></div></div></article>
        </div>

        <div class="project-secondary-grid">
          <article class="project-panel"><div class="project-panel-heading"><div><span>Gouvernance</span><h3>Équipe mobilisée</h3><p>${project.members} membres affectés au projet</p></div><button type="button" data-project-go="developers">Voir l’équipe ${icon('arrowRight')}</button></div><div class="project-team-list">${createTeam(project, data)}</div></article>
          <article class="project-panel"><div class="project-panel-heading"><div><span>Code & qualité</span><h3>Dépôts associés</h3><p>Activité technique et couverture</p></div><button type="button" data-project-go="github">Voir GitHub ${icon('arrowRight')}</button></div><div class="project-repository-list">${createRepositories(project, data)}</div></article>
        </div>

        <article class="project-panel project-risks-panel"><div class="project-panel-heading"><div><span>Risques & dépendances</span><h3>Points de vigilance</h3><p>Éléments susceptibles d’affecter les objectifs ou les échéances</p></div></div><div class="project-risk-list">${createRisks(project)}</div></article>

      </section>`;

    bindEvents();
  }

  window.ProjectView = Object.freeze({ render });
}());
