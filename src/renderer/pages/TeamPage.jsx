import { useState } from 'react';
import AppIcon from '../components/AppIcon';
import LoadingSkeleton from '../components/LoadingSkeleton';
import TeamFilters from '../components/team/TeamFilters';
import TeamGrid from '../components/team/TeamGrid';
import TeamSummary from '../components/team/TeamSummary';
import { useSharedDashboardData } from '../contexts/DashboardDataContext';
import useDashboardFilters from '../hooks/useDashboardFilters';
import useKpiThresholds from '../hooks/useKpiThresholds';
import { buildTeamMembers, buildTeamSummary, filterTeamMembers, getScopedTickets } from '../services/teamMetrics';

const initialFilters = Object.freeze({ query: '', category: 'all', load: 'all', sort: 'attention' });

function TeamPage() {
  const { data, error, loading, reload } = useSharedDashboardData();
  const contextState = useDashboardFilters(data);
  const thresholdState = useKpiThresholds(data);
  const [filters, setFilters] = useState(initialFilters);

  if (loading || thresholdState.loading) {
    return <LoadingSkeleton variant="team" label="Chargement de l’équipe" />;
  }
  if (error) {
    return <section className="react-team-state"><span className="react-state-icon react-state-icon--error" aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2>Page Équipe indisponible</h2><p>{error}</p></div><button type="button" onClick={reload}>Réessayer</button></section>;
  }
  if (!data?.epics.length || !data?.sprints.length) {
    return <section className="react-team-state"><span className="react-state-icon" aria-hidden="true"><AppIcon name="users" size={20} /></span><div><h2>Aucune donnée d’équipe</h2><p>Un Epic et un sprint sont nécessaires pour construire la vue.</p></div></section>;
  }

  let members;
  let visibleMembers;
  let summary;
  try {
    members = buildTeamMembers(data, contextState.context);
    visibleMembers = filterTeamMembers(members, filters);
    summary = buildTeamSummary(visibleMembers, data, getScopedTickets(data, contextState.context));
  } catch {
    return <section className="react-team-state"><span className="react-state-icon react-state-icon--error" aria-hidden="true"><AppIcon name="alert" size={20} /></span><div><h2>Calcul de l’équipe indisponible</h2><p>Les données reçues ne permettent pas de calculer les métriques de l’équipe.</p></div></section>;
  }

  function resetFilters() {
    setFilters(initialFilters);
    contextState.reset();
  }

  return (
    <section className="react-team-page animate-page-enter">
      <TeamFilters
        data={data}
        context={contextState.context}
        availableSprints={contextState.availableSprints}
        contextActions={contextState}
        filters={filters}
        onFiltersChange={setFilters}
        onReset={resetFilters}
      />
      <TeamSummary summary={summary} realData={data.sources?.github === 'real'} />
      <TeamGrid members={visibleMembers} sprintCount={contextState.context.sprintIds.length} onReset={resetFilters} />
    </section>
  );
}

export default TeamPage;
