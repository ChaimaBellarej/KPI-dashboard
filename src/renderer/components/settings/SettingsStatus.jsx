import AppIcon from '../AppIcon';

const statusLayout = 'fixed right-[24px] bottom-[22px] z-[var(--z-floating-status)] flex items-center gap-compact max-w-[min(390px,calc(100vw-32px))] px-[13px] py-[11px] border border-[#cfe6be] rounded-[11px] bg-surface text-[#285f04] shadow-[0_14px_36px_rgba(30,52,18,0.15)] text-secondary font-bold';
const statusTones = Object.freeze({
  success: '',
  error: 'border-[#efc3c3] text-[#b64040]',
  neutral: 'border-border text-muted',
});

function SettingsStatus({ status }) {
  if (!status) return null;
  const icon = status.tone === 'success' ? 'check' : status.tone === 'error' ? 'alert' : 'info';
  return <div className={`ui-alert-enter ${statusLayout} ${statusTones[status.tone] || statusTones.neutral}`} role={status.tone === 'error' ? 'alert' : 'status'} aria-live="polite"><AppIcon name={icon} size={16} /><span>{status.message}</span></div>;
}

export default SettingsStatus;
