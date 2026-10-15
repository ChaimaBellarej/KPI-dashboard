import AppIcon from '../AppIcon';

const scopes = Object.freeze([
  Object.freeze({ id: 'All', label: 'Global' }),
  Object.freeze({ id: 'Web', label: 'Web' }),
  Object.freeze({ id: 'Mobile', label: 'Mobile' }),
]);

const actionLayout = 'tw-button min-h-[30px] inline-flex items-center justify-center gap-[7px] px-control border rounded-control font-sans text-button font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-[0.62]';
const resetButton = `${actionLayout} border-border bg-[#fbfcfa] text-muted enabled:hover:border-[#cfe5bd] enabled:hover:bg-brand-soft enabled:hover:text-[#397708]`;
const refreshButton = `${actionLayout} border-[#bddd9f] bg-brand-soft text-[#397708] enabled:hover:border-[#cfe5bd]`;
const reportButton = `${actionLayout} border-[#d6dfcf] bg-surface text-[#315f12] enabled:hover:border-[#9bcb76] enabled:hover:bg-[#f3faed] enabled:hover:text-[#397708]`;
const contextSelect = 'w-full !h-[30px] min-w-0 py-0 pr-[28px] pl-[9px] overflow-hidden border border-border rounded-[8px] outline-none bg-surface !text-muted font-sans !text-[11px] !font-bold !leading-none text-ellipsis whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-[190ms] focus:border-brand focus:shadow-[0_0_0_3px_rgba(100,195,9,0.1)] [&>option]:font-sans [&>option]:!text-[11px] [&>option]:!font-bold';
const sprintInput = 'peer absolute w-px h-px m-0 overflow-hidden opacity-0 pointer-events-none [clip-path:inset(50%)] whitespace-nowrap';
const sprintOption = 'min-h-[30px] max-w-full inline-flex items-center px-[9px] border rounded-compact text-secondary font-[650] leading-[1.2] transition-[background-color,border-color,color,box-shadow] duration-[190ms] peer-focus-visible:outline-2 peer-focus-visible:outline-brand peer-focus-visible:outline-offset-2 peer-disabled:cursor-default';
const unselectedSprintOption = 'border-border bg-surface text-muted';
const selectedSprintOption = 'border-[#cfe5bd] bg-brand-soft text-[#397708]';
const scopeButton = 'tw-button min-h-[27px] py-0 px-[7px] border-0 rounded-[7px] font-sans text-label font-bold cursor-pointer transition-[background-color,border-color,color,box-shadow] duration-[190ms]';
const unselectedScopeButton = 'bg-transparent text-muted';
const selectedScopeButton = 'bg-brand-soft text-[#397708]';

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
    <div className="react-sticky-filters">
    <section className="react-context-filter-panel react-dashboard-filters" aria-labelledby="react-dashboard-filters-title">
      <div className="react-context-filter-header react-dashboard-filters__heading">
        <div className="react-context-filter-title"><span>Contexte</span><h2 id="react-dashboard-filters-title">Filtres de pilotage</h2></div>
        <div className="react-context-filter-actions react-dashboard-filters__actions">
          <button className={resetButton} type="button" disabled={refreshing} onClick={onReset}>Réinitialiser</button>
          <button className={refreshButton} type="button" disabled={refreshing} onClick={onRefresh}>
            <AppIcon name="refresh" size={15} className={refreshing ? 'is-spinning' : ''} />
            <span>{refreshing ? 'Actualisation…' : 'Actualiser'}</span>
          </button>
          <button
            className={reportButton}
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
          <select className={contextSelect} value={context.epicId} disabled={refreshing} onChange={(event) => onEpicChange(event.target.value)}>
            {epics.map((epic) => <option value={epic.id} key={epic.id}>{epic.key || epic.id} · {epic.name}</option>)}
          </select>
        </label>
        <fieldset className="react-context-filter-field react-context-filter-sprints react-dashboard-filter-field react-dashboard-sprints">
          <legend>Sprints</legend>
          <div>
            {sprints.map((sprint) => {
              const checked = context.sprintIds.includes(String(sprint.id));
              return (
                <label className="relative cursor-pointer" key={sprint.id}>
                  <input
                    className={sprintInput}
                    type="checkbox"
                    checked={checked}
                    disabled={refreshing || (checked && context.sprintIds.length === 1)}
                    onChange={() => onSprintToggle(sprint.id)}
                  />
                  <span className={`${sprintOption} ${checked ? selectedSprintOption : unselectedSprintOption}`}>{sprint.name || sprint.id}</span>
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
                className={`${scopeButton} ${context.scope === scope.id ? selectedScopeButton : unselectedScopeButton}`}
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
    </div>
  );
}

export default DashboardFilters;
