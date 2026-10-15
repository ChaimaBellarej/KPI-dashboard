import AppIcon from '../AppIcon';

const typeLabels = Object.freeze({
  criticalBug: 'Bug',
  blockedTicket: 'Bloqué',
  blockage: 'Indicateur',
  quality: 'Indicateur',
  reliability: 'Indicateur',
  completion: 'Indicateur',
});

function NotificationItem({ notification, read = false, onSelect }) {
  const typeLabel = typeLabels[notification.kind];
  const isTicket = Boolean(notification.reference);

  return (
    <button
      className={`react-notification-item react-notification-item--${notification.tone}${read ? ' is-read' : ''}`}
      type="button"
      onClick={() => onSelect(notification)}
    >
      <i className="react-notification-item__dot" aria-hidden="true" />
      <span className="react-notification-item__content">
        <small>{notification.toneLabel}{typeLabel && <span> · {typeLabel}</span>}</small>
        <strong>{isTicket ? `${notification.reference} · ${notification.description}` : notification.title}</strong>
        {!isTicket && <span>{notification.description}</span>}
        {notification.meta && <em>{notification.meta}</em>}
      </span>
      <AppIcon name="arrowRight" size={15} className="react-notification-item__arrow" />
    </button>
  );
}

export default NotificationItem;
