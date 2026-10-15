const statusLayout = 'flex items-center mt-[-7px] px-[13px] py-[9px] border rounded-[11px] text-secondary font-[650]';
const statusTones = Object.freeze({
  success: 'border-[#d8e9c9] bg-[#f5fbef] text-[#397708]',
  loading: 'border-border bg-[#fafbf9] text-muted',
  neutral: 'border-border bg-[#fafbf9] text-muted',
  error: 'border-[#f2caca] bg-[#fff5f5] text-[#b52d2d]',
});

function SprintReportStatus({ status, message }) {
  if (!message) return null;
  return (
    <div className={`${statusLayout} ${statusTones[status] || statusTones.success}`} role={status === 'error' ? 'alert' : 'status'}>
      {message}
    </div>
  );
}

export default SprintReportStatus;
