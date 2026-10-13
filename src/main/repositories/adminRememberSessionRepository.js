const databaseService = require('../services/databaseService');

let sqlClient = null;

function getSqlClient() {
  if (!sqlClient) sqlClient = require('mssql/msnodesqlv8');
  return sqlClient;
}

async function create(adminUserId, tokenHash) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  await connection.request()
    .input('adminUserId', sql.BigInt, adminUserId)
    .input('tokenHash', sql.Binary(32), tokenHash)
    .query(`
      INSERT INTO dbo.AdminRememberSessions (TokenHash, AdminUserId)
      VALUES (@tokenHash, @adminUserId);
    `);
}

async function findActiveUser(tokenHash) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const result = await connection.request()
    .input('tokenHash', sql.Binary(32), tokenHash)
    .query(`
      SELECT TOP (1)
        users.AdminUserId AS id,
        users.Username AS username,
        users.DisplayName AS displayName
      FROM dbo.AdminRememberSessions AS remembered
      INNER JOIN dbo.AdminUsers AS users
        ON users.AdminUserId = remembered.AdminUserId
      WHERE remembered.TokenHash = @tokenHash
        AND users.IsActive = 1;
    `);
  return result.recordset[0] || null;
}

async function remove(tokenHash) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  await connection.request()
    .input('tokenHash', sql.Binary(32), tokenHash)
    .query('DELETE FROM dbo.AdminRememberSessions WHERE TokenHash = @tokenHash;');
}

module.exports = Object.freeze({ create, findActiveUser, remove });
