import AppIcon from '../AppIcon';

const scopes = Object.freeze([
  Object.freeze({ id: 'All', label: 'Global' }),
  Object.freeze({ id: 'Web', label: 'Web' }),
  Object.freeze({ id: 'Mobile', label: 'Mobile' }),
]);

function AnalysisFilters({ data, context, availableSprints, actions }) {
  return (
    <section className="react-context-filter-panel react-analysis-filters" aria-labelledby="react-analysis-filters-title">
      <header className="react-context-filter-header"><div className="react-context-filter-title"><span>Contexte</span><h2 id="react-analysis-filters-title">Périmètre de l’analyse</h2></div><button type="button" onClick={actions.reset}><AppIcon name="reset" size={15} />Réinitialiser</button></header>
      <div className="react-context-filter-grid">
        <label className="react-context-filter-field"><span>Epic</span><select value={context.epicId} onChange={(event) => actions.selectEpic(event.target.value)}>{data.epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.key || epic.id} · {epic.name}</option>)}</select></label>
        <fieldset className="react-context-filter-field react-context-filter-sprints"><legend>Sprints</legend><div>{availableSprints.map((sprint) => {
          const checked = context.sprintIds.includes(String(sprint.id));
          return <label key={sprint.id}><input type="checkbox" checked={checked} disabled={checked && context.sprintIds.length === 1} onChange={() => actions.toggleSprint(sprint.id)} /><span>{sprint.name || sprint.id}</span></label>;
        })}</div></fieldset>
        <fieldset className="react-context-filter-field react-context-filter-scopes react-analysis-scopes"><legend>Périmètre</legend><div>{scopes.map((scope) => <button type="button" aria-pressed={context.scope === scope.id} className={context.scope === scope.id ? 'active' : ''} key={scope.id} onClick={() => actions.selectScope(scope.id)}>{scope.label}</button>)}</div></fieldset>
      </div>
    </section>
  );
}

export default AnalysisFilters;
