import BurndownChart from './BurndownChart';
import BurndownEmpty from './BurndownEmpty';
import {
  chartCardClass,
  chartEyebrowClass,
  chartHeadingClass,
  chartMetaClass,
  chartTitleClass,
} from '../charts/chartClasses';

function BurndownSection({ state, selectedSprint, scope }) {
  const title = selectedSprint
    ? `Burndown du ${selectedSprint.name || selectedSprint.id}`
    : 'Burndown · sélection multiple';
  const trackedDays = state.data?.trackedDays || 0;

  return (
    <article className={`${chartCardClass} react-burndown-card col-span-full min-h-[258px] max-[700px]:min-h-0`}>
      <header className={chartHeadingClass}>
        <div><span className={chartEyebrowClass}>Trajectoire {scope === 'All' ? 'globale' : scope}</span><h3 className={chartTitleClass}>{title}</h3></div>
        {state.status === 'loading'
          ? <strong className={chartMetaClass}>Chargement…</strong>
          : <strong className={chartMetaClass}>{trackedDays} jour{trackedDays > 1 ? 's' : ''} suivi{trackedDays > 1 ? 's' : ''}</strong>}
      </header>
      {state.status === 'loading' && <div className="react-burndown-loading" role="status"><span className="react-spinner" /><p>Lecture de l’historique…</p></div>}
      {state.status === 'error' && <BurndownEmpty message={state.error} />}
      {state.status === 'unavailable' && <BurndownEmpty reason={state.data?.reason} />}
      {state.status === 'available' && state.data && <BurndownChart burndown={state.data} scope={scope} />}
    </article>
  );
}

export default BurndownSection;
