const jiraService = require('../services/jiraService');
const githubService = require('../services/githubService');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const { linkJiraAndGitHub } = require('../services/jiraGithubLinkService');

async function getDashboardData() {
  const [jiraData, githubData] = await Promise.all([
    jiraService.getProjectData(),
    githubService.getRepositoryData(),
  ]);
  const linkedData = linkJiraAndGitHub({
    tickets: jiraData.tickets,
    commits: githubData.commits,
    pullRequests: githubData.pullRequests,
  });

  return toDashboardData(
    Object.freeze({ ...jiraData, tickets: linkedData.tickets }),
    githubData,
    linkedData,
  );
}

function getInfo() {
  const jira = jiraService.getConfigurationStatus();
  const github = githubService.getConfigurationStatus();
  return Object.freeze({ mode: 'real', ready: jira.configured && github.configured, jira, github });
}

module.exports = Object.freeze({ getDashboardData, getInfo });
