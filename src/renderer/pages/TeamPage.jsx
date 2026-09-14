import { useState } from 'react';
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
    return <section className="react-team-state"><span className="react-spinner" /><div><h2>Chargement de l’équipe</h2><p>Préparation des métriques Jira et GitHub disponibles.</p></div></section>;
  }
  if (error) {
    return <section className="react-team-state"><div><h2>Page Équipe indisponible</h2><p>{error}</p></div><button type="button" onClick={reload}>Réessayer</button></section>;
  }
  if (!data?.epics.length || !data?.sprints.length) {
    return <section className="react-team-state"><div><h2>Aucune donnée d’équipe</h2><p>Un Epic et un sprint sont nécessaires pour construire la vue.</p></div></section>;
  }

  let members;
  let visibleMembers;
  let summary;
  try {
    members = buildTeamMembers(data, contextState.context);
    visibleMembers = filterTeamMembers(members, filters);
    summary = buildTeamSummary(visibleMembers, data, getScopedTickets(data, contextState.context));
  } catch {
    return <section className="react-team-state"><div><h2>Calcul de l’équipe indisponible</h2><p>Les données reçues ne permettent pas de calculer les métriques de l’équipe.</p></div></section>;
  }

  function resetFilters() {
    setFilters(initialFilters);
    contextState.reset();
  }

  return (
    <section className="react-team-page">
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
