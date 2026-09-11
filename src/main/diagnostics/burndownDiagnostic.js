const databaseService = require('../services/databaseService');
const databaseSchemaService = require('../services/databaseSchemaService');
const snapshotRepository = require('../repositories/snapshotRepository');
const snapshotService = require('../services/snapshotService');
const burndownCalculator = require('../../shared/burndownCalculator');

const PROJECT_KEY = '__BURNDOWN_TEST__';

async function cleanup() {
  const connection = await databaseService.connect();
  await connection.request().query(`
    DELETE metrics
    FROM dbo.KpiSnapshots AS metrics
    INNER JOIN dbo.SprintSnapshots AS snapshots
      ON snapshots.SprintSnapshotId = metrics.SprintSnapshotId
    WHERE snapshots.ProjectKey = '${PROJECT_KEY}';

    DELETE FROM dbo.SprintSnapshots
    WHERE ProjectKey = '${PROJECT_KEY}';
  `);
}

async function insertFixtures() {
  const sql = require('mssql/msnodesqlv8');
  const connection = await databaseService.connect();
  const rows = [
    ['EPIC-A', 'SPRINT-MANY', 'Global', '2026-09-01T08:00:00.000Z', 20, 10, 10],
    ['EPIC-A', 'SPRINT-MANY', 'Global', '2026-09-01T15:00:00.000Z', 20, 12, 8],
    ['EPIC-A', 'SPRINT-MANY', 'Global', '2026-09-02T12:00:00.000Z', 20, 12, null],
    ['EPIC-A', 'SPRINT-MANY', 'Global', '2026-09-03T10:00:00.000Z', 20, 16, 4],
    ['EPIC-A', 'SPRINT-MANY', 'Global', '2026-09-04T10:00:00.000Z', 20, 18, 2],
    ['EPIC-A', 'SPRINT-TWO', 'Global', '2026-09-01T10:00:00.000Z', 10, 0, 10],
    ['EPIC-A', 'SPRINT-TWO', 'Global', '2026-09-02T10:00:00.000Z', 10, 3, 7],
    ['EPIC-A', 'SPRINT-ONE', 'Global', '2026-09-01T10:00:00.000Z', 10, 0, 10],
    ['EPIC-B', 'SPRINT-MANY', 'Global', '2026-09-05T10:00:00.000Z', 99, 0, 99],
    ['EPIC-A', 'SPRINT-OTHER', 'Global', '2026-09-05T10:00:00.000Z', 77, 0, 77],
    ['EPIC-A', 'SPRINT-MANY', 'Web', '2026-09-05T10:00:00.000Z', 88, 0, 88],
  ];
  const transaction = new sql.Transaction(connection);
  await transaction.begin();
  try {
    for (let index = 0; index < rows.length; index += 1) {
      const [epicKey, sprintId, scope, capturedAtUtc, planned, delivered, remaining] = rows[index];
      const result = await new sql.Request(transaction)
        .input('projectKey', sql.NVarChar(50), PROJECT_KEY)
        .input('epicKey', sql.NVarChar(50), epicKey)
        .input('sprintId', sql.NVarChar(100), sprintId)
        .input('scope', sql.VarChar(10), scope)
        .input('capturedAtUtc', sql.DateTime2(3), new Date(capturedAtUtc))
        .query(`
          INSERT INTO dbo.SprintSnapshots (
            KpiSettingsId, ProjectKey, ProjectName, EpicKey,
            SprintId, SprintName, Scope, CapturedAtUtc
          )
          OUTPUT inserted.SprintSnapshotId
          VALUES (
            NULL, @projectKey, N'Diagnostic Burndown', @epicKey,
            @sprintId, @sprintId, @scope, @capturedAtUtc
          );
        `);
      await new sql.Request(transaction)
        .input('snapshotId', sql.BigInt, result.recordset[0].SprintSnapshotId)
        .input('planned', sql.Decimal(10, 2), planned)
        .input('delivered', sql.Decimal(10, 2), delivered)
        .input('remaining', sql.Decimal(10, 2), remaining)
        .query(`
          INSERT INTO dbo.KpiSnapshots (
            SprintSnapshotId, PlannedStoryPoints, DeliveredStoryPoints, RemainingStoryPoints
          )
          VALUES (@snapshotId, @planned, @delivered, @remaining);
        `);
    }
    await transaction.commit();
  } catch (error) {
    await transaction.rollback().catch(() => {});
    throw error;
  }
}

function context(sprintId, epicKey = 'EPIC-A', scope = 'Global') {
  return { projectKey: PROJECT_KEY, epicKey, sprintId, scope };
}

async function runBurndownDiagnostic() {
  const previousMode = process.env.USE_MOCK_DATA;
  try {
    await databaseSchemaService.initializeSchema();
    await cleanup();
    await insertFixtures();

    const zeroRows = await snapshotRepository.getBurndownSnapshots(context('SPRINT-ZERO'));
    const oneRows = await snapshotRepository.getBurndownSnapshots(context('SPRINT-ONE'));
    const twoRows = await snapshotRepository.getBurndownSnapshots(context('SPRINT-TWO'));
    const manyRows = await snapshotRepository.getBurndownSnapshots(context('SPRINT-MANY'));
    const sprintDates = { startDate: '2026-09-01T00:00:00.000Z', endDate: '2026-09-10T00:00:00.000Z' };
    const zero = burndownCalculator.build(zeroRows, sprintDates);
    const one = burndownCalculator.build(oneRows, sprintDates);
    const two = burndownCalculator.build(twoRows, sprintDates);
    const many = burndownCalculator.build(manyRows, sprintDates);
    const multi = burndownCalculator.forSelection(['SPRINT-MANY', 'SPRINT-TWO'], manyRows, sprintDates);
    const sqlUnavailable = await snapshotService.getBurndownData({
      projectKey: PROJECT_KEY,
      epicKey: 'EPIC-A',
      sprints: [{ id: 'SPRINT-MANY' }],
      scope: { database: 'Global' },
    }, { id: 'SPRINT-MANY' }, async () => { throw new Error('Simulated SQL outage'); });

    process.env.USE_MOCK_DATA = 'true';
    const mockResult = await snapshotService.getSnapshotHistory({});

    const zeroValid = !zero.available && zero.trackedDays === 0;
    const oneValid = !one.available && one.trackedDays === 1;
    const twoValid = two.available && two.trackedDays === 2;
    const sameDayValid = many.actual[0]?.remaining === 8;
    const nullValid = !many.actual.some((point) => point.date === '2026-09-02');
    const isolationValid = manyRows.length === 5
      && !many.actual.some((point) => [77, 88, 99].includes(point.remaining));
    const manyValid = many.available && many.trackedDays === 3
      && JSON.stringify(many.actual.map((point) => point.remaining)) === JSON.stringify([8, 4, 2])
      && many.ideal.length === 2;
    const multiValid = !multi.available && multi.reason === 'multiple_sprints';
    const sqlUnavailableValid = !sqlUnavailable.available && sqlUnavailable.reason === 'sql_unavailable';
    const mockValid = mockResult.mode === 'mock' && mockResult.burndown === null;

    console.log('[Burndown] 0 snapshot:', JSON.stringify(zero));
    console.log('[Burndown] 1 day:', JSON.stringify(one));
    console.log('[Burndown] 2 days:', JSON.stringify(two));
    console.log('[Burndown] Multiple days:', JSON.stringify(many));
    console.log(`[Burndown] Last snapshot per UTC day used: ${sameDayValid}`);
    console.log(`[Burndown] NULL ignored: ${nullValid}`);
    console.log(`[Burndown] Context isolation valid: ${isolationValid}`);
    console.log(`[Burndown] Multiple sprints unavailable: ${multiValid}`);
    console.log(`[Burndown] SQL outage controlled: ${sqlUnavailableValid}`);
    console.log(`[Burndown] Mock mode unchanged: ${mockValid}`);

    return zeroValid && oneValid && twoValid && sameDayValid && nullValid
      && isolationValid && manyValid && multiValid && sqlUnavailableValid && mockValid;
  } catch (error) {
    console.error(`[Burndown] ${error.code || 'BURNDOWN_TEST_FAILED'} : ${error.message}`);
    return false;
  } finally {
    if (previousMode === undefined) delete process.env.USE_MOCK_DATA;
    else process.env.USE_MOCK_DATA = previousMode;
    await cleanup().catch((error) => {
      console.error(`[Burndown] BURNDOWN_TEST_CLEANUP_FAILED : ${error.message}`);
    });
    await databaseService.close().catch(() => {});
  }
}

module.exports = Object.freeze({ runBurndownDiagnostic });
