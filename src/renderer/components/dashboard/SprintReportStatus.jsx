function SprintReportStatus({ status, message }) {
  if (!message) return null;
  return (
    <div className={`react-sprint-report-status react-sprint-report-status--${status}`} role={status === 'error' ? 'alert' : 'status'}>
      {message}
    </div>
  );
}

export default SprintReportStatus;
