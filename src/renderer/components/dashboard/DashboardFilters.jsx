import AppIcon from '../AppIcon';

const scopes = Object.freeze([
  Object.freeze({ id: 'All', label: 'Global' }),
  Object.freeze({ id: 'Web', label: 'Web' }),
  Object.freeze({ id: 'Mobile', label: 'Mobile' }),
]);

function DashboardFilters({
  epics,
  sprints,
  context,
  onEpicChange,
  onSprintToggle,
  onScopeChange,
  onReset,
  onRefresh,
  refreshing,
  onExport,
  exporting,
  exportDisabled,
  exportTitle,
}) {
  return (
    <section className="react-context-filter-panel react-dashboard-filters" aria-labelledby="react-dashboard-filters-title">
      <div className="react-context-filter-header react-dashboard-filters__heading">
        <div className="react-context-filter-title"><span>Contexte</span><h2 id="react-dashboard-filters-title">Filtres de pilotage</h2></div>
        <div className="react-context-filter-actions react-dashboard-filters__actions">
          <button type="button" disabled={refreshing} onClick={onReset}>Réinitialiser</button>
          <button className="primary" type="button" disabled={refreshing} onClick={onRefresh}>
            <AppIcon name="refresh" size={15} className={refreshing ? 'is-spinning' : ''} />
            <span>{refreshing ? 'Actualisation…' : 'Actualiser'}</span>
          </button>
          <button
            className="report"
            type="button"
            disabled={refreshing || exporting || exportDisabled}
            title={exportTitle || 'Exporter le rapport du sprint en PDF'}
            onClick={onExport}
          >
            <AppIcon name="download" size={15} />
            <span>{exporting ? 'Génération…' : 'Exporter PDF'}</span>
          </button>
        </div>
      </div>
      <div className="react-context-filter-grid react-dashboard-filter-grid">
        <label className="react-context-filter-field react-dashboard-filter-field">
          <span>Epic</span>
          <select value={context.epicId} disabled={refreshing} onChange={(event) => onEpicChange(event.target.value)}>
            {epics.map((epic) => <option value={epic.id} key={epic.id}>{epic.key || epic.id} · {epic.name}</option>)}
          </select>
        </label>
        <fieldset className="react-context-filter-field react-context-filter-sprints react-dashboard-filter-field react-dashboard-sprints">
          <legend>Sprints</legend>
          <div>
            {sprints.map((sprint) => {
              const checked = context.sprintIds.includes(String(sprint.id));
              return (
                <label key={sprint.id}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={refreshing || (checked && context.sprintIds.length === 1)}
                    onChange={() => onSprintToggle(sprint.id)}
                  />
                  <span>{sprint.name || sprint.id}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="react-context-filter-field react-context-filter-scopes react-dashboard-filter-field react-dashboard-scopes">
          <legend>Périmètre</legend>
          <div>
            {scopes.map((scope) => (
              <button
                type="button"
                disabled={refreshing}
                className={context.scope === scope.id ? 'active' : ''}
                aria-pressed={context.scope === scope.id}
                key={scope.id}
                onClick={() => onScopeChange(scope.id)}
              >
                {scope.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}

export default DashboardFilters;
