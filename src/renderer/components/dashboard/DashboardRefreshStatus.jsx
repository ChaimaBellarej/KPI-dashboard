const statusLayout = 'flex items-center justify-between gap-[14px] mt-[-7px] px-[13px] py-[9px] border rounded-[11px] text-[11px] font-[650]';
const statusTones = Object.freeze({
  success: 'border-[#d8e9c9] bg-[#f5fbef] text-[#397708]',
  warning: 'border-[#f2d9a8] bg-[#fff9ed] text-[#9a6200]',
  error: 'border-[#f2caca] bg-[#fff5f5] text-[#b52d2d]',
});

function DashboardRefreshStatus({ status, message }) {
  if (!message) return null;

  return (
    <div className={`${statusLayout} ${statusTones[status] || statusTones.success}`} role={status === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
    </div>
  );
}

export default DashboardRefreshStatus;
