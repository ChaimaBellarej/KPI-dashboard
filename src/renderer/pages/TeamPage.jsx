import { useState } from 'react';
import AppIcon from '../components/AppIcon';
import LoadingSkeleton from '../components/LoadingSkeleton';
import TeamFilters from '../components/team/TeamFilters';
import TeamGrid from '../components/team/TeamGrid';
import TeamSummary from '../components/team/TeamSummary';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useDashboardFilters from '../hooks/useDashboardFilters';
import useKpiThresholds from '../hooks/useKpiThresholds';
import {
  buildTeamSummary,
  filterTeamMembers,
  getTeamPageData,
} from '../services/teamMetrics';

const initialFilters = Object.freeze({ query: '', category: 'all', load: 'all', sort: 'attention' });
const retryButton = 'tw-button min-h-[34px] inline-flex items-center justify-center gap-[7px] px-[11px] border border-border rounded-control bg-[#fbfcfa] font-sans text-muted text-button font-bold cursor-pointer hover:border-[#cfe5bd] hover:bg-brand-soft hover:text-[#397708]';
const statePanel = 'min-w-0 min-h-[260px] flex items-center justify-center gap-[14px] p-[28px] border border-border rounded-app-panel bg-surface shadow-app-panel max-[700px]:items-start max-[700px]:flex-col';
const stateIcon = 'size-10 grid place-items-center shrink-0 rounded-[12px] bg-brand-soft text-[#397708] text-[0] tracking-normal';
const errorIcon = 'bg-[#fff0f0] text-[#c14343]';
const stateTitle = 'mt-[4px] mb-0 text-section-title tracking-[-0.015em]';
const stateCopy = 'mt-[6px] mb-0 text-muted text-body';

function TeamPage() {
  const { data, error, loading, reload } = useSharedDashboardData();
  const contextState = useDashboardFilters(data);
  const thresholdState = useKpiThresholds(data);
  const [filters, setFilters] = useState(initialFilters);

  if (loading || thresholdState.loading) {
    return <LoadingSkeleton variant="team" label="Chargement de l’équipe" />;
  }
  if (error) {
    return <section className={statePanel}><span className={`${stateIcon} ${errorIcon}`} aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2 className={stateTitle}>Page Équipe indisponible</h2><p className={stateCopy}>{error}</p></div><button className={retryButton} type="button" onClick={reload}>Réessayer</button></section>;
  }
  if (!data?.epics.length || !data?.sprints.length) {
    return <section className={statePanel}><span className={stateIcon} aria-hidden="true"><AppIcon name="users" size={20} /></span><div><h2 className={stateTitle}>Aucune donnée d’équipe</h2><p className={stateCopy}>Un Epic et un sprint sont nécessaires pour construire la vue.</p></div></section>;
  }

  let visibleMembers;
  let summary;
  let capabilities;
  try {
    const page = getTeamPageData(data, contextState.context);
    capabilities = page.capabilities;
    visibleMembers = filterTeamMembers(page.members, filters, capabilities);
    summary = buildTeamSummary(
      visibleMembers,
      data,
      page.tickets,
      capabilities,
    );
  } catch {
    return <section className={statePanel}><span className={`${stateIcon} ${errorIcon}`} aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2 className={stateTitle}>Calcul de l’équipe indisponible</h2><p className={stateCopy}>Les données reçues ne permettent pas de calculer les métriques de l’équipe.</p></div></section>;
  }

  function resetFilters() {
    setFilters(initialFilters);
    contextState.reset();
  }

  return (
    <section className="react-team-page animate-page-enter min-w-0 grid gap-section">
      <TeamFilters
        data={data}
        context={contextState.context}
        availableSprints={contextState.availableSprints}
        contextActions={contextState}
        filters={filters}
        onFiltersChange={setFilters}
        onReset={resetFilters}
        capabilities={capabilities}
      />
      <TeamSummary summary={summary} capabilities={capabilities} />
      <TeamGrid members={visibleMembers} sprintCount={contextState.context.sprintIds.length} onReset={resetFilters} capabilities={capabilities} />
    </section>
  );
}

export default TeamPage;
