async function getDashboardData() {
  const error = new Error('Les sources Jira, GitHub et SQL Server ne sont pas encore configurées.');
  error.code = 'REAL_DATA_NOT_CONFIGURED';
  throw error;
}

function getInfo() {
  return Object.freeze({ mode: 'real', ready: false });
}

module.exports = Object.freeze({ getDashboardData, getInfo });
