import AppIcon from '../AppIcon';

function SettingsStatus({ status }) {
  if (!status) return null;
  const icon = status.tone === 'success' ? 'check' : status.tone === 'error' ? 'alert' : 'info';
  return <div className={`react-settings-status react-settings-status--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'} aria-live="polite"><AppIcon name={icon} size={16} /><span>{status.message}</span></div>;
}

export default SettingsStatus;
