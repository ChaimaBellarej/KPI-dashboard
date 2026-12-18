const jiraService = require('../services/jiraService');
const githubService = require('../services/githubService');
const { toDashboardData } = require('../services/jiraDashboardAdapter');
const { linkJiraAndGitHub } = require('../services/jiraGithubLinkService');
const { getJiraGithubConfig } = require('../config/jiraGithubConfig');

async function getDashboardData() {
  const configuredProjectKey = jiraService.getConfigurationStatus().projectKey;
  const { userMappings } = getJiraGithubConfig();
  const [jiraData, githubData] = await Promise.all([
    jiraService.getProjectData(),
    githubService.getRepositoryData(configuredProjectKey),
  ]);
  const linkedData = linkJiraAndGitHub({
    projectKey: jiraData.project?.key,
    tickets: jiraData.tickets,
    branches: githubData.branches,
    commits: githubData.commits,
    pullRequests: githubData.pullRequests,
    userMappings,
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
