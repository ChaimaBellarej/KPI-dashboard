(function createSprintKpiService() {
  function calculate(sprint, tickets, bugs, platform = 'All', options = {}) {
    return window.KpiCalculator.calculateSprint(sprint, tickets, bugs, platform, options);
  }

  function calculateByPlatform(sprint, tickets, bugs, options = {}) {
    return window.KpiCalculator.calculateByPlatform(sprint, tickets, bugs, options);
  }

  window.SprintKpiService = Object.freeze({ calculate, calculateByPlatform });
}());
