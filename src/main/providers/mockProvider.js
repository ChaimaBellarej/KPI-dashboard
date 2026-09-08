const fakeDataService = require('../../services/fakeDataService');

async function getDashboardData() {
  return fakeDataService.getDashboardData();
}

function getInfo() {
  return Object.freeze({ mode: 'mock', ready: true });
}

module.exports = Object.freeze({ getDashboardData, getInfo });
