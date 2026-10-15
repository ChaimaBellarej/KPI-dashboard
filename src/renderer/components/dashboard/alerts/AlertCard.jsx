import AppIcon from '../../AppIcon';

const alertBadge = 'px-[6px] py-[2px] rounded-pill not-italic font-[750]';
const alertTones = Object.freeze({
  critical: 'bg-[#ffebeb] text-[#bd3030]',
  warning: 'bg-[#fff0d5] text-[#9a6200]',
});
const alertCard = 'tw-button react-alert-card w-full grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-[11px] p-[11px] border border-border rounded-[13px] bg-[#fbfcfa] text-left cursor-pointer hover:border-[#cfe5bd] hover:bg-[#f8fbf5] focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2 max-[700px]:grid-cols-[36px_minmax(0,1fr)]';

function AlertCard({ alert, onOpen }) {
  return (
    <button className={`${alertCard} react-alert-card--${alert.tone}`} type="button" onClick={() => onOpen(alert)}>
      <span className="react-alert-card__icon"><AppIcon name={alert.iconName} size={18} /></span>
      <span className="react-alert-card__content min-w-0 grid gap-[3px]">
        <small className="flex items-center gap-[7px] text-muted text-label"><i className={`${alertBadge} ${alertTones[alert.tone] || alertTones.warning}`}>{alert.toneLabel}</i>{alert.reference}</small>
        <strong className="overflow-hidden text-foreground text-card-title text-ellipsis whitespace-nowrap">{alert.title}</strong>
        <span className="text-muted text-label">{alert.owner} · {alert.deadline}</span>
      </span>
      <span className="react-alert-card__action inline-flex items-center gap-[4px] text-[#4a8f0d] text-label font-[750] max-[700px]:hidden">Consulter <AppIcon name="arrowRight" size={15} /></span>
    </button>
  );
}

export default AlertCard;
