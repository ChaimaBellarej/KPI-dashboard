(function createViewStateService() {
  const icon = (name) => window.IconService.render(name);
  const defaults = {
    loading: { icon: 'refresh', title: 'Chargement en cours', message: 'Les indicateurs sont en cours de préparation.' },
    empty: { icon: 'info', title: 'Aucune donnée disponible', message: 'Aucune donnée ne permet de calculer les indicateurs pour le moment.' },
    error: { icon: 'alert', title: 'Impossible d’afficher cette page', message: 'Une erreur est survenue pendant le calcul des indicateurs.' },
    noResults: { icon: 'search', title: 'Aucun résultat', message: 'Aucun élément ne correspond aux filtres sélectionnés.' },
  };

  function template(type, options = {}) {
    const content = { ...defaults[type], ...options };
    const action = content.actionLabel
      ? `<button type="button" class="view-state-action" ${content.actionId ? `id="${content.actionId}"` : ''}>${icon('reset')}${content.actionLabel}</button>`
      : '';
    return `<div class="view-state view-state-${type} ${content.compact ? 'compact' : ''}" role="${type === 'error' ? 'alert' : 'status'}"><span class="view-state-icon">${icon(content.icon)}</span><div><strong>${content.title}</strong><p>${content.message}</p>${action}</div></div>`;
  }

  function render(container, type, options = {}) {
    if (!container) return;
    container.innerHTML = template(type, options);
  }

  function setLoading(container, active, options = {}) {
    if (!container) return;
    container.setAttribute('aria-busy', String(active));
    container.querySelector(':scope > .view-state-overlay')?.remove();
    if (!active) return;
    const overlay = document.createElement('div');
    overlay.className = 'view-state-overlay';
    overlay.innerHTML = template('loading', { compact: true, ...options });
    container.prepend(overlay);
  }

  window.ViewStateService = Object.freeze({ template, render, setLoading });
}());
