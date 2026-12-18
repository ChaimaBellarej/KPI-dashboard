import AppIcon from '../AppIcon';
import SprintDropdown from '../SprintDropdown';
import StickyFilters from '../StickyFilters';

const scopes = Object.freeze([
  Object.freeze({ id: 'All', label: 'Global' }),
  Object.freeze({ id: 'Web', label: 'Web' }),
  Object.freeze({ id: 'Mobile', label: 'Mobile' }),
]);

const resetButton = 'tw-button min-h-[30px] inline-flex items-center justify-center gap-[7px] px-control border border-border rounded-control bg-[#fbfcfa] font-sans text-muted text-button font-bold cursor-pointer enabled:hover:border-[#cfe5bd] enabled:hover:bg-brand-soft enabled:hover:text-[#397708]';
const contextSelect = 'w-full !h-[30px] min-w-0 py-0 pr-[28px] pl-[9px] overflow-hidden border border-border rounded-[8px] outline-none bg-surface !text-[#397708] font-sans !text-[11px] !font-bold !leading-none text-ellipsis whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-[190ms] focus:border-brand focus:shadow-[0_0_0_3px_rgba(100,195,9,0.1)] [&>option]:font-sans [&>option]:!text-[11px] [&>option]:!font-bold';
const scopeButton = 'tw-button min-h-[27px] py-0 px-[7px] border-0 rounded-[7px] font-sans text-label font-bold cursor-pointer transition-[background-color,border-color,color,box-shadow] duration-[190ms]';
const unselectedScopeButton = 'bg-transparent text-muted';
const selectedScopeButton = 'bg-brand-soft text-[#397708]';

function AnalysisFilters({ data, context, availableSprints, actions }) {
  return (
    <StickyFilters>
    <section className="react-context-filter-panel react-analysis-filters" aria-labelledby="react-analysis-filters-title">
      <header className="react-context-filter-header"><div className="react-context-filter-title"><span>Contexte</span><h2 id="react-analysis-filters-title">Périmètre de l’analyse</h2></div><button className={resetButton} type="button" onClick={actions.reset}><AppIcon name="reset" size={15} />Réinitialiser</button></header>
      <div className="react-context-filter-grid">
        <label className="react-context-filter-field"><span>Epic</span><select className={contextSelect} value={context.epicId} onChange={(event) => actions.selectEpic(event.target.value)}>{data.epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.key || epic.id} · {epic.name}</option>)}</select></label>
        <SprintDropdown key={context.epicId} sprints={availableSprints} selectedIds={context.sprintIds} onToggle={actions.toggleSprint} />
        <fieldset className="react-context-filter-field react-context-filter-scopes react-analysis-scopes"><legend>Périmètre</legend><div>{scopes.map((scope) => <button type="button" aria-pressed={context.scope === scope.id} className={`${scopeButton} ${context.scope === scope.id ? selectedScopeButton : unselectedScopeButton}`} key={scope.id} onClick={() => actions.selectScope(scope.id)}>{scope.label}</button>)}</div></fieldset>
      </div>
    </section>
    </StickyFilters>
  );
}

export default AnalysisFilters;
