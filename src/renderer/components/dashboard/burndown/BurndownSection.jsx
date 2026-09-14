import BurndownChart from './BurndownChart';
import BurndownEmpty from './BurndownEmpty';

function BurndownSection({ state, selectedSprint, scope }) {
  const title = selectedSprint
    ? `Burndown du ${selectedSprint.name || selectedSprint.id}`
    : 'Burndown · sélection multiple';
  const trackedDays = state.data?.trackedDays || 0;

  return (
    <article className="react-chart-card react-burndown-card">
      <header className="react-chart-card__heading">
        <div><span>Trajectoire {scope === 'All' ? 'globale' : scope}</span><h3>{title}</h3></div>
        {state.status === 'loading'
          ? <strong>Chargement…</strong>
          : <strong>{trackedDays} jour{trackedDays > 1 ? 's' : ''} suivi{trackedDays > 1 ? 's' : ''}</strong>}
      </header>
      {state.status === 'loading' && <div className="react-burndown-loading" role="status"><span className="react-spinner" /><p>Lecture de l’historique…</p></div>}
      {state.status === 'error' && <BurndownEmpty message={state.error} />}
      {state.status === 'unavailable' && <BurndownEmpty reason={state.data?.reason} />}
      {state.status === 'available' && state.data && <BurndownChart burndown={state.data} scope={scope} />}
    </article>
  );
}

export default BurndownSection;
