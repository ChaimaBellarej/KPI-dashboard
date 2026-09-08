const { getDataMode } = require('../config/dataSourceConfig');
const { normalizeDashboardData } = require('../services/dashboardDataContract');
const mockProvider = require('./mockProvider');
const realProvider = require('./realProvider');

const providers = Object.freeze({ mock: mockProvider, real: realProvider });

function getActiveProvider() {
  return providers[getDataMode()];
}

async function getDashboardData() {
  const data = await getActiveProvider().getDashboardData();
  return normalizeDashboardData(data);
}

function getSourceInfo() {
  return getActiveProvider().getInfo();
}

module.exports = Object.freeze({ getDashboardData, getSourceInfo });
