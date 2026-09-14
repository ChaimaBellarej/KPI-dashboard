function DashboardRefreshStatus({ status, message }) {
  if (!message) return null;

  return (
    <div className={`react-dashboard-refresh-status react-dashboard-refresh-status--${status}`} role={status === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
    </div>
  );
}

export default DashboardRefreshStatus;
