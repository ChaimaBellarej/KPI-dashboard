const databaseService = require('../services/databaseService');

const DEDUPLICATION_WINDOW_SECONDS = 300;
const KPI_COLUMNS = Object.freeze([
  ['velocity', 'Velocity'],
  ['completionRate', 'CompletionRate'],
  ['plannedStoryPoints', 'PlannedStoryPoints'],
  ['deliveredStoryPoints', 'DeliveredStoryPoints'],
  ['remainingStoryPoints', 'RemainingStoryPoints'],
  ['ticketsToDo', 'TicketsToDo'],
  ['ticketsInProgress', 'TicketsInProgress'],
  ['ticketsTesting', 'TicketsTesting'],
  ['ticketsDone', 'TicketsDone'],
  ['ticketsBlocked', 'TicketsBlocked'],
  ['totalTickets', 'TotalTickets'],
  ['blockageRate', 'BlockageRate'],
  ['openBugs', 'OpenBugs'],
  ['criticalBugs', 'CriticalBugs'],
  ['fixedBugs', 'FixedBugs'],
  ['qualityRate', 'QualityRate'],
  ['reliabilityRate', 'ReliabilityRate'],
  ['authoredCommitCount', 'AuthoredCommitCount'],
  ['mergeCommitCount', 'MergeCommitCount'],
  ['pullRequestCount', 'PullRequestCount'],
  ['mergedPullRequestCount', 'MergedPullRequestCount'],
  ['reviewCount', 'ReviewCount'],
  ['approvalCount', 'ApprovalCount'],
]);
const KPI_SELECT_COLUMNS = KPI_COLUMNS.map(([, column]) => `metrics.${column}`).join(',\n      ');

let sqlClient = null;

function getSqlClient() {
  if (!sqlClient) sqlClient = require('mssql/msnodesqlv8');
  return sqlClient;
}

function toIsoString(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function normalizeMetricValue(value) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

function mapSnapshot(row) {
  if (!row) return null;
  const kpis = Object.fromEntries(
    KPI_COLUMNS.map(([property, column]) => [property, normalizeMetricValue(row[column])]),
  );
  return Object.freeze({
    sprintSnapshotId: Number(row.SprintSnapshotId),
    kpiSettingsId: Number(row.KpiSettingsId),
    projectKey: row.ProjectKey,
    projectName: row.ProjectName || null,
    epicKey: row.EpicKey || null,
    sprintId: row.SprintId,
    sprintName: row.SprintName || null,
    scope: row.Scope,
    capturedAtUtc: toIsoString(row.CapturedAtUtc),
    kpis: Object.freeze(kpis),
  });
}

function bindContext(request, context) {
  const sql = getSqlClient();
  return request
    .input('kpiSettingsId', sql.BigInt, context.kpiSettingsId)
    .input('projectKey', sql.NVarChar(50), context.projectKey)
    .input('projectName', sql.NVarChar(200), context.projectName)
    .input('epicKey', sql.NVarChar(50), context.epicKey)
    .input('sprintId', sql.NVarChar(100), context.sprintId)
    .input('sprintName', sql.NVarChar(200), context.sprintName)
    .input('scope', sql.VarChar(10), context.scope);
}

function bindHistoryContext(request, context) {
  const sql = getSqlClient();
  return request
    .input('projectKey', sql.NVarChar(50), context.projectKey)
    .input('epicKey', sql.NVarChar(50), context.epicKey || null)
    .input('sprintId', sql.NVarChar(100), String(context.sprintId))
    .input('scope', sql.VarChar(10), context.scope);
}

function bindKpis(request, kpis) {
  const sql = getSqlClient();
  const decimal = (name, value) => request.input(name, sql.Decimal(10, 2), value);
  const percentage = (name, value) => request.input(name, sql.Decimal(5, 2), value);
  const integer = (name, value) => request.input(name, sql.Int, value);
  decimal('velocity', kpis.velocity);
  percentage('completionRate', kpis.completionRate);
  decimal('plannedStoryPoints', kpis.plannedStoryPoints);
  decimal('deliveredStoryPoints', kpis.deliveredStoryPoints);
  decimal('remainingStoryPoints', kpis.remainingStoryPoints);
  integer('ticketsToDo', kpis.ticketsToDo);
  integer('ticketsInProgress', kpis.ticketsInProgress);
  integer('ticketsTesting', kpis.ticketsTesting);
  integer('ticketsDone', kpis.ticketsDone);
  integer('ticketsBlocked', kpis.ticketsBlocked);
  integer('totalTickets', kpis.totalTickets);
  percentage('blockageRate', kpis.blockageRate);
  integer('openBugs', kpis.openBugs);
  integer('criticalBugs', kpis.criticalBugs);
  integer('fixedBugs', kpis.fixedBugs);
  percentage('qualityRate', kpis.qualityRate);
  percentage('reliabilityRate', kpis.reliabilityRate);
  integer('authoredCommitCount', kpis.authoredCommitCount);
  integer('mergeCommitCount', kpis.mergeCommitCount);
  integer('pullRequestCount', kpis.pullRequestCount);
  integer('mergedPullRequestCount', kpis.mergedPullRequestCount);
  integer('reviewCount', kpis.reviewCount);
  integer('approvalCount', kpis.approvalCount);
  return request;
}

function sameKpis(left, right) {
  return KPI_COLUMNS.every(([property]) => (
    normalizeMetricValue(left?.[property]) === normalizeMetricValue(right?.[property])
  ));
}

async function findRecentSnapshot(transaction, context) {
  const sql = getSqlClient();
  const request = bindContext(new sql.Request(transaction), context)
    .input('deduplicationWindowSeconds', sql.Int, DEDUPLICATION_WINDOW_SECONDS);
  const result = await request.query(`
    SELECT TOP (1) snapshot.*,
      ${KPI_SELECT_COLUMNS}
    FROM dbo.SprintSnapshots AS snapshot WITH (UPDLOCK, HOLDLOCK)
    INNER JOIN dbo.KpiSnapshots AS metrics
      ON metrics.SprintSnapshotId = snapshot.SprintSnapshotId
    WHERE snapshot.ProjectKey = @projectKey
      AND ((snapshot.EpicKey = @epicKey) OR (snapshot.EpicKey IS NULL AND @epicKey IS NULL))
      AND snapshot.SprintId = @sprintId
      AND snapshot.Scope = @scope
      AND snapshot.CapturedAtUtc >= DATEADD(SECOND, -@deduplicationWindowSeconds, SYSUTCDATETIME())
    ORDER BY snapshot.CapturedAtUtc DESC, snapshot.SprintSnapshotId DESC;
  `);
  return mapSnapshot(result.recordset[0]);
}

async function saveSnapshot(context, kpis) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const transaction = new sql.Transaction(connection);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

  try {
    const recent = await findRecentSnapshot(transaction, context);
    if (recent && sameKpis(recent.kpis, kpis)) {
      await transaction.commit();
      return Object.freeze({ ...recent, deduplicated: true });
    }

    const contextResult = await bindContext(new sql.Request(transaction), context).query(`
      INSERT INTO dbo.SprintSnapshots (
        KpiSettingsId,
        ProjectKey,
        ProjectName,
        EpicKey,
        SprintId,
        SprintName,
        Scope,
        CapturedAtUtc
      )
      OUTPUT inserted.*
      VALUES (
        @kpiSettingsId,
        @projectKey,
        @projectName,
        @epicKey,
        @sprintId,
        @sprintName,
        @scope,
        SYSUTCDATETIME()
      );
    `);
    const snapshotRow = contextResult.recordset[0];
    const metricsRequest = bindKpis(new sql.Request(transaction), kpis)
      .input('sprintSnapshotId', sql.BigInt, snapshotRow.SprintSnapshotId);
    await metricsRequest.query(`
      INSERT INTO dbo.KpiSnapshots (
        SprintSnapshotId,
        Velocity,
        CompletionRate,
        PlannedStoryPoints,
        DeliveredStoryPoints,
        RemainingStoryPoints,
        TicketsToDo,
        TicketsInProgress,
        TicketsTesting,
        TicketsDone,
        TicketsBlocked,
        TotalTickets,
        BlockageRate,
        OpenBugs,
        CriticalBugs,
        FixedBugs,
        QualityRate,
        ReliabilityRate,
        AuthoredCommitCount,
        MergeCommitCount,
        PullRequestCount,
        MergedPullRequestCount,
        ReviewCount,
        ApprovalCount
      )
      VALUES (
        @sprintSnapshotId,
        @velocity,
        @completionRate,
        @plannedStoryPoints,
        @deliveredStoryPoints,
        @remainingStoryPoints,
        @ticketsToDo,
        @ticketsInProgress,
        @ticketsTesting,
        @ticketsDone,
        @ticketsBlocked,
        @totalTickets,
        @blockageRate,
        @openBugs,
        @criticalBugs,
        @fixedBugs,
        @qualityRate,
        @reliabilityRate,
        @authoredCommitCount,
        @mergeCommitCount,
        @pullRequestCount,
        @mergedPullRequestCount,
        @reviewCount,
        @approvalCount
      );
    `);
    await transaction.commit();
    return Object.freeze({
      ...mapSnapshot({ ...snapshotRow, ...Object.fromEntries(KPI_COLUMNS.map(([property, column]) => [column, kpis[property]])) }),
      deduplicated: false,
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
    }
    throw error;
  }
}

async function getLatestSnapshot(context) {
  const connection = await databaseService.connect();
  const request = bindHistoryContext(connection.request(), context);
  const result = await request.query(`
    SELECT TOP (1) snapshot.*,
      ${KPI_SELECT_COLUMNS}
    FROM dbo.SprintSnapshots AS snapshot
    INNER JOIN dbo.KpiSnapshots AS metrics
      ON metrics.SprintSnapshotId = snapshot.SprintSnapshotId
    WHERE snapshot.ProjectKey = @projectKey
      AND ((snapshot.EpicKey = @epicKey) OR (snapshot.EpicKey IS NULL AND @epicKey IS NULL))
      AND snapshot.SprintId = @sprintId
      AND snapshot.Scope = @scope
    ORDER BY snapshot.CapturedAtUtc DESC, snapshot.SprintSnapshotId DESC;
  `);
  return mapSnapshot(result.recordset[0]);
}

async function getPreviousSnapshot(context, currentSnapshotId) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const request = bindHistoryContext(connection.request(), context)
    .input('currentSnapshotId', sql.BigInt, currentSnapshotId);
  const result = await request.query(`
    SELECT TOP (1) snapshot.*,
      ${KPI_SELECT_COLUMNS}
    FROM dbo.SprintSnapshots AS snapshot
    INNER JOIN dbo.KpiSnapshots AS metrics
      ON metrics.SprintSnapshotId = snapshot.SprintSnapshotId
    INNER JOIN dbo.SprintSnapshots AS currentSnapshot
      ON currentSnapshot.SprintSnapshotId = @currentSnapshotId
    WHERE currentSnapshot.ProjectKey = @projectKey
      AND ((currentSnapshot.EpicKey = @epicKey) OR (currentSnapshot.EpicKey IS NULL AND @epicKey IS NULL))
      AND currentSnapshot.SprintId = @sprintId
      AND currentSnapshot.Scope = @scope
      AND snapshot.ProjectKey = @projectKey
      AND ((snapshot.EpicKey = @epicKey) OR (snapshot.EpicKey IS NULL AND @epicKey IS NULL))
      AND snapshot.SprintId = @sprintId
      AND snapshot.Scope = @scope
      AND (
        snapshot.CapturedAtUtc < currentSnapshot.CapturedAtUtc
        OR (
          snapshot.CapturedAtUtc = currentSnapshot.CapturedAtUtc
          AND snapshot.SprintSnapshotId < currentSnapshot.SprintSnapshotId
        )
      )
    ORDER BY snapshot.CapturedAtUtc DESC, snapshot.SprintSnapshotId DESC;
  `);
  return mapSnapshot(result.recordset[0]);
}

async function getBurndownSnapshots(context) {
  const connection = await databaseService.connect();
  const request = bindHistoryContext(connection.request(), context);
  const result = await request.query(`
    SELECT
      snapshot.SprintSnapshotId,
      snapshot.CapturedAtUtc,
      metrics.PlannedStoryPoints,
      metrics.DeliveredStoryPoints,
      metrics.RemainingStoryPoints
    FROM dbo.SprintSnapshots AS snapshot
    INNER JOIN dbo.KpiSnapshots AS metrics
      ON metrics.SprintSnapshotId = snapshot.SprintSnapshotId
    WHERE snapshot.ProjectKey = @projectKey
      AND ((snapshot.EpicKey = @epicKey) OR (snapshot.EpicKey IS NULL AND @epicKey IS NULL))
      AND snapshot.SprintId = @sprintId
      AND snapshot.Scope = @scope
    ORDER BY snapshot.CapturedAtUtc ASC, snapshot.SprintSnapshotId ASC;
  `);
  return Object.freeze(result.recordset.map((row) => Object.freeze({
    sprintSnapshotId: Number(row.SprintSnapshotId),
    capturedAtUtc: toIsoString(row.CapturedAtUtc),
    plannedStoryPoints: normalizeMetricValue(row.PlannedStoryPoints),
    deliveredStoryPoints: normalizeMetricValue(row.DeliveredStoryPoints),
    remainingStoryPoints: normalizeMetricValue(row.RemainingStoryPoints),
  })));
}

async function getSnapshotCount() {
  const connection = await databaseService.connect();
  const result = await connection.request().query(`
    SELECT
      sprintSnapshotCount = (SELECT COUNT_BIG(*) FROM dbo.SprintSnapshots),
      kpiSnapshotCount = (SELECT COUNT_BIG(*) FROM dbo.KpiSnapshots);
  `);
  return Object.freeze({
    sprintSnapshots: Number(result.recordset[0].sprintSnapshotCount),
    kpiSnapshots: Number(result.recordset[0].kpiSnapshotCount),
  });
}

module.exports = Object.freeze({
  DEDUPLICATION_WINDOW_SECONDS,
  saveSnapshot,
  getLatestSnapshot,
  getPreviousSnapshot,
  getBurndownSnapshots,
  getSnapshotCount,
});
