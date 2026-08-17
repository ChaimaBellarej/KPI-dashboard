(function createGithubView() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let searchTimer = null;
  const state = {
    query: '',
    repository: 'all',
    author: 'all',
    status: 'all',
    sortKey: 'updatedAt',
    sortDirection: 'desc',
    selectedPullRequestId: null,
  };

  function formatDate(value) {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
  }

  function getStatusTone(status) {
    return { Open: 'open', Review: 'review', Merged: 'merged', Draft: 'draft' }[status] || 'open';
  }

  function getChecksTone(checks) {
    return { Passed: 'passed', Failed: 'failed', Pending: 'pending' }[checks] || 'pending';
  }

  function getChecksLabel(checks) {
    return { Passed: 'Validés', Failed: 'Échec', Pending: 'En attente' }[checks] || checks;
  }

  function getFilteredPullRequests(pullRequests) {
    const query = state.query.trim().toLowerCase();
    const filtered = pullRequests.filter((pullRequest) => {
      const text = `#${pullRequest.id} ${pullRequest.title} ${pullRequest.author} ${pullRequest.repository} ${pullRequest.sourceBranch}`.toLowerCase();
      return (!query || text.includes(query))
        && (state.repository === 'all' || pullRequest.repository === state.repository)
        && (state.author === 'all' || pullRequest.author === state.author)
        && (state.status === 'all' || pullRequest.status === state.status);
    });

    return filtered.sort((first, second) => {
      let firstValue = first[state.sortKey];
      let secondValue = second[state.sortKey];
      if (state.sortKey === 'changes') {
        firstValue = first.additions + first.deletions;
        secondValue = second.additions + second.deletions;
      }
      if (['reviews', 'firstReviewHours'].includes(state.sortKey)) {
        firstValue = Number(firstValue ?? Number.MAX_SAFE_INTEGER);
        secondValue = Number(secondValue ?? Number.MAX_SAFE_INTEGER);
      }
      const comparison = typeof firstValue === 'number'
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), 'fr');
      return state.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  function createSortButton(label, key) {
    const active = state.sortKey === key;
    const direction = active ? (state.sortDirection === 'asc' ? '↑' : '↓') : '↕';
    return `<button class="ticket-sort ${active ? 'active' : ''}" type="button" data-pr-sort="${key}">${label}<span aria-hidden="true">${direction}</span></button>`;
  }

  function createActivityChart(activity) {
    const maxCommits = Math.max(...activity.map((item) => item.commits), 1);
    const maxPullRequests = Math.max(...activity.flatMap((item) => [item.opened, item.merged]), 1);
    const spacing = 510 / (activity.length - 1);
    const openedPoints = activity.map((item, index) => `${45 + (index * spacing)},${132 - ((item.opened / maxPullRequests) * 82)}`).join(' ');
    const mergedPoints = activity.map((item, index) => `${45 + (index * spacing)},${132 - ((item.merged / maxPullRequests) * 82)}`).join(' ');
    const bars = activity.map((item, index) => {
      const height = (item.commits / maxCommits) * 96;
      const x = 34 + (index * spacing);
      const label = index % 2 === 0 || index === activity.length - 1 ? `<text class="chart-label" x="${x + 11}" y="157">${item.label}</text>` : '';
      return `<rect class="github-commit-bar" x="${x}" y="${140 - height}" width="22" height="${height}" rx="4"><title>${item.commits} commits</title></rect>${label}`;
    }).join('');
    const lines = [44, 76, 108, 140].map((y) => `<line x1="34" y1="${y}" x2="570" y2="${y}"></line>`).join('');
    return `<div class="github-chart-wrap"><svg class="github-activity-chart" viewBox="0 0 600 168" role="img" aria-label="Activité GitHub sur dix jours"><g class="chart-grid">${lines}</g>${bars}<polyline class="github-pr-line opened" points="${openedPoints}"></polyline><polyline class="github-pr-line merged" points="${mergedPoints}"></polyline></svg><div class="chart-legend github-legend"><span><i class="commits"></i>Commits</span><span><i class="opened"></i>PR ouvertes</span><span><i class="merged"></i>PR fusionnées</span></div></div>`;
  }

  function createGithubAlerts(pullRequests) {
    const withoutReview = pullRequests.find((pullRequest) => pullRequest.status !== 'Draft' && pullRequest.status !== 'Merged' && pullRequest.reviewers.length === 0);
    const failedChecks = pullRequests.find((pullRequest) => pullRequest.checks === 'Failed');
    const oversized = pullRequests.filter((pullRequest) => pullRequest.additions + pullRequest.deletions > 500).sort((first, second) => (second.additions + second.deletions) - (first.additions + first.deletions))[0];
    const alerts = [
      withoutReview && { pullRequest: withoutReview, tone: 'warning', title: `#${withoutReview.id} sans reviewer`, detail: 'Aucune première revue enregistrée.' },
      failedChecks && { pullRequest: failedChecks, tone: 'critical', title: `CI en échec sur #${failedChecks.id}`, detail: 'Un contrôle doit être corrigé avant fusion.' },
      oversized && { pullRequest: oversized, tone: 'info', title: `#${oversized.id} est volumineuse`, detail: `${oversized.additions + oversized.deletions} lignes modifiées à examiner.` },
    ].filter(Boolean);
    return alerts.map((alert) => `<button type="button" class="github-alert ${alert.tone}" data-pr-id="${alert.pullRequest.id}"><span aria-hidden="true">${icon(alert.tone === 'critical' ? 'alert' : alert.tone === 'warning' ? 'users' : 'velocity')}</span><div><strong>${alert.title}</strong><p>${alert.detail}</p></div><i>${icon('arrowRight')}</i></button>`).join('');
  }

  function createPullRequestDrawer(pullRequest) {
    if (!pullRequest) return '';
    const totalChanges = pullRequest.additions + pullRequest.deletions;
    const reviewers = pullRequest.reviewers.length ? pullRequest.reviewers.map((reviewer) => `<span>${reviewer}</span>`).join('') : '<em>Aucun reviewer assigné</em>';
    const warnings = [
      totalChanges > 500 ? 'Pull request volumineuse' : null,
      pullRequest.checks === 'Failed' ? 'Contrôles CI en échec' : null,
      pullRequest.status !== 'Draft' && pullRequest.status !== 'Merged' && !pullRequest.reviewers.length ? 'Revue manquante' : null,
    ].filter(Boolean);
    return `<div class="ticket-drawer-backdrop" id="github-drawer-backdrop"><aside class="ticket-drawer github-drawer" role="dialog" aria-modal="true" aria-labelledby="github-drawer-title"><div class="ticket-drawer-header"><div><span class="github-pr-status ${getStatusTone(pullRequest.status)}">${pullRequest.status}</span><strong>#${pullRequest.id}</strong></div><button type="button" id="close-github-drawer" aria-label="Fermer la pull request">${icon('close')}</button></div><div class="ticket-drawer-content"><span class="github-repository">${pullRequest.repository}</span><h2 id="github-drawer-title">${pullRequest.title}</h2><p class="ticket-description">${pullRequest.description}</p><div class="github-branch"><span>${pullRequest.sourceBranch}</span><i>${icon('arrowRight')}</i><span>${pullRequest.targetBranch}</span></div>${warnings.length ? `<div class="github-warning-list">${warnings.map((warning) => `<span>${icon('alert')} ${warning}</span>`).join('')}</div>` : ''}<div class="ticket-detail-grid"><div><span>Auteur</span><strong>${pullRequest.author}</strong></div><div><span>Contrôles</span><strong class="github-check ${getChecksTone(pullRequest.checks)}">${getChecksLabel(pullRequest.checks)}</strong></div><div><span>Ajouts</span><strong class="github-additions">+${pullRequest.additions}</strong></div><div><span>Suppressions</span><strong class="github-deletions">−${pullRequest.deletions}</strong></div><div><span>Commentaires</span><strong>${pullRequest.comments}</strong></div><div><span>Revues</span><strong>${pullRequest.reviews}</strong></div><div><span>Première revue</span><strong>${pullRequest.firstReviewHours === null ? 'En attente' : `${pullRequest.firstReviewHours} h`}</strong></div><div><span>Délai de fusion</span><strong>${pullRequest.mergeHours === null ? 'Non fusionnée' : `${pullRequest.mergeHours} h`}</strong></div><div><span>Créée le</span><strong>${formatDate(pullRequest.createdAt)}</strong></div><div><span>Mise à jour</span><strong>${formatDate(pullRequest.updatedAt)}</strong></div></div><div class="github-reviewers"><span>Reviewers</span><div>${reviewers}</div></div><div class="ticket-drawer-note"><span aria-hidden="true">${icon('info')}</span><p>Données GitHub simulées localement. Aucun token ni appel API n’est utilisé.</p></div></div></aside></div>`;
  }

  function hydrateGithubIcons() {
    document.querySelector('.github-data-state')?.remove();
    document.querySelector('.github-drawer .ticket-drawer-note')?.remove();
    const kicker = document.querySelector('.github-page-header .module-kicker');
    if (kicker) kicker.textContent = 'Code & collaboration';
    const reviewCaption = document.querySelector('.github-kpi-grid article:nth-child(4) small');
    if (reviewCaption) reviewCaption.textContent = 'délai moyen de première revue';
    const kpiIcons = ['commits', 'pullRequest', 'percentage', 'clock'];
    document.querySelectorAll('.github-kpi-grid article').forEach((card, index) => {
      if (!card.querySelector('.github-kpi-icon')) card.insertAdjacentHTML('afterbegin', `<span class="github-kpi-icon">${icon(kpiIcons[index])}</span>`);
    });
    const searchHolder = document.querySelector('.github-filter-bar .ticket-search-field > span');
    if (searchHolder) searchHolder.innerHTML = icon('search');
    const resetButton = document.getElementById('reset-github-filters');
    if (resetButton?.firstChild?.nodeType === Node.TEXT_NODE) resetButton.firstChild.textContent = '';
    if (resetButton && !resetButton.querySelector(':scope > .app-icon')) resetButton.insertAdjacentHTML('afterbegin', icon('reset'));
    const emptyIcon = document.querySelector('.github-table-panel .tickets-empty-row span');
    if (emptyIcon) emptyIcon.innerHTML = icon('pullRequest');
  }

  function bindEvents() {
    const searchInput = document.getElementById('github-search');
    searchInput?.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = searchInput.value;
        render(true);
      }, 160);
    });
    document.querySelectorAll('[data-github-filter]').forEach((field) => {
      field.addEventListener('change', () => {
        state[field.dataset.githubFilter] = field.value;
        render();
      });
    });
    document.querySelectorAll('[data-pr-sort]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.prSort;
        if (state.sortKey === key) state.sortDirection = state.sortDirection === 'asc' ? 'desc' : 'asc';
        else {
          state.sortKey = key;
          state.sortDirection = key === 'updatedAt' ? 'desc' : 'asc';
        }
        render();
      });
    });
    document.querySelectorAll('[data-pr-id]').forEach((element) => {
      const openPullRequest = () => {
        state.selectedPullRequestId = Number(element.dataset.prId);
        render();
      };
      element.addEventListener('click', openPullRequest);
      if (element.matches('tr')) {
        element.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPullRequest();
          }
        });
      }
    });
    document.getElementById('reset-github-filters')?.addEventListener('click', () => {
      state.query = '';
      state.repository = 'all';
      state.author = 'all';
      state.status = 'all';
      render();
    });
    document.getElementById('close-github-drawer')?.addEventListener('click', () => {
      state.selectedPullRequestId = null;
      render();
    });
    document.getElementById('github-drawer-backdrop')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        state.selectedPullRequestId = null;
        render();
      }
    });
  }

  function render(focusSearch = false) {
    const data = window.FakeDataService.getGithubActivity();
    const filteredPullRequests = getFilteredPullRequests(data.pullRequests);
    const selectedPullRequest = data.pullRequests.find((pullRequest) => pullRequest.id === state.selectedPullRequestId);
    const totalCommits = data.repositories.reduce((total, repository) => total + repository.commits, 0);
    const mergedPullRequests = data.pullRequests.filter((pullRequest) => pullRequest.status === 'Merged');
    const activePullRequests = data.pullRequests.filter((pullRequest) => ['Open', 'Review'].includes(pullRequest.status));
    const reviewedPullRequests = data.pullRequests.filter((pullRequest) => pullRequest.firstReviewHours !== null);
    const averageFirstReview = Math.round(reviewedPullRequests.reduce((total, pullRequest) => total + pullRequest.firstReviewHours, 0) / reviewedPullRequests.length);
    const repositories = [...new Set(data.pullRequests.map((pullRequest) => pullRequest.repository))].sort();
    const authors = [...new Set(data.pullRequests.map((pullRequest) => pullRequest.author))].sort((first, second) => first.localeCompare(second, 'fr'));
    const activeFilters = (state.repository !== 'all' ? 1 : 0) + (state.author !== 'all' ? 1 : 0) + (state.status !== 'all' ? 1 : 0) + (state.query ? 1 : 0);
    const repositoryOptions = repositories.map((repository) => `<option value="${repository}" ${state.repository === repository ? 'selected' : ''}>${repository}</option>`).join('');
    const authorOptions = authors.map((author) => `<option value="${author}" ${state.author === author ? 'selected' : ''}>${author}</option>`).join('');
    const rows = filteredPullRequests.map((pullRequest) => `<tr class="ticket-row github-pr-row" data-pr-id="${pullRequest.id}" tabindex="0" aria-label="Ouvrir la pull request ${pullRequest.id}"><td><div class="github-pr-summary"><strong>#${pullRequest.id} · ${pullRequest.title}</strong><small>${pullRequest.sourceBranch} → ${pullRequest.targetBranch}</small></div></td><td><span class="github-repo-badge">${pullRequest.repository}</span></td><td><span class="ticket-assignee"><i>${pullRequest.author.split(' ').map((part) => part[0]).join('')}</i>${pullRequest.author}</span></td><td><span class="github-pr-status ${getStatusTone(pullRequest.status)}">${pullRequest.status}</span></td><td><span class="github-review-count ${pullRequest.reviews ? '' : 'empty'}">${pullRequest.reviews}</span></td><td><span class="github-changes"><i>+${pullRequest.additions}</i><b>−${pullRequest.deletions}</b></span></td><td><span class="github-check ${getChecksTone(pullRequest.checks)}">${getChecksLabel(pullRequest.checks)}</span></td><td>${formatDate(pullRequest.updatedAt)}</td></tr>`).join('');

    document.getElementById('page-content').innerHTML = `<section class="module-page github-page"><div class="github-page-header"><div><span class="module-kicker">Données GitHub simulées</span><h2>GitHub & Pull Requests</h2><p>Analysez l’activité de code, les revues et la santé des pull requests.</p></div><span class="github-data-state"><i></i>Mode démonstration</span></div><div class="github-kpi-grid"><article><span>Commits du sprint</span><strong>${totalCommits}</strong><small>${data.repositories.length} dépôts suivis</small></article><article><span>PR actives</span><strong>${activePullRequests.length}</strong><small>ouvertes ou en revue</small></article><article><span>Taux de fusion</span><strong>${Math.round((mergedPullRequests.length / data.pullRequests.length) * 100)} %</strong><small>${mergedPullRequests.length} PR fusionnées</small></article><article><span>Première revue</span><strong>${averageFirstReview} h</strong><small>délai moyen simulé</small></article></div><div class="github-insights-grid"><article class="panel"><div class="panel-heading"><div><h3>Activité GitHub</h3><p>Commits et pull requests sur dix jours</p></div><span class="panel-chip">${totalCommits} commits</span></div>${createActivityChart(data.dailyActivity)}</article><article class="panel"><div class="panel-heading"><div><h3>Alertes de revue</h3><p>Éléments nécessitant une action</p></div><span class="alert-count">3</span></div><div class="github-alerts-list">${createGithubAlerts(data.pullRequests)}</div></article></div><div class="github-filter-bar"><label class="ticket-search-field"><span aria-hidden="true">⌕</span><input id="github-search" type="search" placeholder="Rechercher une PR, une branche, un auteur…" autocomplete="off"></label><select data-github-filter="repository" aria-label="Filtrer par dépôt"><option value="all">Tous les dépôts</option>${repositoryOptions}</select><select data-github-filter="author" aria-label="Filtrer par auteur"><option value="all">Tous les auteurs</option>${authorOptions}</select><select data-github-filter="status" aria-label="Filtrer par statut"><option value="all">Tous les statuts</option><option value="Open" ${state.status === 'Open' ? 'selected' : ''}>Open</option><option value="Review" ${state.status === 'Review' ? 'selected' : ''}>Review</option><option value="Merged" ${state.status === 'Merged' ? 'selected' : ''}>Merged</option><option value="Draft" ${state.status === 'Draft' ? 'selected' : ''}>Draft</option></select><button type="button" id="reset-github-filters" class="ticket-filter-reset">↺<span>Réinitialiser</span>${activeFilters ? `<i>${activeFilters}</i>` : ''}</button></div><article class="tickets-table-panel github-table-panel"><div class="tickets-table-meta"><p><strong>${filteredPullRequests.length}</strong> pull request${filteredPullRequests.length > 1 ? 's' : ''}</p><span>Cliquez sur une ligne pour consulter la revue</span></div><div class="table-wrap"><table class="tickets-table github-pr-table"><thead><tr><th>${createSortButton('Pull request', 'title')}</th><th>${createSortButton('Dépôt', 'repository')}</th><th>${createSortButton('Auteur', 'author')}</th><th>${createSortButton('Statut', 'status')}</th><th>${createSortButton('Revues', 'reviews')}</th><th>${createSortButton('Modifications', 'changes')}</th><th>${createSortButton('Contrôles', 'checks')}</th><th>${createSortButton('Mise à jour', 'updatedAt')}</th></tr></thead><tbody>${rows || '<tr class="tickets-empty-row"><td colspan="8"><span>⑂</span><strong>Aucune pull request trouvée</strong><p>Modifiez ou réinitialisez les filtres.</p></td></tr>'}</tbody></table></div></article></section>${createPullRequestDrawer(selectedPullRequest)}`;
    hydrateGithubIcons();

    const searchInput = document.getElementById('github-search');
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
    if (event.key === 'Escape' && state.selectedPullRequestId) {
      state.selectedPullRequestId = null;
      render();
    }
  });

  window.GithubView = Object.freeze({ render });
}());
