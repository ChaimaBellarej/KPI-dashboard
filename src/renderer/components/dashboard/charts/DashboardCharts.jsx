import PlatformChart from './PlatformChart';
import StatusChart from './StatusChart';
import BurndownSection from '../burndown/BurndownSection';

function DashboardCharts({ charts, burndown, animationKey = 'initial' }) {
  const sprintLabel = `${charts.sprintCount} sprint${charts.sprintCount > 1 ? 's' : ''}`;
  return (
    <section className="react-dashboard-charts min-w-0" aria-labelledby="react-dashboard-charts-title">
      <header className="react-dashboard-charts__heading flex items-end justify-between gap-5 pt-0.5 px-0.5 max-[700px]:items-start max-[700px]:flex-col max-[700px]:gap-[5px]">
        <div><span className="block text-[#4a8f0d] text-label font-[750] tracking-[0.08em] uppercase">Suivi</span><h2 className="mt-[4px] mb-0 text-section-title tracking-[-0.015em]" id="react-dashboard-charts-title">Avancement du sprint</h2></div>
        <p className="m-0 text-muted text-secondary">{sprintLabel} · {charts.scopeLabel}</p>
      </header>
      <div className="react-dashboard-charts__grid mt-content grid grid-cols-2 gap-content max-[1000px]:grid-cols-1" key={animationKey}>
        <PlatformChart platforms={charts.platforms} />
        <StatusChart statuses={charts.statuses} totalTickets={charts.totalTickets} scopeLabel={charts.scopeLabel} />
        <BurndownSection state={burndown} selectedSprint={charts.selectedSprint} scope={charts.scope} />
      </div>
    </section>
  );
}

export default DashboardCharts;
