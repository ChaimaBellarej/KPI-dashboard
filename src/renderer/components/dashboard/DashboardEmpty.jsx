import AppIcon from '../AppIcon';

const retryButton = 'tw-button min-h-[34px] px-[12px] border border-border rounded-control bg-[#fbfcfa] font-sans text-muted text-button font-bold cursor-pointer hover:border-[#cfe5bd] hover:bg-brand-soft hover:text-[#397708]';
const statePanel = 'min-h-[260px] flex items-center justify-center gap-[14px] p-[28px] border border-border rounded-app-panel bg-surface shadow-app-panel text-left max-[700px]:flex-col max-[700px]:text-center';
const stateIcon = 'size-10 grid place-items-center shrink-0 rounded-[12px] bg-brand-soft text-[#397708] text-[0] tracking-normal';
const stateTitle = 'mt-[4px] mb-0 text-section-title tracking-[-0.015em]';
const stateCopy = 'mt-[6px] mb-0 text-muted text-body';

function DashboardEmpty({ onRetry }) {
  return (
    <section className={statePanel}>
      <span className={stateIcon} aria-hidden="true"><AppIcon name="info" size={20} /></span>
      <div><h2 className={stateTitle}>Aucune donnée disponible</h2><p className={stateCopy}>Aucun Epic ou sprint exploitable n’a été retourné.</p></div>
      <button className={retryButton} type="button" onClick={onRetry}>Recharger</button>
    </section>
  );
}

export default DashboardEmpty;
