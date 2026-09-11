(function createNavigation() {
  const icon = (name, className = '') => window.IconService.render(name, className);
  let currentPage = 'dashboard';

  const pageDescriptions = Object.freeze({
    dashboard: 'Vue synthétique du sprint et de la performance de l’équipe',
    team: 'Contribution, qualité et capacité de toute l’équipe',
    analysis: 'Risques, comparaisons et recommandations utiles',
    settings: 'Seuils de pilotage et préférences des indicateurs',
  });

  const pageTitles = Object.freeze({
    dashboard: 'Tableau de bord',
    team: 'Équipe',
    analysis: 'Analyse',
    settings: 'Paramètres',
  });

  function renderSettingsPage() {
    const thresholds = window.KpiThresholdService.getThresholds();
    const persistence = window.KpiThresholdService.getPersistenceInfo();
    const sqlMode = persistence.mode === 'real';
    const persistenceBadge = sqlMode
      ? persistence.status === 'error' ? 'SQL indisponible' : 'Enregistré dans SQL Server'
      : 'Enregistré localement';
    const persistenceNote = sqlMode
      ? persistence.status === 'error'
        ? 'SQL Server est temporairement indisponible. Les derniers seuils chargés restent en mémoire et aucune fausse sauvegarde locale ne sera créée.'
        : 'Ces paramètres sont versionnés dans SQL Server pour le projet actif.'
      : 'Ces préférences restent sur cet appareil. Elles pourront être centralisées lorsque la base de données sera connectée.';
    const container = document.getElementById('page-content');
    container.innerHTML = `
      <section class="module-page settings-page page-enter">
        <header class="settings-page-header">
          <div><span class="module-kicker">Configuration</span><h2>Seuils de pilotage</h2><p>Adaptez les règles utilisées pour qualifier la santé du sprint et la charge de l’équipe.</p></div>
          <span class="settings-header-icon">${icon('sliders')}</span>
        </header>

        <div class="settings-layout">
          <form class="settings-threshold-panel" id="kpi-threshold-form" novalidate>
            <div class="settings-panel-heading"><div><span>Règles KPI</span><h3>Niveaux d’alerte</h3><p>Les changements s’appliquent immédiatement au Dashboard, à l’Équipe et à l’Analyse.</p></div><span class="settings-local-badge">${persistenceBadge}</span></div>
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
            <div class="settings-summary-note">${icon('info')}<p>${persistenceNote}</p></div>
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

    form.addEventListener('submit', async (event) => {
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
      try {
        await window.KpiThresholdService.update({
          completion: { riskBelow: completionRisk, targetAt: completionTarget },
          blockage: { criticalAbove: blockageCritical },
          reliability: { criticalBelow: reliabilityCritical, stableAt: reliabilityTarget },
          quality: { riskBelow: qualityRisk, targetAt: qualityTarget },
          load: { overloadedAbove: loadOverload },
        });
        showStatus('Seuils enregistrés et indicateurs recalculés.');
      } catch (error) {
        console.error('Impossible d’enregistrer les seuils KPI.', error);
        showStatus('Enregistrement impossible : SQL Server est indisponible.', 'error');
      }
    });

    document.getElementById('reset-kpi-thresholds').addEventListener('click', async () => {
      try {
        await window.KpiThresholdService.reset();
        showStatus('Valeurs par défaut restaurées.');
      } catch (error) {
        console.error('Impossible de restaurer les seuils KPI.', error);
        showStatus('Restauration impossible : SQL Server est indisponible.', 'error');
      }
    });
    form.querySelectorAll('input').forEach((input) => input.addEventListener('input', () => {
      errorElement.hidden = true;
    }));
  }

  function navigate(requestedPage, title) {
    const page = Object.hasOwn(pageTitles, requestedPage) ? requestedPage : 'dashboard';
    currentPage = page;

    document.querySelectorAll('.nav-item').forEach((item) => {
      const active = item.dataset.page === page;
      item.classList.toggle('active', active);
      item.setAttribute('aria-current', active ? 'page' : 'false');
    });

    document.getElementById('page-title').textContent = title || pageTitles[page];
    document.getElementById('page-subtitle').textContent = pageDescriptions[page];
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

    renderSettingsPage();
  }

  function initialize() {
    document.querySelectorAll('.nav-item').forEach((item) => {
      item.addEventListener('click', () => navigate(item.dataset.page, item.dataset.title));
    });
    window.addEventListener('app-context-change', () => navigate(currentPage));
    window.addEventListener('kpi-thresholds-change', () => navigate(currentPage));
    window.addEventListener('kpi-history-change', () => navigate(currentPage));
  }

  window.AppNavigation = Object.freeze({ initialize, navigate });
}());
