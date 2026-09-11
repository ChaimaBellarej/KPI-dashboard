const databaseService = require('../services/databaseService');

let sqlClient = null;

function getSqlClient() {
  if (!sqlClient) sqlClient = require('mssql/msnodesqlv8');
  return sqlClient;
}

function mapPrivateUser(row) {
  if (!row) return null;
  return Object.freeze({
    id: Number(row.AdminUserId),
    username: row.Username,
    passwordHash: row.PasswordHash,
    displayName: row.DisplayName,
    isActive: Boolean(row.IsActive),
    createdAtUtc: row.CreatedAtUtc instanceof Date ? row.CreatedAtUtc.toISOString() : String(row.CreatedAtUtc),
    lastLoginAtUtc: row.LastLoginAtUtc
      ? row.LastLoginAtUtc instanceof Date ? row.LastLoginAtUtc.toISOString() : String(row.LastLoginAtUtc)
      : null,
  });
}

async function checkAvailability() {
  const connection = await databaseService.connect();
  await connection.request().query('SELECT TOP (1) AdminUserId FROM dbo.AdminUsers;');
  return true;
}

async function findByUsername(username) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const result = await connection.request()
    .input('username', sql.NVarChar(100), username)
    .query('SELECT TOP (1) * FROM dbo.AdminUsers WHERE Username = @username;');
  return mapPrivateUser(result.recordset[0]);
}

async function createUser({ username, passwordHash, displayName, isActive = true }) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  try {
    const result = await connection.request()
      .input('username', sql.NVarChar(100), username)
      .input('passwordHash', sql.NVarChar(255), passwordHash)
      .input('displayName', sql.NVarChar(150), displayName)
      .input('isActive', sql.Bit, isActive)
      .query(`
        INSERT INTO dbo.AdminUsers (Username, PasswordHash, DisplayName, IsActive)
        OUTPUT inserted.*
        VALUES (@username, @passwordHash, @displayName, @isActive);
      `);
    return mapPrivateUser(result.recordset[0]);
  } catch (error) {
    if (error.number === 2601 || error.number === 2627) {
      error.code = 'ADMIN_USERNAME_EXISTS';
    }
    throw error;
  }
}

async function updateLastLogin(adminUserId) {
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const result = await connection.request()
    .input('adminUserId', sql.BigInt, adminUserId)
    .query(`
      UPDATE dbo.AdminUsers
      SET LastLoginAtUtc = SYSUTCDATETIME()
      OUTPUT inserted.*
      WHERE AdminUserId = @adminUserId;
    `);
  return mapPrivateUser(result.recordset[0]);
}

async function deleteUsersByNames(usernames) {
  if (!Array.isArray(usernames) || usernames.length === 0) return;
  const sql = getSqlClient();
  const connection = await databaseService.connect();
  const request = connection.request();
  const placeholders = usernames.map((username, index) => {
    const name = `username${index}`;
    request.input(name, sql.NVarChar(100), username);
    return `@${name}`;
  });
  await request.query(`DELETE FROM dbo.AdminUsers WHERE Username IN (${placeholders.join(', ')});`);
}

module.exports = Object.freeze({
  checkAvailability,
  findByUsername,
  createUser,
  updateLastLogin,
  deleteUsersByNames,
});
