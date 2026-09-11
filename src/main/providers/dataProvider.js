const { getDataMode } = require('../config/dataSourceConfig');
const { normalizeDashboardData } = require('../services/dashboardDataContract');
const mockProvider = require('./mockProvider');
const realProvider = require('./realProvider');

const providers = Object.freeze({ mock: mockProvider, real: realProvider });
let latestDashboardData = null;

function getActiveProvider() {
  return providers[getDataMode()];
}

async function getDashboardData() {
  const data = await getActiveProvider().getDashboardData();
  latestDashboardData = normalizeDashboardData(data);
  return latestDashboardData;
}

function getSourceInfo() {
  return getActiveProvider().getInfo();
}

function getLatestDashboardData() {
  return latestDashboardData;
}

module.exports = Object.freeze({ getDashboardData, getSourceInfo, getLatestDashboardData });
