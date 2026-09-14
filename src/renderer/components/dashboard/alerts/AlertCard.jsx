import AppIcon from '../../AppIcon';

function AlertCard({ alert, onOpen }) {
  return (
    <button className={`react-alert-card react-alert-card--${alert.tone}`} type="button" onClick={() => onOpen(alert)}>
      <span className="react-alert-card__icon"><AppIcon name={alert.iconName} size={18} /></span>
      <span className="react-alert-card__content">
        <small><i>{alert.toneLabel}</i>{alert.reference}</small>
        <strong>{alert.title}</strong>
        <span>{alert.owner} · {alert.deadline}</span>
      </span>
      <span className="react-alert-card__action">Consulter <AppIcon name="arrowRight" size={15} /></span>
    </button>
  );
}

export default AlertCard;
