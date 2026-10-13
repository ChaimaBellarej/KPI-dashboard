import AppIcon from '../AppIcon';

function NotificationItem({ notification, onSelect }) {
  return (
    <button
      className={`react-notification-item react-notification-item--${notification.tone}`}
      type="button"
      onClick={() => onSelect(notification)}
    >
      <span className="react-notification-item__icon"><AppIcon name={notification.iconName} size={17} /></span>
      <span className="react-notification-item__content">
        <small>{notification.toneLabel}</small>
        <strong>{notification.title}</strong>
        <span>{notification.description}</span>
        {notification.meta && <em>{notification.meta}</em>}
      </span>
      <AppIcon name="arrowRight" size={15} className="react-notification-item__arrow" />
    </button>
  );
}

export default NotificationItem;
