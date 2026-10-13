const fs = require('fs/promises');
const path = require('path');
const databaseService = require('./databaseService');

const EXPECTED_TABLES = Object.freeze([
  'KpiSettings',
  'SprintSnapshots',
  'KpiSnapshots',
  'AdminUsers',
  'AdminRememberSessions',
]);

const EXPECTED_FOREIGN_KEYS = Object.freeze([
  'FK_SprintSnapshots_KpiSettings',
  'FK_KpiSnapshots_SprintSnapshots',
  'FK_AdminRememberSessions_AdminUsers',
]);

const EXPECTED_INDEXES = Object.freeze([
  'UX_KpiSettings_ActiveProject',
  'IX_SprintSnapshots_History',
  'UX_AdminUsers_Username',
  'IX_AdminRememberSessions_AdminUserId',
]);

const EXPECTED_CHECKS = Object.freeze([
  'CK_SprintSnapshots_Scope',
]);

function createSchemaError(code, message, cause) {
  const error = new Error(message);
  error.code = code;
  error.cause = cause;
  return error;
}

async function inspectSchema(connection) {
  const tablesResult = await connection.request().query(`
    SELECT name
    FROM sys.tables
    WHERE schema_id = SCHEMA_ID(N'dbo')
    ORDER BY name;
  `);
  const foreignKeysResult = await connection.request().query(`
    SELECT name
    FROM sys.foreign_keys
    WHERE name IN (
      N'FK_SprintSnapshots_KpiSettings',
      N'FK_KpiSnapshots_SprintSnapshots',
      N'FK_AdminRememberSessions_AdminUsers'
    )
    ORDER BY name;
  `);
  const indexesResult = await connection.request().query(`
    SELECT name
    FROM sys.indexes
    WHERE name IN (
      N'UX_KpiSettings_ActiveProject',
      N'IX_SprintSnapshots_History',
      N'UX_AdminUsers_Username',
      N'IX_AdminRememberSessions_AdminUserId'
    )
    ORDER BY name;
  `);
  const checksResult = await connection.request().query(`
    SELECT name, definition
    FROM sys.check_constraints
    WHERE name = N'CK_SprintSnapshots_Scope';
  `);
  const rowCountsResult = await connection.request().query(`
    SELECT tableName, [rowCount]
    FROM (
      SELECT
        tableName = tableObject.name,
        [rowCount] = SUM(partition.rows)
      FROM sys.tables AS tableObject
      INNER JOIN sys.partitions AS partition
        ON partition.object_id = tableObject.object_id
       AND partition.index_id IN (0, 1)
      WHERE tableObject.name IN (
        N'KpiSettings',
        N'SprintSnapshots',
        N'KpiSnapshots',
        N'AdminUsers',
        N'AdminRememberSessions'
      )
      GROUP BY tableObject.name
    ) AS counts
    ORDER BY tableName;
  `);

  const tables = tablesResult.recordset.map((row) => row.name);
  const foreignKeys = foreignKeysResult.recordset.map((row) => row.name);
  const indexes = indexesResult.recordset.map((row) => row.name);
  const checks = checksResult.recordset.map((row) => ({
    name: row.name,
    definition: row.definition,
  }));
  const rowCounts = Object.fromEntries(
    rowCountsResult.recordset.map((row) => [row.tableName, Number(row.rowCount)]),
  );

  return Object.freeze({
    tables: Object.freeze(tables),
    foreignKeys: Object.freeze(foreignKeys),
    indexes: Object.freeze(indexes),
    checks: Object.freeze(checks),
    rowCounts: Object.freeze(rowCounts),
    valid:
      EXPECTED_TABLES.every((name) => tables.includes(name))
      && EXPECTED_FOREIGN_KEYS.every((name) => foreignKeys.includes(name))
      && EXPECTED_INDEXES.every((name) => indexes.includes(name))
      && EXPECTED_CHECKS.every((name) => checks.some((check) => check.name === name)),
    empty: EXPECTED_TABLES.every((name) => rowCounts[name] === 0),
  });
}

async function initializeSchema() {
  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  let schemaSql;
  try {
    schemaSql = await fs.readFile(schemaPath, 'utf8');
  } catch (cause) {
    throw createSchemaError('SQL_SCHEMA_FILE_MISSING', 'Le script du schéma SQL est introuvable.', cause);
  }

  try {
    const connection = await databaseService.connect();
    await connection.request().batch(schemaSql);
    const status = await inspectSchema(connection);
    if (!status.valid) {
      throw createSchemaError('SQL_SCHEMA_VALIDATION_FAILED', "Le schéma SQL créé n'est pas complet.");
    }
    return status;
  } catch (error) {
    if (error.code?.startsWith('SQL_')) throw error;
    throw createSchemaError('SQL_SCHEMA_INITIALIZATION_FAILED', "Le schéma SQL n'a pas pu être initialisé.", error);
  }
}

module.exports = Object.freeze({ initializeSchema, inspectSchema });
