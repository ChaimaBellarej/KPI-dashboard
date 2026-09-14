import AppIcon from '../AppIcon';

const scopes = Object.freeze([
  Object.freeze({ id: 'All', label: 'Global' }),
  Object.freeze({ id: 'Web', label: 'Web' }),
  Object.freeze({ id: 'Mobile', label: 'Mobile' }),
]);

function TeamFilters({
  data,
  context,
  availableSprints,
  contextActions,
  filters,
  onFiltersChange,
  onReset,
}) {
  const capacityAvailable = data.capabilities?.teamCapacity !== false;
  const qualityAvailable = data.capabilities?.teamQuality !== false;

  function update(name, value) {
    onFiltersChange((current) => ({ ...current, [name]: value }));
  }

  return (
    <section className="react-context-filter-panel react-team-filters" aria-labelledby="react-team-filters-title">
      <header className="react-context-filter-header">
        <div className="react-context-filter-title"><span>Contexte</span><h2 id="react-team-filters-title">Pilotage de l’équipe</h2></div>
        <button type="button" onClick={onReset}><AppIcon name="reset" size={15} />Réinitialiser</button>
      </header>

      <div className="react-context-filter-grid react-team-context-grid">
        <label className="react-context-filter-field"><span>Epic</span><select value={context.epicId} onChange={(event) => contextActions.selectEpic(event.target.value)}>{data.epics.map((epic) => <option key={epic.id} value={epic.id}>{epic.key || epic.id} · {epic.name}</option>)}</select></label>
        <fieldset className="react-context-filter-field react-context-filter-sprints"><legend>Sprints</legend><div>{availableSprints.map((sprint) => {
          const checked = context.sprintIds.includes(String(sprint.id));
          return <label key={sprint.id}><input type="checkbox" checked={checked} disabled={checked && context.sprintIds.length === 1} onChange={() => contextActions.toggleSprint(sprint.id)} /><span>{sprint.name || sprint.id}</span></label>;
        })}</div></fieldset>
        <fieldset className="react-context-filter-field react-context-filter-scopes react-team-scope"><legend>Périmètre</legend><div>{scopes.map((scope) => <button type="button" aria-pressed={context.scope === scope.id} className={context.scope === scope.id ? 'active' : ''} key={scope.id} onClick={() => contextActions.selectScope(scope.id)}>{scope.label}</button>)}</div></fieldset>
      </div>

      <div className="react-team-toolbar">
        <label className="react-team-search"><span><AppIcon name="search" size={15} /></span><input type="search" value={filters.query} placeholder="Rechercher un nom ou un rôle…" aria-label="Rechercher un membre" onChange={(event) => update('query', event.target.value)} /></label>
        <select aria-label="Filtrer par métier" value={filters.category} onChange={(event) => update('category', event.target.value)}><option value="all">Tous les métiers</option><option value="development">Développeurs</option><option value="qa">Testeurs / QA</option></select>
        <select aria-label="Filtrer par charge" value={filters.load} disabled={!capacityAvailable} onChange={(event) => update('load', event.target.value)}><option value="all">{capacityAvailable ? 'Toutes les charges' : 'Charge indisponible'}</option><option value="overloaded">Surcharge</option><option value="high">Charge élevée</option><option value="balanced">Équilibrée</option><option value="available">Disponible</option></select>
        <select aria-label="Trier l’équipe" value={filters.sort} onChange={(event) => update('sort', event.target.value)}><option value="attention">Statut prioritaire</option><option value="delivery">Livraison</option><option value="load" disabled={!capacityAvailable}>Charge</option><option value="quality" disabled={!qualityAvailable}>Qualité</option></select>
      </div>
    </section>
  );
}

export default TeamFilters;
