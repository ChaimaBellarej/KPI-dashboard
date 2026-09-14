import LoadingSkeleton from '../LoadingSkeleton';

function DashboardLoading({ compact = false }) {
  return <LoadingSkeleton variant={compact ? 'kpi' : 'dashboard'} label="Chargement du Dashboard" />;
}

export default DashboardLoading;
