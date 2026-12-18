function textFromDocument(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textFromDocument).filter(Boolean).join(' ').trim();
  if (typeof value === 'object') {
    const ownText = typeof value.text === 'string' ? value.text : '';
    const childText = textFromDocument(value.content);
    return [ownText, childText].filter(Boolean).join(' ').trim();
  }
  return '';
}

function normalizeScope(labels = []) {
  const normalizedLabels = labels.map((label) => String(label).trim().toLowerCase());
  const hasWeb = normalizedLabels.includes('web');
  const hasMobile = normalizedLabels.includes('mobile');
  if (hasWeb && hasMobile) return 'global';
  if (hasWeb) return 'web';
  if (hasMobile) return 'mobile';
  return null;
}

function normalizeStatus(status = {}) {
  const name = String(status.name || '').trim();
  const comparableName = name.toLowerCase();
  const category = String(status.statusCategory?.key || '').toLowerCase();
  if (comparableName.includes('block')) return 'Blocked';
  if (category === 'done') return 'Done';
  // The existing Testing bucket also covers code review; preserve the exact Jira name in rawStatus.
  // Match the French word, not unrelated labels such as "Imprevue".
  if (/\brevue\b/.test(comparableName) || comparableName.includes('review')
    || comparableName.includes('test') || comparableName.includes('qa')) return 'Testing';
  if (category === 'indeterminate') return 'In Progress';
  return 'To Do';
}

function normalizeSprintReferences(value) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.map((sprint) => {
    if (typeof sprint === 'object') {
      return {
        id: sprint.id ?? null,
        name: sprint.name || null,
        state: sprint.state || null,
        startDate: sprint.startDate || null,
        endDate: sprint.endDate || null,
        completeDate: sprint.completeDate || null,
        goal: sprint.goal || null,
        originBoardId: sprint.originBoardId ?? null,
      };
    }
    const text = String(sprint);
    const readValue = (key) => text.match(new RegExp(`${key}=([^,\\]]+)`))?.[1]?.trim() || null;
    return {
      id: readValue('id'),
      name: readValue('name'),
      state: readValue('state'),
      startDate: readValue('startDate'),
      endDate: readValue('endDate'),
      completeDate: readValue('completeDate'),
      goal: readValue('goal'),
      originBoardId: readValue('rapidViewId'),
    };
  });
}

function normalizeProject(project = {}) {
  return Object.freeze({
    id: project.id || null,
    key: project.key || null,
    name: project.name || null,
    type: project.projectTypeKey || null,
    style: project.style || null,
  });
}

function normalizeSprint(sprint = {}) {
  return Object.freeze({
    id: sprint.id ?? null,
    name: sprint.name || null,
    state: sprint.state || null,
    goal: sprint.goal || null,
    startDate: sprint.startDate || null,
    endDate: sprint.endDate || null,
    completeDate: sprint.completeDate || null,
    boardId: sprint.originBoardId ?? null,
  });
}

function normalizeAccount(account = {}) {
  return Object.freeze({
    accountId: account.accountId || null,
    displayName: account.displayName || null,
    active: account.active !== false,
    timeZone: account.timeZone || null,
  });
}

function normalizeIssue(issue = {}, fieldIds = {}) {
  const fields = issue.fields || {};
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  const storyPointsValue = fieldIds.storyPoints ? fields[fieldIds.storyPoints] : null;
  const sprintValue = fieldIds.sprint ? fields[fieldIds.sprint] : null;
  const sprintReferences = normalizeSprintReferences(sprintValue);
  const epicValue = fieldIds.epic ? fields[fieldIds.epic] : null;
  const type = fields.issuetype?.name || null;
  const normalizedType = String(type || '').toLocaleLowerCase('fr-FR');
  const isEpic = fields.issuetype?.hierarchyLevel === 1 || normalizedType === 'epic' || normalizedType === 'épopée';
  const epicKey = isEpic
    ? issue.key
    : fields.parent?.key || (typeof epicValue === 'string' ? epicValue : epicValue?.key) || null;

  return Object.freeze({
    key: issue.key || null,
    summary: fields.summary || '',
    status: normalizeStatus(fields.status),
    rawStatus: fields.status?.name || null,
    assignee: fields.assignee?.displayName || 'Non assigné',
    assigneeId: fields.assignee?.accountId || null,
    reporter: fields.reporter?.displayName || null,
    storyPoints: storyPointsValue !== null && storyPointsValue !== undefined && storyPointsValue !== ''
      && Number.isFinite(Number(storyPointsValue))
      ? Number(storyPointsValue)
      : null,
    priority: fields.priority?.name || null,
    scope: normalizeScope(labels),
    type,
    isEpic,
    epic: epicKey,
    sprint: sprintReferences.at(-1)?.name || null,
    sprintIds: sprintReferences.map((sprint) => sprint.id).filter((id) => id !== null),
    sprints: Object.freeze(sprintReferences.map((sprint) => normalizeSprint(sprint))),
    labels: Object.freeze([...labels]),
    createdAt: fields.created || null,
    updatedAt: fields.updated || null,
    resolvedAt: fields.resolutiondate || null,
    description: textFromDocument(fields.description),
  });
}

module.exports = Object.freeze({
  normalizeAccount,
  normalizeIssue,
  normalizeProject,
  normalizeScope,
  normalizeSprint,
  normalizeStatus,
  textFromDocument,
});
