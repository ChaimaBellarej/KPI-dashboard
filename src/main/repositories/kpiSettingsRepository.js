const databaseService = require('../services/databaseService');
const thresholdRules = require('../../shared/kpiThresholdRules');

let sqlClient = null;

function getSqlClient() {
  if (!sqlClient) sqlClient = require('mssql/msnodesqlv8');
  return sqlClient;
}

function mapRow(row) {
  if (!row) return null;
  return Object.freeze({
    id: Number(row.KpiSettingsId),
    projectKey: row.ProjectKey,
    settings: Object.freeze(thresholdRules.fromPersistenceValues(row)),
    isActive: Boolean(row.IsActive),
    effectiveFromUtc: row.EffectiveFromUtc instanceof Date
      ? row.EffectiveFromUtc.toISOString()
      : String(row.EffectiveFromUtc),
    effectiveToUtc: row.EffectiveToUtc
      ? row.EffectiveToUtc instanceof Date
        ? row.EffectiveToUtc.toISOString()
        : String(row.EffectiveToUtc)
      : null,
  });
}

function bindSettings(request, projectKey, settings) {
  const sql = getSqlClient();
  const values = thresholdRules.toPersistenceValues(settings);
  return request
    .input('projectKey', sql.NVarChar(50), projectKey)
    .input('completionRiskBelow', sql.Decimal(5, 2), values.CompletionRiskBelow)
    .input('completionTargetAt', sql.Decimal(5, 2), values.CompletionTargetAt)
    .input('blockageCriticalAbove', sql.Decimal(5, 2), values.BlockageCriticalAbove)
    .input('reliabilityCriticalBelow', sql.Decimal(5, 2), values.ReliabilityCriticalBelow)
    .input('reliabilityStableAt', sql.Decimal(5, 2), values.ReliabilityStableAt)
    .input('qualityRiskBelow', sql.Decimal(5, 2), values.QualityRiskBelow)
    .input('qualityTargetAt', sql.Decimal(5, 2), values.QualityTargetAt)
    .input('loadOverloadedAbove', sql.Decimal(5, 2), values.LoadOverloadedAbove);
}

async function getActiveSettings(projectKey) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const result = await connection.request()
    .input('projectKey', sql.NVarChar(50), projectKey)
    .query(`
      SELECT TOP (1) *
      FROM dbo.KpiSettings
      WHERE ProjectKey = @projectKey
        AND IsActive = 1
      ORDER BY EffectiveFromUtc DESC, KpiSettingsId DESC;
    `);
  return mapRow(result.recordset[0]);
}

async function saveSettings(projectKey, settings) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const transaction = new sql.Transaction(connection);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

  try {
    const activeResult = await new sql.Request(transaction)
      .input('projectKey', sql.NVarChar(50), projectKey)
      .query(`
        SELECT TOP (1) KpiSettingsId
        FROM dbo.KpiSettings WITH (UPDLOCK, HOLDLOCK)
        WHERE ProjectKey = @projectKey
          AND IsActive = 1
        ORDER BY EffectiveFromUtc DESC, KpiSettingsId DESC;
      `);

    if (activeResult.recordset[0]) {
      await new sql.Request(transaction)
        .input('projectKey', sql.NVarChar(50), projectKey)
        .query(`
          UPDATE dbo.KpiSettings
          SET IsActive = 0,
              EffectiveToUtc = SYSUTCDATETIME()
          WHERE ProjectKey = @projectKey
            AND IsActive = 1;
        `);
    }

    const insertRequest = bindSettings(new sql.Request(transaction), projectKey, settings);
    const insertResult = await insertRequest.query(`
      INSERT INTO dbo.KpiSettings (
        ProjectKey,
        CompletionRiskBelow,
        CompletionTargetAt,
        BlockageCriticalAbove,
        ReliabilityCriticalBelow,
        ReliabilityStableAt,
        QualityRiskBelow,
        QualityTargetAt,
        LoadOverloadedAbove,
        IsActive,
        EffectiveFromUtc,
        EffectiveToUtc
      )
      OUTPUT inserted.*
      VALUES (
        @projectKey,
        @completionRiskBelow,
        @completionTargetAt,
        @blockageCriticalAbove,
        @reliabilityCriticalBelow,
        @reliabilityStableAt,
        @qualityRiskBelow,
        @qualityTargetAt,
        @loadOverloadedAbove,
        1,
        SYSUTCDATETIME(),
        NULL
      );
    `);

    await transaction.commit();
    return mapRow(insertResult.recordset[0]);
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
    }
    throw error;
  }
}

async function getSettingsHistory(projectKey) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const result = await connection.request()
    .input('projectKey', sql.NVarChar(50), projectKey)
    .query(`
      SELECT *
      FROM dbo.KpiSettings
      WHERE ProjectKey = @projectKey
      ORDER BY KpiSettingsId;
    `);
  return Object.freeze(result.recordset.map(mapRow));
}

module.exports = Object.freeze({ getActiveSettings, saveSettings, getSettingsHistory });
