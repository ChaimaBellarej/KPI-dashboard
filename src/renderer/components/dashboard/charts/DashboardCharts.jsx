import PlatformChart from './PlatformChart';
import StatusChart from './StatusChart';
import BurndownSection from '../burndown/BurndownSection';

function DashboardCharts({ charts, burndown, animationKey = 'initial' }) {
  const sprintLabel = `${charts.sprintCount} sprint${charts.sprintCount > 1 ? 's' : ''}`;
  return (
    <section className="react-dashboard-charts" aria-labelledby="react-dashboard-charts-title">
      <header className="react-dashboard-charts__heading">
        <div><span>Suivi</span><h2 id="react-dashboard-charts-title">Avancement du sprint</h2></div>
        <p>{sprintLabel} · {charts.scopeLabel}</p>
      </header>
      <div className="react-dashboard-charts__grid" key={animationKey}>
        <PlatformChart platforms={charts.platforms} />
        <StatusChart statuses={charts.statuses} totalTickets={charts.totalTickets} scopeLabel={charts.scopeLabel} />
        <BurndownSection state={burndown} selectedSprint={charts.selectedSprint} scope={charts.scope} />
      </div>
    </section>
  );
}

export default DashboardCharts;
